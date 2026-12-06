"""RESTful API views for the yacht charter fleet and shortlist."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from typing import Any
import uuid

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.repositories import RedisUnavailableError, get_store
from telemetry.services.open_meteo import fetch_open_meteo_conditions
from yachts.data import SEED_YACHTS
from yachts.serializers import FavoriteToggleRequestSerializer

ANONYMOUS_CLIENT_ID_SESSION_KEY = "anonymous_client_id"


def _get_anonymous_client_id(request: Request) -> str:
    """Return the stable Redis identity associated with this browser session."""
    if request.user.is_authenticated:
        return f"user:{request.user.pk}"
    client_id = request.session.get(ANONYMOUS_CLIENT_ID_SESSION_KEY)
    if client_id is None:
        client_id = uuid.uuid4().hex
        request.session[ANONYMOUS_CLIENT_ID_SESSION_KEY] = client_id
    return client_id


def _ensure_fleet_seeded() -> list[dict[str, Any]]:
    """Return all yachts from Redis, auto-seeding the 5 concept yachts if empty."""
    store = get_store()
    yachts = store.list_yachts()
    if not yachts:
        for yacht in SEED_YACHTS:
            store.upsert_yacht(yacht)
        yachts = store.list_yachts()
    return yachts


class AnonymousSessionView(APIView):
    """Create or resume an anonymous browser session."""

    @extend_schema(summary="Create or resume an anonymous browser session")
    def get(self, request: Request) -> Response:
        _get_anonymous_client_id(request)
        response = Response(
            {
                "authenticated": request.user.is_authenticated,
                "sessionType": "account" if request.user.is_authenticated else "anonymous",
            }
        )
        response["Cache-Control"] = "no-store"
        return response


class YachtListView(APIView):
    """List yachts with dynamic filtering, sorting, and live Open-Meteo summary."""

    @extend_schema(
        summary="List charter fleet with live Open-Meteo marine & weather summaries",
        parameters=[
            OpenApiParameter("category", str, description="Filter by yacht category"),
            OpenApiParameter("minGuests", int, description="Minimum guest capacity"),
            OpenApiParameter("maxPrice", int, description="Maximum daily rate in EUR"),
            OpenApiParameter("search", str, description="Search by name, builder, or port"),
            OpenApiParameter(
                "sort",
                str,
                description="Sort order: price-asc, price-desc, length-desc, guests-desc",
            ),
            OpenApiParameter(
                "includeConditions",
                bool,
                description="Attach live/cached Open-Meteo conditions (default: true)",
            ),
        ],
    )
    def get(self, request: Request) -> Response:
        try:
            yachts = _ensure_fleet_seeded()
        except RedisUnavailableError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        category = request.query_params.get("category", "").strip()
        min_guests = request.query_params.get("minGuests")
        max_price = request.query_params.get("maxPrice")
        search = request.query_params.get("search", "").strip().lower()
        sort_by = request.query_params.get("sort", "default").strip()
        include_conditions = (
            request.query_params.get("includeConditions", "true").lower() != "false"
        )

        filtered = yachts
        if category and category.lower() != "all":
            filtered = [y for y in filtered if y["category"].lower() == category.lower()]
        if min_guests:
            try:
                guest_floor = int(min_guests)
                filtered = [y for y in filtered if y["guests"] >= guest_floor]
            except ValueError:
                return Response(
                    {"detail": "minGuests must be an integer."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        if max_price:
            try:
                price_cap = int(max_price)
                filtered = [y for y in filtered if y["dailyRateEur"] <= price_cap]
            except ValueError:
                return Response(
                    {"detail": "maxPrice must be an integer."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        if search:
            filtered = [
                y
                for y in filtered
                if search in y["name"].lower()
                or search in y["homePort"].lower()
                or search in y["region"].lower()
                or search in y["builder"].lower()
                or search in y["category"].lower()
            ]

        if sort_by == "price-asc":
            filtered.sort(key=lambda y: y["dailyRateEur"])
        elif sort_by == "price-desc":
            filtered.sort(key=lambda y: y["dailyRateEur"], reverse=True)
        elif sort_by == "length-desc":
            filtered.sort(key=lambda y: y["lengthMeters"], reverse=True)
        elif sort_by == "guests-desc":
            filtered.sort(key=lambda y: y["guests"], reverse=True)

        if include_conditions and filtered:
            store = get_store()
            with ThreadPoolExecutor(max_workers=min(5, len(filtered))) as executor:
                conditions_list = list(
                    executor.map(
                        lambda yacht: fetch_open_meteo_conditions(yacht, store=store),
                        filtered,
                    )
                )
            for yacht, cond in zip(filtered, conditions_list):
                yacht["conditions"] = {
                    "source": cond.get("source"),
                    "cacheStatus": cond.get("cacheStatus"),
                    "fetchedAt": cond.get("fetchedAt"),
                    "marine": cond.get("marine"),
                    "weather": cond.get("weather"),
                    "suitability": cond.get("suitability"),
                }

        categories = sorted({y["category"] for y in yachts})
        return Response(
            {
                "count": len(filtered),
                "totalFleet": len(yachts),
                "categories": categories,
                "results": filtered,
            }
        )


class YachtDetailView(APIView):
    """Retrieve full yacht specifications, live conditions, and booked dates."""

    @extend_schema(summary="Retrieve detailed yacht document, conditions, and bookings")
    def get(self, request: Request, slug: str) -> Response:
        try:
            _ensure_fleet_seeded()
            store = get_store()
            yacht = store.get_yacht(slug)
        except RedisUnavailableError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if yacht is None:
            return Response(
                {"detail": f"Yacht '{slug}' was not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        conditions = fetch_open_meteo_conditions(yacht, store=store)
        bookings = store.list_bookings(yacht_slug=slug)
        return Response(
            {
                "yacht": yacht,
                "conditions": conditions,
                "bookings": bookings,
            }
        )


class FavoriteListView(APIView):
    """List yacht slugs saved in the current browser session's shortlist."""

    @extend_schema(summary="List shortlisted yacht slugs for the current session")
    def get(self, request: Request) -> Response:
        client_id = _get_anonymous_client_id(request)
        try:
            favorites = get_store().list_favorites(client_id)
        except RedisUnavailableError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({"clientId": client_id, "favorites": favorites})


class FavoriteToggleView(APIView):
    """Toggle a yacht inside the current browser session's Redis shortlist."""

    @extend_schema(
        summary="Toggle a yacht in the current session's Redis shortlist",
        request=FavoriteToggleRequestSerializer,
    )
    def post(self, request: Request) -> Response:
        serializer = FavoriteToggleRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        yacht_slug = serializer.validated_data["yachtSlug"]
        client_id = _get_anonymous_client_id(request)

        store = get_store()
        if store.get_yacht(yacht_slug) is None:
            return Response(
                {"detail": f"Yacht '{yacht_slug}' was not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        is_favorite, favorites = store.toggle_favorite(client_id, yacht_slug)
        return Response(
            {
                "clientId": client_id,
                "yachtSlug": yacht_slug,
                "isFavorite": is_favorite,
                "favorites": favorites,
            }
        )
