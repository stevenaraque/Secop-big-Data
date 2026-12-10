from django.conf import settings
from django.middleware.csrf import get_token
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings as jwt_settings
from .serializers import (
    RegistroSerializer,
    InicioSesionSerializer,
    SolicitarRecuperacionSerializer,
    ConfirmarRecuperacionSerializer,
)


def _cookie_opciones(max_age):
    return {
        "max_age": max_age,
        "httponly": True,
        "secure": settings.AUTH_COOKIE_SECURE,
        "samesite": settings.AUTH_COOKIE_SAMESITE,
    }


def _poner_cookies(respuesta, access, refresh=None):
    """JWT en cookies HttpOnly: JS no puede leerlos (mitiga XSS)."""
    respuesta.set_cookie(
        settings.AUTH_ACCESS_COOKIE,
        access,
        path="/",
        **_cookie_opciones(int(jwt_settings.ACCESS_TOKEN_LIFETIME.total_seconds())),
    )
    if refresh:
        respuesta.set_cookie(
            settings.AUTH_REFRESH_COOKIE,
            refresh,
            path=settings.AUTH_REFRESH_COOKIE_PATH,
            **_cookie_opciones(int(jwt_settings.REFRESH_TOKEN_LIFETIME.total_seconds())),
        )


def _borrar_cookies(respuesta):
    respuesta.delete_cookie(settings.AUTH_ACCESS_COOKIE, path="/")
    respuesta.delete_cookie(settings.AUTH_REFRESH_COOKIE, path=settings.AUTH_REFRESH_COOKIE_PATH)


class VistaRegistro(generics.CreateAPIView):
    """Fix secop-user-enumeration-register-001: respuesta genérica 200 siempre, no 400/201 distinguible.
    Qué: si existe, notifica por email y responde 200 genérico igual que creación. Por qué: evita oracle anon 20/min.
    Espejo de VistaSolicitarRecuperacion (RF-22) que ya es genérica. Último punto de decisión confiable."""
    serializer_class = RegistroSerializer
    permission_classes = [permissions.AllowAny]
    # Público: una cookie de sesión vieja no debe devolver 401 antes de registrarse.
    authentication_classes = []
    # P0-4: scope register 20/min frena enumeración masiva sin tocar anon 200/min del observatorio.
    throttle_scope = "register"

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        correo = serializer.validated_data.get("email")
        nombre_usuario = serializer.validated_data.get("username")
        from django.contrib.auth.models import User
        from django.core.mail import send_mail
        from django.conf import settings

        DETALLE_GENERICO = "Si el correo no existía, cuenta creada; si ya existía, se envió notificación a tu email."
        # Si ya existe (correo o username), no revelar: misma respuesta 200 genérica idéntica a éxito
        # P0-3: iexact evita duplicado Test@X vs test@x (antes exact creaba 2 filas)
        if correo and User.objects.filter(email__iexact=correo).exists():
            try:
                send_mail(
                    subject="Intento de registro — SECOP Insight",
                    message=f"Hola, se intentó registrar {correo}. Si ya tienes cuenta, usa login o recuperar. Si no fuiste tú, ignora.",
                    from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@secop-insight.local"),
                    recipient_list=[correo],
                    fail_silently=True,
                )
            except Exception:
                pass
            return Response(
                {"detalle": DETALLE_GENERICO},
                status=status.HTTP_200_OK,
            )
        # P0-2: username duplicado también retorna 200 genérico (antes 500 IntegrityError = oráculo)
        if nombre_usuario and User.objects.filter(username=nombre_usuario).exists():
            return Response(
                {"detalle": DETALLE_GENERICO},
                status=status.HTTP_200_OK,
            )
        try:
            self.perform_create(serializer)
        except Exception as e:
            # Carrera: duplicado tras nuestro check (email o username) o IntegrityError UNIQUE → 200 genérico
            msg = str(e).lower()
            if (
                "ya está registrado" in str(e)
                or "ya está en uso" in str(e)
                or "unique" in msg
                or "duplicate" in msg
                or "unique constraint" in msg
            ):
                return Response(
                    {"detalle": DETALLE_GENERICO},
                    status=status.HTTP_200_OK,
                )
            raise
        # Fix hunter-auth/register-body-oracle:v1: forma idéntica ambas ramas (solo detalle, sin usuario ni headers).
        return Response(
            {"detalle": DETALLE_GENERICO},
            status=status.HTTP_200_OK,
        )


