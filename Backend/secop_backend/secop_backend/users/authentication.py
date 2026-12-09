"""Autenticación JWT por cookie HttpOnly + CSRF para métodos inseguros.

Qué: lee el access token de la cookie (no de localStorage) y exige el header
X-CSRFToken en POST/PUT/PATCH/DELETE. Por qué: una cookie viaja sola con cada
request; sin CSRF, otro sitio podría actuar en nombre del usuario.
El header Authorization: Bearer sigue soportado (tests, Swagger, clientes).
"""

from django.conf import settings
from rest_framework import exceptions
from rest_framework.authentication import CSRFCheck
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken


def enforce_csrf(request):
    """Misma comprobación que DRF SessionAuthentication (doble envío cookie/header)."""

    def dummy_get_response(request):  # noqa: ARG001
        return None

    check = CSRFCheck(dummy_get_response)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise exceptions.PermissionDenied(f"CSRF Failed: {reason}")


class CookieJWTAuthentication(JWTAuthentication):
    def authenticate(self, request):
        raw = request.COOKIES.get(settings.AUTH_ACCESS_COOKIE)
        if raw is None:
            # Sin cookie: sigue funcionando el Bearer clásico (tests, Swagger).
            return super().authenticate(request)
        try:
            validated = self.get_validated_token(raw)
        except InvalidToken:
            # Cookie inválida/expirada = anónimo: el 401 lo decide el permiso de la vista.
            # Así el observatorio público sigue respondiendo aunque la cookie haya muerto.
            return None
        enforce_csrf(request)
        return self.get_user(validated), validated
