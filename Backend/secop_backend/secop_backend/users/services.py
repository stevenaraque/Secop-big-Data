import hashlib
import os
import re
import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken, TokenError

def _validar_politica_contrasena(contrasena: str, nombre_usuario=None, correo=None):
    """RF-03/RF-22 + P1-3: 8-128 chars, may/min/número, no común, no similar a usuario/correo.
    Qué: bloquea Password1 y claves con el username dentro. Por qué: la política anterior dejaba pasar comunes."""
    contrasena = contrasena or ""
    if len(contrasena) < 8:
        raise ValueError("La contraseña debe tener al menos 8 caracteres.")
    if len(contrasena) > 128:
        raise ValueError("La contraseña debe tener máximo 128 caracteres.")
    if not re.search(r"[A-Z]", contrasena):
        raise ValueError("La contraseña debe tener al menos una mayúscula.")
    if not re.search(r"[a-z]", contrasena):
        raise ValueError("La contraseña debe tener al menos una minúscula.")
    if not re.search(r"[0-9]", contrasena):
        raise ValueError("La contraseña debe tener al menos un número.")
    # P1-3: comunes vía lista Django (20k, incluye Password1) — antes solo may/min/num la dejaba pasar
    from django.core.exceptions import ValidationError as DjangoValidationError
    from django.contrib.auth.password_validation import CommonPasswordValidator
    try:
        CommonPasswordValidator().validate(contrasena)
    except DjangoValidationError:
        raise ValueError("La contraseña es demasiado común. Elige otra menos predecible.")
    # P1-3: similitud vía UserAttributeSimilarityValidator estándar (SequenceMatcher 0.7).
    # Antes ni se chequeaba; un substring casero habría sido demasiado agresivo (ej: "test" bloqueaba Test1234A).
    if nombre_usuario or correo:
        from django.contrib.auth.password_validation import UserAttributeSimilarityValidator
        candidato = User(username=nombre_usuario or "", email=correo or "")
        try:
            UserAttributeSimilarityValidator().validate(contrasena, candidato)
        except DjangoValidationError:
            raise ValueError("La contraseña es demasiado similar al usuario o correo. Elige otra.")


def _normalizar_correo(correo: str) -> str:
    """P0-3: normaliza email para evitar duplicados por caso/espacios.
    Qué: strip + lower completo. Por qué: Test@X.com vs test@x.com creaban 2 filas y .get() → 500."""
    return (correo or "").strip().lower()


