
import os
import base64
from pathlib import Path
from datetime import timedelta

BASE_DIR = Path(__file__).resolve().parent.parent

DEBUG = os.environ.get("DJANGO_DEBUG", "0").strip().lower() in {"1", "true", "yes", "on"}
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY")
if not SECRET_KEY:
    if DEBUG:
        SECRET_KEY = "dev-only-change-me"
    else:
        raise RuntimeError("DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is disabled.")

# Development accepts LAN hosts so phones on the same Wi-Fi can connect.
ALLOWED_HOSTS = (
    ["*"] if DEBUG
    else [h.strip() for h in os.environ.get("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",") if h.strip()]
)


INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "rest_framework",
    "corsheaders",
    "core",
]


MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
]


ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

TIME_ZONE = "Asia/Kolkata"
USE_TZ = True


DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": os.environ.get("SQLITE_PATH", BASE_DIR / "db.sqlite3"),
    }
}

VAULT_DIR = Path(os.environ.get("PRINTDROP_VAULT_DIR", BASE_DIR / "vault"))

# Vite proxies API requests in development, so browser-to-Django CORS is only needed in production.
if DEBUG:
    CORS_ALLOW_ALL_ORIGINS = True
else:
    CORS_ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]


REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "600/min",
        "session_start": "120/hour",
        "upload": "200/hour",
    },
}


SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=8),
}


VAULT_DIR = BASE_DIR / "vault"

FILE_TTL_HOURS = int(
    os.environ.get("FILE_TTL_HOURS", "24")
)

MAX_UPLOAD_MB = 20
MAX_FILES_PER_SESSION = 15


_encoded_master_key = os.environ.get("PRINTDROP_MASTER_KEY")
if not _encoded_master_key:
    if DEBUG:
        _encoded_master_key = base64.b64encode(b"dev-master-key-32-bytes-long!!!!").decode()
    else:
        raise RuntimeError("PRINTDROP_MASTER_KEY must be set when DJANGO_DEBUG is disabled.")
try:
    MASTER_KEY = base64.b64decode(_encoded_master_key, validate=True)
except Exception as exc:
    raise RuntimeError("PRINTDROP_MASTER_KEY must be valid base64 encoding of 32 bytes.") from exc
if len(MASTER_KEY) != 32:
    raise RuntimeError("PRINTDROP_MASTER_KEY must decode to exactly 32 bytes.")


# Enable HTTPS redirects only behind a TLS-terminating production proxy.
if os.environ.get("PRINTDROP_HTTPS", "0").strip().lower() in {"1", "true", "yes", "on"}:
    MIDDLEWARE.insert(1, "django.middleware.security.SecurityMiddleware")
    SECURE_SSL_REDIRECT = True
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_HSTS_SECONDS = 31536000
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
