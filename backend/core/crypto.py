"""Envelope encryption: every file gets its own AES-256-GCM key; that key is wrapped by the master key."""
import os
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from django.conf import settings


def encrypt_bytes(data: bytes):
    file_key, nonce, wrap_nonce = AESGCM.generate_key(256), os.urandom(12), os.urandom(12)
    blob = AESGCM(file_key).encrypt(nonce, data, None)
    wrapped = wrap_nonce + AESGCM(settings.MASTER_KEY).encrypt(wrap_nonce, file_key, None)
    return nonce + blob, wrapped


def decrypt_bytes(blob: bytes, wrapped: bytes) -> bytes:
    file_key = AESGCM(settings.MASTER_KEY).decrypt(bytes(wrapped[:12]), bytes(wrapped[12:]), None)
    return AESGCM(file_key).decrypt(blob[:12], blob[12:], None)
