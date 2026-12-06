"""Root URL routing for Azure Helm backend."""
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="api-schema"),
        name="swagger-ui",
    ),
    path(
        "api/redoc/",
        SpectacularRedocView.as_view(url_name="api-schema"),
        name="redoc",
    ),
    path("api/v1/", include("yachts.urls")),
    path("api/v1/", include("telemetry.urls")),
    path("api/v1/", include("bookings.urls")),
    path("api/v1/", include("accounts.urls")),
    path("api/v1/", include("notifications.urls")),
]
