from django.conf import settings
from django.contrib.auth.models import User
from django.db import transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.tokens import RefreshToken
from io import BytesIO
import re
import pymupdf as fitz
from PIL import Image
from pypdf import PdfReader, PdfWriter

from . import crypto
from .models import Shop, CustomerSession, Upload
from .serializers import UploadSerializer

MAGIC = {b"%PDF": "application/pdf", b"\x89PNG": "image/png", b"\xff\xd8\xff": "image/jpeg"}


class SessionStartThrottle(AnonRateThrottle): scope = "session_start"
class UploadThrottle(AnonRateThrottle):
    """Limits sending files only; polling the list must never be throttled."""
    scope = "upload"
    def allow_request(self, request, view):
        return True if request.method != "POST" else super().allow_request(request, view)


def sniff(data: bytes):
    return next((m for sig, m in MAGIC.items() if data.startswith(sig)), None)


def customer_session(request):
    h = request.headers.get("Authorization", "")
    if not h.startswith("Session "):
        raise AuthenticationFailed("Missing session")
    s = CustomerSession.objects.filter(token_hash=CustomerSession.hash_token(h[8:]), expires_at__gt=timezone.now()).first()
    if not s or s.blocked:
        raise AuthenticationFailed("Session expired or blocked")
    return s


# Shop owner API.
@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    d = request.data
    email, pw, name = (d.get("email") or "").strip().lower(), d.get("password") or "", (d.get("shop_name") or "").strip()
    if not (email and name and len(pw) >= 8):
        return Response({"detail": "Enter shop name, email and a password of at least 8 characters."}, status=400)
    if not d.get("accepted_terms"):
        return Response({"detail": "Please accept the Terms and Conditions."}, status=400)
    if User.objects.filter(username=email).exists():
        return Response({"detail": "This email is already registered."}, status=400)
    base, slug, i = slugify(name) or "shop", None, 1
    slug = base
    while Shop.objects.filter(slug=slug).exists():
        i += 1; slug = f"{base}-{i}"
    user = User.objects.create_user(username=email, email=email, password=pw)
    Shop.objects.create(owner=user, name=name, slug=slug)
    r = RefreshToken.for_user(user)
    return Response({"access": str(r.access_token), "refresh": str(r)}, status=201)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def shop_me(request):
    s = request.user.shop
    return Response({"name": s.name, "slug": s.slug})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def shop_sessions(request):
    now = timezone.now()
    out = []
    for s in request.user.shop.sessions.filter(expires_at__gt=now):
        ups = s.uploads.all()
        latest = ups.order_by("-created_at").first()
        out.append({"id": s.id, "last4": s.last4, "blocked": s.blocked,
                    "pending": ups.filter(status="sent").count(), "total": ups.count(),
                    "last_at": latest.created_at if latest else s.created_at})
    out.sort(key=lambda x: x["last_at"], reverse=True)
    return Response(out)


def _owned_upload(request, pk):
    return get_object_or_404(Upload, pk=pk, session__shop=request.user.shop)


def _page_indexes(selection, page_count):
    if not selection:
        return list(range(page_count))
    if len(selection) > 100 or not re.fullmatch(r"\d+(?:\s*-\s*\d+)?(?:\s*,\s*\d+(?:\s*-\s*\d+)?)*", selection):
        raise ValueError("Invalid page selection.")
    indexes = []
    for item in selection.split(","):
        parts = item.strip().split("-")
        start = int(parts[0])
        end = int(parts[-1])
        if start < 1 or end < start or end > page_count:
            raise ValueError("Page selection is outside this PDF's page range.")
        indexes.extend(range(start - 1, end))
    return indexes


