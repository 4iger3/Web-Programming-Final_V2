"""URL routes for telemetry and service health endpoints."""
from django.urls import path

from telemetry.views import HealthCheckView, YachtConditionsView

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path(
        "yachts/<slug:slug>/conditions/",
        YachtConditionsView.as_view(),
        name="yacht-conditions",
    ),
]
