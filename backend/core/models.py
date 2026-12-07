import hashlib, secrets, uuid
from datetime import timedelta
from django.conf import settings
from django.contrib.auth.models import User
from django.db import models
from django.utils import timezone


def _expiry():
    return timezone.now() + timedelta(hours=settings.FILE_TTL_HOURS)


class Shop(models.Model):
    owner = models.OneToOneField(User, on_delete=models.CASCADE, related_name="shop")
    name = models.CharField(max_length=80)
    slug = models.SlugField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)


class CustomerSession(models.Model):
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE, related_name="sessions")
    code8 = models.CharField(max_length=8)
    last4 = models.CharField(max_length=4)
    token_hash = models.CharField(max_length=64, unique=True)
    blocked = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(default=_expiry)

    @staticmethod
    def hash_token(t): return hashlib.sha256(t.encode()).hexdigest()

    @classmethod
    def start(cls, shop):
        active = set(cls.objects.filter(shop=shop, expires_at__gt=timezone.now()).values_list("last4", flat=True))
        for _ in range(50):
            code = f"{secrets.randbelow(10**8):08d}"
            if code[4:] not in active:
                token = secrets.token_urlsafe(32)
                return cls.objects.create(shop=shop, code8=code, last4=code[4:], token_hash=cls.hash_token(token)), token
        raise RuntimeError("No free codes")


class Upload(models.Model):
    class Status(models.TextChoices):
        SENT = "sent"; PRINTED = "printed"
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session = models.ForeignKey(CustomerSession, on_delete=models.CASCADE, related_name="uploads")
    original_name = models.CharField(max_length=200)
    mime = models.CharField(max_length=40)
    size = models.PositiveIntegerField()
    wrapped_key = models.BinaryField()
    copies = models.PositiveSmallIntegerField(default=1)
    color = models.BooleanField(default=False)
    duplex = models.BooleanField(default=False)
    page_selection = models.CharField(max_length=100, blank=True)
    note = models.CharField(max_length=300, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.SENT)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(default=_expiry)

    @property
    def path(self): return settings.VAULT_DIR / f"{self.id}.bin"
    class Meta: ordering = ["created_at"]
