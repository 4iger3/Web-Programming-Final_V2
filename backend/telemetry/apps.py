"""Django AppConfig for marine and atmospheric telemetry."""
from django.apps import AppConfig


class TelemetryConfig(AppConfig):
    """Configuration class for the telemetry application."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "telemetry"
