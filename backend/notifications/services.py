from datetime import date, datetime, time, timedelta

from django.utils import timezone

from core.repositories import get_store
from notifications.models import AvailabilitySubscription, UserNotification


def expected_release_date(yacht_slug: str, store=None):
    today = timezone.localdate()
    repository = store or get_store()
    bookings = repository.list_bookings(yacht_slug=yacht_slug)
    active = [
        booking
        for booking in bookings
        if booking.get("status") == "confirmed"
        and booking.get("startDate", "") <= today.isoformat()
        and booking.get("endDate", "") > today.isoformat()
    ]
    if not active:
        return None

    release_date = max(date.fromisoformat(item["endDate"]) for item in active)
    pending = sorted(
        (
            booking
            for booking in bookings
            if booking.get("status") == "confirmed"
            and booking.get("startDate", "") >= today.isoformat()
            and booking.get("endDate", "") > release_date.isoformat()
        ),
        key=lambda item: item["startDate"],
    )
    for booking in pending:
        start_date = date.fromisoformat(booking["startDate"])
        if start_date > release_date:
            break
        release_date = date.fromisoformat(booking["endDate"])
    return release_date


def _schedule_notifications(subscription: AvailabilitySubscription, release_date: date) -> None:
    now = timezone.now()
    release_at = timezone.make_aware(datetime.combine(release_date, time.min))
    if release_date <= timezone.localdate():
        UserNotification.objects.create(
            user=subscription.user,
            subscription=subscription,
            kind=UserNotification.Kind.AVAILABLE,
            scheduled_for=now,
            title=f"{subscription.yacht_name} is available",
            message=f"{subscription.yacht_name} is now expected to be available.",
        )
        return

    reminder_at = release_at - timedelta(days=3)
    days_until_release = (release_date - timezone.localdate()).days
    if reminder_at > now or days_until_release == 3:
        UserNotification.objects.create(
            user=subscription.user,
            subscription=subscription,
            kind=UserNotification.Kind.THREE_DAY_REMINDER,
            scheduled_for=max(reminder_at, now),
            title=f"{subscription.yacht_name} is expected to be available in 3 days",
            message=(
                f"{subscription.yacht_name} is expected to become available on "
                f"{release_date.isoformat()}."
            ),
        )
    UserNotification.objects.create(
        user=subscription.user,
        subscription=subscription,
        kind=UserNotification.Kind.AVAILABLE,
        scheduled_for=release_at,
        title=f"{subscription.yacht_name} is expected to be available today",
        message=(
            f"The current reservation is expected to end today "
            f"({release_date.isoformat()})."
        ),
    )


def create_availability_subscription(user, yacht: dict, release_date: date):
    subscription, created = AvailabilitySubscription.objects.get_or_create(
        user=user,
        yacht_slug=yacht["slug"],
        release_date=release_date,
        defaults={"yacht_name": yacht["name"]},
    )
    if created:
        _schedule_notifications(subscription, release_date)
    return subscription, created


def refresh_subscriptions_for_yacht(yacht_slug: str, store=None) -> None:
    release_date = expected_release_date(yacht_slug, store=store)
    effective_date = release_date or timezone.localdate()
    subscriptions = AvailabilitySubscription.objects.filter(yacht_slug=yacht_slug)
    for subscription in subscriptions.select_related("user"):
        if subscription.release_date == effective_date:
            continue
        subscription.release_date = effective_date
        subscription.save(update_fields=["release_date"])
        subscription.notifications.all().delete()
        _schedule_notifications(subscription, effective_date)
