from django.core.management.base import BaseCommand
from django.utils import timezone
from core.models import Upload, CustomerSession


class Command(BaseCommand):
    help = "Delete expired files and sessions. Run every 10 minutes via cron."

    def handle(self, *a, **k):
        now, n = timezone.now(), 0
        for u in Upload.objects.filter(expires_at__lte=now):
            u.path.unlink(missing_ok=True); u.delete(); n += 1
        CustomerSession.objects.filter(expires_at__lte=now).delete()
        self.stdout.write(f"Removed {n} expired file(s)")
