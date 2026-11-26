"""HTTP request context middleware for observability and tracing."""
import logging
import time
import uuid
from typing import Callable

from django.http import HttpRequest, HttpResponse

logger = logging.getLogger("azure_helm.http")


class RequestContextMiddleware:
    """Attach correlation ID and latency headers to every HTTP response."""

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        request.request_id = request_id  # type: ignore[attr-defined]
        started = time.perf_counter()

        response = self.get_response(request)

        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
        response["X-Request-ID"] = request_id
        response["X-Response-Time-Ms"] = str(elapsed_ms)

        logger.info(
            "%s %s -> %s (%.2fms) [req=%s]",
            request.method,
            request.path,
            response.status_code,
            elapsed_ms,
            request_id,
        )
        return response