class VistaLogin(APIView):
    permission_classes = [permissions.AllowAny]
    # Público: un access token expirado en cookie no debe bloquear el re-login.
    authentication_classes = []
    # P0-4: scope login 10/min frena fuerza bruta (antes anon 200/min = 288k/día/IP).
    throttle_scope = "login"

    def post(self, request):
        serializador = InicioSesionSerializer(data=request.data)
        serializador.is_valid(raise_exception=True)
        datos = serializador.create(serializador.validated_data)
        # RNF-08: auditoría login sin exponer contraseña
        try:
            from contratos.services import servicio_contratos
            servicio_contratos.registrar_auditoria(usuario=datos.get("correo") or datos.get("nombre_usuario") or request.data.get("correo",""), accion="login", detalle=f"login {datos.get('correo','')}")
        except Exception:
            pass
        # P0-5: los JWT viajan SOLO en cookies HttpOnly, nunca en el body.
        respuesta = Response(
            {
                "detalle": "Sesión iniciada.",
                "id": datos.get("id"),
                "nombre_usuario": datos.get("nombre_usuario"),
                "correo": datos.get("correo"),
            },
            status=status.HTTP_200_OK,
        )
        _poner_cookies(respuesta, datos["access"], datos.get("refresh"))
        get_token(request)  # deja csrftoken listo para el doble envío
        return respuesta


class VistaLogout(APIView):
    # AllowAny: cerrar sesión debe funcionar aunque el access ya haya expirado.
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        refresh = request.COOKIES.get(settings.AUTH_REFRESH_COOKIE)
        if refresh:
            try:
                from .services import servicio_usuarios
                servicio_usuarios.invalidar_refresh(refresh)
            except Exception:
                pass  # token ya expirado/blacklisteado: igual se borran cookies
        respuesta = Response({"detalle": "Sesión cerrada correctamente."}, status=status.HTTP_205_RESET_CONTENT)
        _borrar_cookies(respuesta)
        return respuesta


class VistaRefresh(APIView):
    """Rota el refresh leyéndolo de la cookie HttpOnly (no del body)."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []  # no fallar por un access cookie expirado

    def post(self, request):
        refresh = request.COOKIES.get(settings.AUTH_REFRESH_COOKIE)
        if not refresh:
            return Response({"detalle": "Sin sesión."}, status=status.HTTP_401_UNAUTHORIZED)
        serializador = TokenRefreshSerializer(data={"refresh": refresh})
        try:
            valido = serializador.is_valid()
        except TokenError:
            valido = False
        if not valido:
            respuesta = Response({"detalle": "Sesión expirada."}, status=status.HTTP_401_UNAUTHORIZED)
            _borrar_cookies(respuesta)
            return respuesta
        datos = serializador.validated_data
        respuesta = Response({"detalle": "Token renovado."}, status=status.HTTP_200_OK)
        _poner_cookies(respuesta, datos["access"], datos.get("refresh"))
        return respuesta


class VistaMe(APIView):
    """Datos mínimos de la sesión actual para el guard del front (cookie → sin JWT legible)."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        usuario = request.user
        return Response(
            {"id": usuario.id, "nombre_usuario": usuario.username, "correo": usuario.email},
            status=status.HTTP_200_OK,
        )


class VistaSesion(APIView):
    """Público: ¿hay sesión por cookie? 200 siempre.

    Qué: el observatorio es público y solo quiere saber si mostrar "Mis oportunidades"
    o "Iniciar sesión". Por qué: /auth/me/ responde 401 sin sesión y ensucia la consola
    del navegador con un error esperado; este endpoint devuelve 200 {autenticado}.
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        usuario = request.user
        if usuario and usuario.is_authenticated:
            return Response(
                {"autenticado": True, "id": usuario.id, "nombre_usuario": usuario.username, "correo": usuario.email},
                status=status.HTTP_200_OK,
            )
        return Response({"autenticado": False}, status=status.HTTP_200_OK)


class VistaCsrf(APIView):
    """Entrega el token CSRF para el doble envío (la cookie la pone el middleware)."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"csrfToken": get_token(request)}, status=status.HTTP_200_OK)


class VistaSolicitarRecuperacion(APIView):
    """RF-22: POST {correo} siempre 200, no revela si existe. Qué: enlace 30min. Por qué: OWASP."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    # P0-4: scope recuperar 20/min evita spam de emails + enumeración.
    throttle_scope = "recuperar"

    def post(self, request):
        serializador = SolicitarRecuperacionSerializer(data=request.data)
        serializador.is_valid(raise_exception=True)
        serializador.save()
        return Response(
            {"detalle": "Si el correo existe, se ha enviado un enlace de recuperación."},
            status=status.HTTP_200_OK,
        )


class VistaConfirmarRecuperacion(APIView):
    """RF-22: POST {token, nueva_contrasena} valida 30min + un solo uso + política. Qué: set_password. Por qué: PBKDF2."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    # P0-4: mismo scope recuperar 20/min (quema de tokens + prueba de enlaces).
    throttle_scope = "recuperar"

    def post(self, request):
        serializador = ConfirmarRecuperacionSerializer(data=request.data)
        serializador.is_valid(raise_exception=True)
        serializador.save()
        # RNF-08: auditoría restablecer contraseña (sin exponer datos sensibles)
        try:
            from contratos.services import servicio_contratos
            servicio_contratos.registrar_auditoria(
                usuario=serializador.validated_data.get("usuario") or request.data.get("usuario",""),
                accion="reset_password",
                detalle="password_reset_success",
            )
        except Exception:
            pass
        return Response({"detalle": "Contraseña restablecida correctamente."}, status=status.HTTP_200_OK)