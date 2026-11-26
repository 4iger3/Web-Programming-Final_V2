"""Consistent REST API error envelope for DRF."""
from typing import Any, Optional

from rest_framework.response import Response
from rest_framework.views import exception_handler


def custom_exception_handler(exc: Exception, context: dict[str, Any]) -> Optional[Response]:
    """Wrap DRF validation and HTTP exceptions into a uniform JSON error payload."""
    response = exception_handler(exc, context)
    if response is None:
        return None

    request = context.get("request")
    request_id = getattr(request, "request_id", None)

    response.data = {
        "error": {
            "status": response.status_code,
            "details": response.data,
            "requestId": request_id,
        }
    }
    return response
