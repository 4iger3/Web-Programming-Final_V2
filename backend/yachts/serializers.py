"""DRF serializers for yacht documents and shortlist responses."""
from rest_framework import serializers


class CoordinatesSerializer(serializers.Serializer):
    """Geographic coordinates of a yacht's home mooring."""

    latitude = serializers.FloatField()
    longitude = serializers.FloatField()


class YachtSerializer(serializers.Serializer):
    """Full yacht charter specification and metadata."""

    slug = serializers.CharField()
    name = serializers.CharField()
    builder = serializers.CharField()
    model = serializers.CharField()
    category = serializers.CharField()
    year = serializers.IntegerField()
    lengthMeters = serializers.FloatField()
    lengthFeet = serializers.IntegerField()
    beamMeters = serializers.FloatField()
    draftMeters = serializers.FloatField()
    cabins = serializers.IntegerField()
    guests = serializers.IntegerField()
    crew = serializers.IntegerField()
    cruisingSpeedKnots = serializers.FloatField()
    maxSpeedKnots = serializers.FloatField()
    dailyRateEur = serializers.IntegerField()
    homePort = serializers.CharField()
    region = serializers.CharField()
    coordinates = CoordinatesSerializer()
    imageUrl = serializers.CharField()
    imageAttribution = serializers.CharField()
    tagline = serializers.CharField()
    description = serializers.CharField()
    highlights = serializers.ListField(child=serializers.CharField())


class FavoriteToggleRequestSerializer(serializers.Serializer):
    """Payload to add or remove a yacht from a client's Redis shortlist."""

    yachtSlug = serializers.SlugField()
    clientId = serializers.CharField(max_length=64, default="default-guest")
