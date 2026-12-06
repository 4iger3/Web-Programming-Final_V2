"""RESTful API views for charter reservations stored in Redis NoSQL."""
from __future__ import annotations

from datetime import date, datetime, timezone
import uuid

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from bookings.serializers import BookingCreateSerializer
from core.repositories import RedisUnavailableError, get_store
from notifications.services import refresh_subscriptions_for_yacht


def _dates_overlap(
    start_a: date,
    end_a: date,
    start_b: date,
    end_b: date,
) -> bool:
    """Return True if two half-open charter intervals [start, end) overlap."""
    return start_a < end_b and end_a > start_b


class BookingListCreateView(APIView):
    """List existing charter reservations or create a validated booking."""

    @extend_schema(
        summary="List charter reservations from Redis",
        parameters=[
            OpenApiParameter("yachtSlug", str, description="Filter bookings by yacht slug")
        ],
    )
    def get(self, request: Request) -> Response:
        yacht_slug = request.query_params.get("yachtSlug")
        try:
            bookings = get_store().list_bookings(yacht_slug=yacht_slug)
        except RedisUnavailableError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({"count": len(bookings), "results": bookings})

    @extend_schema(
        summary="Create a yacht charter reservation with conflict checking",
        request=BookingCreateSerializer,
    )
    def post(self, request: Request) -> Response:
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            store = get_store()
            yacht = store.get_yacht(data["yachtSlug"])
        except RedisUnavailableError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if yacht is None:
            return Response(
                {"detail": f"Yacht '{data['yachtSlug']}' was not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if data["guestsCount"] > yacht["guests"]:
            return Response(
                {
                    "detail": (
                        f"Requested {data['guestsCount']} guests exceeds "
                        f"{yacht['name']} capacity ({yacht['guests']} guests)."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        start_date: date = data["startDate"]
        end_date: date = data["endDate"]
        existing = store.list_bookings(yacht_slug=yacht["slug"])
        for booking in existing:
            booked_start = date.fromisoformat(booking["startDate"])
            booked_end = date.fromisoformat(booking["endDate"])
            if _dates_overlap(start_date, end_date, booked_start, booked_end):
                return Response(
                    {
                        "detail": (
                            f"Selected dates conflict with an existing reservation "
                            f"({booking['startDate']} to {booking['endDate']})."
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )

        nights = (end_date - start_date).days
        is_superyacht = str(yacht["category"]).lower() == "superyacht"
        skipper_required = bool(data["skipperRequired"] and not is_superyacht)
        chef_required = bool(data["chefRequired"])
        skipper_fee_eur = 350 * nights if skipper_required else 0
        chef_fee_eur = 200 * nights if chef_required else 0
        base_charter_eur = yacht["dailyRateEur"] * nights
        total_eur = base_charter_eur + skipper_fee_eur + chef_fee_eur

        booking_doc = {
            "id": f"AH-{uuid.uuid4().hex[:8].upper()}",
            "yachtSlug": yacht["slug"],
            "yachtName": yacht["name"],
            "homePort": yacht["homePort"],
            "guestName": data["guestName"],
            "guestEmail": data["guestEmail"],
            "guestPhone": data["guestPhone"],
            "guestsCount": data["guestsCount"],
            "startDate": start_date.isoformat(),
            "endDate": end_date.isoformat(),
            "days": nights,
            "skipperRequired": skipper_required,
            "chefRequired": chef_required,
            "notes": data["notes"],
            "pricing": {
                "dailyRateEur": yacht["dailyRateEur"],
                "baseCharterEur": base_charter_eur,
                "skipperFeeEur": skipper_fee_eur,
                "chefFeeEur": chef_fee_eur,
                "totalEur": total_eur,
            },
            "status": "confirmed",
            "createdAt": datetime.now(timezone.utc).isoformat(),
        }

        store.create_booking(booking_doc)
        refresh_subscriptions_for_yacht(yacht["slug"], store=store)
        return Response(booking_doc, status=status.HTTP_201_CREATED)


class BookingDetailView(APIView):
    """Retrieve or cancel a specific charter reservation."""

    @extend_schema(summary="Retrieve a charter reservation by ID")
    def get(self, request: Request, booking_id: str) -> Response:
        booking = get_store().get_booking(booking_id)
        if booking is None:
            return Response(
                {"detail": f"Booking '{booking_id}' was not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(booking)

    @extend_schema(summary="Cancel and remove a charter reservation")
    def delete(self, request: Request, booking_id: str) -> Response:
        store = get_store()
        booking = store.get_booking(booking_id)
        deleted = store.delete_booking(booking_id)
        if not deleted:
            return Response(
                {"detail": f"Booking '{booking_id}' was not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        if booking is not None:
            refresh_subscriptions_for_yacht(booking["yachtSlug"], store=store)
        return Response({"deleted": True, "id": booking_id})
