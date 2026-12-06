from django.conf import settings
from django.core.mail import send_mail
from django.core.management.base import BaseCommand
from django.utils import timezone

from notifications.models import UserNotification


class Command(BaseCommand):
    help = "Email scheduled yacht availability notifications that are now due."

    def handle(self, *args, **options) -> None:
        due_notifications = UserNotification.objects.select_related("user").filter(
            scheduled_for__lte=timezone.now(),
            email_sent_at__isnull=True,
        )
        sent = 0
        for notification in due_notifications.iterator():
            send_mail(
                subject=notification.title,
                message=notification.message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[notification.user.email],
                fail_silently=False,
            )
            notification.email_sent_at = timezone.now()
            notification.save(update_fields=["email_sent_at"])
            sent += 1
        self.stdout.write(self.style.SUCCESS(f"Sent {sent} notification email(s)."))
