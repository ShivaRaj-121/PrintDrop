from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from . import views as v

urlpatterns = [
    path("health/", v.health),
    path("auth/register/", v.register),
    path("auth/login/", TokenObtainPairView.as_view()),
    path("auth/refresh/", TokenRefreshView.as_view()),
    path("shop/me/", v.shop_me),
    path("shop/sessions/", v.shop_sessions),
    path("shop/sessions/<int:pk>/uploads/", v.shop_session_uploads),
    path("shop/sessions/<int:pk>/block/", v.shop_session_block),
    path("shop/uploads/<uuid:pk>/file/", v.shop_upload_file),
    path("shop/uploads/<uuid:pk>/printed/", v.shop_upload_printed),
    path("shop/uploads/<uuid:pk>/", v.shop_upload_delete),
    path("public/shops/<slug:slug>/", v.public_shop),
    path("public/shops/<slug:slug>/sessions/", v.public_start),
    path("public/uploads/", v.public_uploads),
    path("public/uploads/<uuid:pk>/", v.public_upload_delete),
]
