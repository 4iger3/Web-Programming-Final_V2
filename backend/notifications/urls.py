from django.urls import path

from notifications.views import (
    AvailabilitySubscriptionView,
    NotificationListView,
    NotificationReadView,
)

urlpatterns = [
    path("notifications/", NotificationListView.as_view(), name="notification-list"),
    path(
        "notifications/subscriptions/",
        AvailabilitySubscriptionView.as_view(),
        name="availability-subscription",
    ),
    path(
        "notifications/<int:notification_id>/read/",
        NotificationReadView.as_view(),
        name="notification-read",
    ),
]
