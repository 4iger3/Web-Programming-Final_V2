from django.conf import settings
from django.db import models


class AvailabilitySubscription(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="availability_subscriptions",
    )
    yacht_slug = models.SlugField(max_length=100)
    yacht_name = models.CharField(max_length=160)
    release_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=("user", "yacht_slug", "release_date"),
                name="unique_yacht_release_subscription",
            )
        ]
        ordering = ("release_date", "yacht_name")


class UserNotification(models.Model):
    class Kind(models.TextChoices):
        THREE_DAY_REMINDER = "three_day_reminder", "Three-day reminder"
        AVAILABLE = "available", "Yacht available"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    subscription = models.ForeignKey(
        AvailabilitySubscription,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    kind = models.CharField(max_length=32, choices=Kind.choices)
    scheduled_for = models.DateTimeField()
    title = models.CharField(max_length=180)
    message = models.CharField(max_length=400)
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)
    email_sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=("subscription", "kind"),
                name="unique_subscription_notification_kind",
            )
        ]
        ordering = ("-scheduled_for", "-created_at")