def _print_pdf(upload, plain):
    if upload.mime == "application/pdf":
        document = fitz.open(stream=plain, filetype="pdf")
        indexes = _page_indexes(upload.page_selection, len(document))
        if not upload.color:
            for index in set(indexes):
                document[index].recolor(1)
        processed = document.tobytes(garbage=4, deflate=True)
        reader = PdfReader(BytesIO(processed), strict=False)
    else:
        image = Image.open(BytesIO(plain)).convert("RGB" if upload.color else "L")
        source = BytesIO()
        image.save(source, format="PDF", resolution=150.0)
        reader = PdfReader(BytesIO(source.getvalue()), strict=False)
        indexes = list(range(len(reader.pages)))

    writer = PdfWriter()
    for _ in range(upload.copies):
        for index in indexes:
            writer.add_page(reader.pages[index])
    output = BytesIO()
    writer.write(output)
    return output.getvalue()


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def shop_session_uploads(request, pk):
    s = get_object_or_404(request.user.shop.sessions, pk=pk)
    return Response(UploadSerializer(s.uploads.order_by("-created_at"), many=True).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def shop_upload_file(request, pk):
    u = _owned_upload(request, pk)
    plain = crypto.decrypt_bytes(u.path.read_bytes(), u.wrapped_key)
    printable = _print_pdf(u, plain)
    resp = HttpResponse(printable, content_type="application/pdf")
    resp["Cache-Control"] = "no-store"
    return resp


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def shop_upload_printed(request, pk):
    u = _owned_upload(request, pk)
    u.status = "printed"; u.save(update_fields=["status"])
    return Response(UploadSerializer(u).data)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def shop_upload_delete(request, pk):
    _delete(_owned_upload(request, pk)); return Response(status=204)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def shop_session_block(request, pk):
    s = get_object_or_404(request.user.shop.sessions, pk=pk)
    s.blocked = True; s.save(update_fields=["blocked"])
    for u in s.uploads.all(): _delete(u)
    return Response(status=204)


def _copies(v):
    try: return max(1, min(int(v), 100))
    except (TypeError, ValueError): return 1


def _delete(u):
    u.path.unlink(missing_ok=True); u.delete()


# Customer API.
@api_view(["GET"])
@permission_classes([AllowAny])
def public_shop(request, slug):
    s = Shop.objects.filter(slug=slug).first()
    if not s: return Response({"detail": "Shop not found."}, status=404)
    return Response({"name": s.name, "slug": s.slug, "ttl_hours": settings.FILE_TTL_HOURS})


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([SessionStartThrottle])
def public_start(request, slug):
    shop = Shop.objects.filter(slug=slug).first()
    if not shop: return Response({"detail": "Shop not found."}, status=404)
    if not request.data.get("accepted_terms"):
        return Response({"detail": "Please accept the Terms and Conditions."}, status=400)
    s, token = CustomerSession.start(shop)
    return Response({"code": s.code8, "token": token}, status=201)


@api_view(["GET", "POST"])
@permission_classes([AllowAny])
@throttle_classes([UploadThrottle])
def public_uploads(request):
    s = customer_session(request)
    if request.method == "GET":
        return Response(UploadSerializer(s.uploads.order_by("-created_at"), many=True).data)
    f = request.FILES.get("file")
    if not f: return Response({"detail": "Choose a file to send."}, status=400)
    if f.size > settings.MAX_UPLOAD_MB * 1024 * 1024:
        return Response({"detail": f"File is larger than {settings.MAX_UPLOAD_MB} MB."}, status=400)
    if s.uploads.count() >= settings.MAX_FILES_PER_SESSION:
        return Response({"detail": "File limit reached for this session."}, status=400)
    data = f.read()
    mime = sniff(data)
    if not mime: return Response({"detail": "Only PDF, JPG and PNG files are supported."}, status=400)
    page_selection = (request.data.get("page_selection") or "").strip()
    if page_selection and mime != "application/pdf":
        return Response({"detail": "Page selection only applies to PDF files."}, status=400)
    if mime == "application/pdf":
        try:
            reader = PdfReader(BytesIO(data), strict=False)
            _page_indexes(page_selection, len(reader.pages))
        except Exception:
            return Response({"detail": "This PDF is invalid, locked, or has an invalid page selection. Enter pages like 1-3, 5, within the document's page range."}, status=400)
    blob, wrapped = crypto.encrypt_bytes(data)
    p = request.data
    with transaction.atomic():
        u = Upload(session=s, original_name=f.name[:200], mime=mime, size=f.size, wrapped_key=wrapped,
                   copies=_copies(p.get("copies")),
                   color=p.get("color") == "true", duplex=p.get("duplex") == "true",
                   page_selection=page_selection,
                   note=(p.get("note") or "")[:300])
        settings.VAULT_DIR.mkdir(exist_ok=True)
        u.path.write_bytes(blob); u.save()
    return Response(UploadSerializer(u).data, status=201)


@api_view(["DELETE"])
@permission_classes([AllowAny])
def public_upload_delete(request, pk):
    s = customer_session(request)
    _delete(get_object_or_404(s.uploads, pk=pk)); return Response(status=204)


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    return Response({"ok": True})
