"""DRF serializers and domain validation for yacht charter bookings."""
from datetime import date
from typing import Any

from rest_framework import serializers


class BookingCreateSerializer(serializers.Serializer):
    """Validate incoming charter reservation payloads."""

    yachtSlug = serializers.SlugField()
    guestName = serializers.CharField(min_length=2, max_length=120)
    guestEmail = serializers.EmailField()
    guestPhone = serializers.RegexField(
        regex=r"^\+[1-9]\d{7,14}$",
        error_messages={"invalid": "Enter a valid phone number in international format."},
    )
    guestsCount = serializers.IntegerField(min_value=1, max_value=30)
    startDate = serializers.DateField()
    endDate = serializers.DateField()
    skipperRequired = serializers.BooleanField(default=True)
    chefRequired = serializers.BooleanField(default=False)
    notes = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        start_date: date = attrs["startDate"]
        end_date: date = attrs["endDate"]
        if start_date < date.today():
            raise serializers.ValidationError(
                {"startDate": "Start date cannot be in the past."}
            )
        if end_date <= start_date:
            raise serializers.ValidationError(
                {"endDate": "End date must be at least one day after start date."}
            )
        if (end_date - start_date).days > 30:
            raise serializers.ValidationError(
                {"endDate": "Maximum online charter duration is 30 days."}
            )
        return attrs