class ServicioUsuarios:
    """Service Layer para identidad - evita vistas gordas (SRP + DIP)"""

    def __init__(self, modelo_usuario=User, generador_token=RefreshToken, modelo_token=None):
        self.modelo_usuario = modelo_usuario
        self.generador_token = generador_token
        # DIP: modelo_token inyectable para tests (mock)
        self.modelo_token = modelo_token

    def registrar(self, nombre_usuario, correo, contrasena):
        correo = _normalizar_correo(correo)
        # P1-3: defensa en profundidad — el serializer ya valida, pero llamadas directas también quedan cubiertas
        _validar_politica_contrasena(contrasena, nombre_usuario=nombre_usuario, correo=correo)
        if self.modelo_usuario.objects.filter(email__iexact=correo).exists():
            raise ValueError("El correo ya está registrado.")
        if nombre_usuario and self.modelo_usuario.objects.filter(username=nombre_usuario).exists():
            raise ValueError("El nombre de usuario ya está en uso.")
        return self.modelo_usuario.objects.create_user(
            username=nombre_usuario, email=correo, password=contrasena
        )

    def autenticar(self, correo, contrasena):
        correo = _normalizar_correo(correo)
        # P0-3: iexact + first() tolera duplicados legacy sin 500 MultipleObjectsReturned
        usuario = self.modelo_usuario.objects.filter(email__iexact=correo).order_by("id").first()
        if not usuario:
            # run-4 #4: trabajo constante para no filtrar existencia por timing.
            # Se ejecuta un authenticate contra un hash dummy para igualar el coste PBKDF2.
            authenticate(username="__no_such_user__", password=contrasena or "")
            raise ValueError("Credenciales inválidas.")
        usuario_auth = authenticate(username=usuario.username, password=contrasena)
        if not usuario_auth:
            raise ValueError("Credenciales inválidas.")
        return usuario_auth

    def crear_tokens(self, usuario):
        refresh = self.generador_token.for_user(usuario)
        return {
            "id": usuario.id,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "nombre_usuario": usuario.username,
            "correo": usuario.email,
        }

    def invalidar_refresh(self, refresh_token):
        try:
            token = self.generador_token(refresh_token)
            token.blacklist()
        except TokenError as e:
            raise ValueError("Token inválido o ya expirado.") from e

    # --- RF-22: recuperación ---
    def _get_modelo_token(self):
        if self.modelo_token is not None:
            return self.modelo_token
        from .models import TokenRecuperacion

        return TokenRecuperacion

    def solicitar_recuperacion(self, correo: str):
        """Crea token 30min si correo existe. No revela si no existe (OWASP). Qué: enlace único. Por qué: 200 siempre."""
        correo = _normalizar_correo(correo)
        # P0-3: iexact + first() — mismo criterio que autenticar, sin 500 en duplicados legacy
        usuario = self.modelo_usuario.objects.filter(email__iexact=correo).order_by("id").first()
        if not usuario:
            return None  # no revelar — caller responde 200 igual
        ModeloToken = self._get_modelo_token()
        token_str = uuid.uuid4().hex  # 32 chars hex único (va en el email, nunca se guarda en claro)
        # SECOP-U1: solo hash SHA-256 en BD + invalida previos vivos. Qué: quema enlaces viejos. Por qué: 1 solo link válido por usuario.
        digest = hashlib.sha256(token_str.encode()).hexdigest()
        ModeloToken.objects.filter(usuario=usuario, usado=False).update(usado=True)
        expira = timezone.now() + timedelta(minutes=30)
        token_obj = ModeloToken.objects.create(
            usuario=usuario, token=digest, expira_en=expira
        )
        # Enviar email console (dev) — en prod sería SMTP real
        # P1: URL por env para prod. Qué: FRONTEND_URL. Por qué: localhost rompe email en Vercel.
        base_front = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
        enlace = f"{base_front}/restablecer?token={token_str}"
        try:
            send_mail(
                subject="Recupera tu contraseña — SECOP Insight",
                message=f"Hola {usuario.username},\n\nUsa este enlace (expira en 30 min, un solo uso):\n{enlace}\n\nSi no solicitaste, ignora.",
                from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@secop-insight.local"),
                recipient_list=[correo],
                fail_silently=True,
            )
        except Exception:
            pass  # console backend no falla, pero no bloquear flujo
        return token_obj

    def confirmar_recuperacion(self, token_str: str, nueva_contrasena: str):
        """Valida token no usado/no expirado + política + set_password. Qué: un solo uso 30min atómico. Por qué: RF-22 + SECOP-U1."""
        _validar_politica_contrasena(nueva_contrasena)
        ModeloToken = self._get_modelo_token()
        # SECOP-U1: el link trae raw, en BD solo vive el hash. Consumo atómico anti doble-uso.
        digest = hashlib.sha256((token_str or "").encode()).hexdigest()
        try:
            with transaction.atomic():
                token_obj = ModeloToken.objects.select_for_update().select_related("usuario").get(token=digest)
                if token_obj.usado:
                    raise ValueError("Enlace ya utilizado.")
                if token_obj.esta_expirado():
                    raise ValueError("Enlace expirado.")
                usuario = token_obj.usuario
                # P1-3: similitud se valida con el usuario real (antes solo formato, sin contexto)
                _validar_politica_contrasena(
                    nueva_contrasena, nombre_usuario=usuario.username, correo=usuario.email
                )
                usuario.set_password(nueva_contrasena)
                usuario.save(update_fields=["password"])
                token_obj.usado = True
                token_obj.save(update_fields=["usado"])
                # SECOP: revocar todos los refresh tokens vigentes del usuario para
                # que la recuperacion de cuenta cierre sesiones previas (run-4 #3).
                try:
                    from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken
                    for ot in OutstandingToken.objects.filter(user=usuario):
                        BlacklistedToken.objects.get_or_create(token=ot)
                except Exception:
                    pass  # blacklist app no instalada o ya revocado: no bloquear el flujo
                return usuario
        except ModeloToken.DoesNotExist:
            raise ValueError("Enlace inválido o expirado.")


servicio_usuarios = ServicioUsuarios()
