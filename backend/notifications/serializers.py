from rest_framework import serializers


class AvailabilitySubscriptionSerializer(serializers.Serializer):
    yachtSlug = serializers.SlugField()


class NotificationSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    kind = serializers.CharField()
    title = serializers.CharField()
    message = serializers.CharField()
    scheduledFor = serializers.DateTimeField(source="scheduled_for")
    read = serializers.SerializerMethodField()

    def get_read(self, instance) -> bool:
        return instance.read_at is not None
