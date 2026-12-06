from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.repositories import RedisUnavailableError, get_store
from notifications.models import AvailabilitySubscription, UserNotification
from notifications.serializers import (
    AvailabilitySubscriptionSerializer,
    NotificationSerializer,
)
from notifications.services import create_availability_subscription, expected_release_date


class AvailabilitySubscriptionView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(summary="Subscribe to a yacht's next expected availability")
    def get(self, request: Request) -> Response:
        subscriptions = AvailabilitySubscription.objects.filter(user=request.user)
        return Response(
            {
                "subscriptions": [
                    {
                        "yachtSlug": item.yacht_slug,
                        "yachtName": item.yacht_name,
                        "releaseDate": item.release_date.isoformat(),
                    }
                    for item in subscriptions
                ]
            }
        )

    @extend_schema(request=AvailabilitySubscriptionSerializer)
    def post(self, request: Request) -> Response:
        serializer = AvailabilitySubscriptionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        yacht_slug = serializer.validated_data["yachtSlug"]

        try:
            store = get_store()
            yacht = store.get_yacht(yacht_slug)
            if yacht is None:
                return Response(
                    {"detail": f"Yacht '{yacht_slug}' was not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )
            release_date = expected_release_date(yacht_slug, store=store)
        except RedisUnavailableError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        if release_date is None:
            return Response(
                {"detail": "This yacht is not currently booked, so no release date is available."},
                status=status.HTTP_409_CONFLICT,
            )

        subscription, created = create_availability_subscription(
            request.user,
            yacht,
            release_date,
        )

        return Response(
            {
                "yachtSlug": subscription.yacht_slug,
                "yachtName": subscription.yacht_name,
                "releaseDate": subscription.release_date.isoformat(),
                "created": created,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def delete(self, request: Request) -> Response:
        yacht_slug = request.query_params.get("yachtSlug", "").strip()
        if not yacht_slug:
            return Response(
                {"detail": "yachtSlug query parameter is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        deleted, _ = AvailabilitySubscription.objects.filter(
            user=request.user,
            yacht_slug=yacht_slug,
        ).delete()
        if not deleted:
            return Response({"detail": "Subscription was not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(summary="List due notifications for the signed-in user")
    def get(self, request: Request) -> Response:
        now = timezone.now()
        notifications = UserNotification.objects.filter(
            user=request.user,
            scheduled_for__lte=now,
        )
        serializer = NotificationSerializer(notifications, many=True)
        return Response(
            {
                "results": serializer.data,
                "unreadCount": notifications.filter(read_at__isnull=True).count(),
            }
        )


class NotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(summary="Mark one notification as read")
    def post(self, request: Request, notification_id: int) -> Response:
        notification = UserNotification.objects.filter(
            user=request.user,
            pk=notification_id,
            scheduled_for__lte=timezone.now(),
        ).first()
        if notification is None:
            return Response({"detail": "Notification was not found."}, status=status.HTTP_404_NOT_FOUND)
        if notification.read_at is None:
            notification.read_at = timezone.now()
            notification.save(update_fields=["read_at"])
        return Response({"read": True})
