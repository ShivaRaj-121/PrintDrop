from rest_framework import serializers
from .models import Upload


class UploadSerializer(serializers.ModelSerializer):
    class Meta:
        model = Upload
        fields = ["id", "original_name", "mime", "size", "copies", "color", "duplex", "page_selection", "note", "status", "created_at", "expires_at"]
