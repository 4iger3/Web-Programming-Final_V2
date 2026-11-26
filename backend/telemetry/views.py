"""RESTful API views for Open-Meteo marine/weather telemetry and service health."""
from datetime import datetime, timezone

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.repositories import RedisUnavailableError, get_store
from telemetry.services.open_meteo import fetch_open_meteo_conditions


class YachtConditionsView(APIView):
    """Retrieve live or Redis-cached Open-Meteo marine and weather conditions."""

    @extend_schema(
        summary="Get live Open-Meteo marine and weather telemetry for a yacht",
        parameters=[
            OpenApiParameter(
                "refresh",
                bool,
                description="Set to true to bypass Redis cache and query Open-Meteo live",
            )
        ],
    )
    def get(self, request: Request, slug: str) -> Response:
        force_refresh = request.query_params.get("refresh", "false").lower() == "true"
        try:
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

        conditions = fetch_open_meteo_conditions(
            yacht,
            force_refresh=force_refresh,
            store=store,
        )
        return Response(conditions)


class HealthCheckView(APIView):
    """Service readiness and dependency health endpoint."""

    @extend_schema(summary="Check Django API and Redis NoSQL health status")
    def get(self, request: Request) -> Response:
        store = get_store()
        redis_ok = store.ping()
        return Response(
            {
                "status": "healthy" if redis_ok else "degraded",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "dependencies": {
                    "redisNoSql": "connected" if redis_ok else "unreachable",
                    "openMeteo": "configured",
                },
            },
            status=status.HTTP_200_OK if redis_ok else status.HTTP_503_SERVICE_UNAVAILABLE,
        )
