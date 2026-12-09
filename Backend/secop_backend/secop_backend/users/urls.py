from django.urls import path
from .views import (
    VistaRegistro,
    VistaLogin,
    VistaLogout,
    VistaRefresh,
    VistaMe,
    VistaCsrf,
    VistaSolicitarRecuperacion,
    VistaConfirmarRecuperacion,
)

urlpatterns = [
    path("register/", VistaRegistro.as_view(), name="registro"),
    path("login/", VistaLogin.as_view(), name="inicio_sesion"),
    path("logout/", VistaLogout.as_view(), name="cierre_sesion"),
    # JWT en cookies HttpOnly: el refresh lee la cookie, no el body.
    path("token/refresh/", VistaRefresh.as_view(), name="token_refresh"),
    path("me/", VistaMe.as_view(), name="sesion_actual"),
    path("csrf/", VistaCsrf.as_view(), name="csrf"),
    path("recuperar/", VistaSolicitarRecuperacion.as_view(), name="solicitar_recuperacion"),
    path("restablecer/", VistaConfirmarRecuperacion.as_view(), name="confirmar_recuperacion"),
]
