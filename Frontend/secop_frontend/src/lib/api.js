// lib/api.js — único punto de acceso al backend.
// Sesión: JWT en cookies HttpOnly (JS nunca ve el token) + CSRF de doble envío.
// Uso: import { API_URL, authFetch, verificarSesion, doLogout } from "../lib/api.js"

export const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "/api" : "http://127.0.0.1:8000/api");

const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);
const RUTAS_AUTH = ["/auth/login/", "/auth/register/", "/auth/token/refresh/", "/auth/recuperar/", "/auth/restablecer/", "/auth/csrf/"];
const esRutaAuth = (path) => RUTAS_AUTH.some((p) => path.includes(p));

function buildUrl(path, params) {
  const base = path.startsWith("http") ? path : `${API_URL}${path}`;
  if (!params) return base;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

// CSRF de doble envío. El token se guarda en memoria (no en localStorage).
// Si la cookie csrftoken es legible (mismo origen) se reutiliza; si no
// (front y API en dominios distintos), se pide a /auth/csrf/.
let _csrf = null;
let _csrfPromise = null;

function leerCookie(nombre) {
  const par = document.cookie.split("; ").find((c) => c.startsWith(`${nombre}=`));
  return par ? par.slice(nombre.length + 1) : null;
}

async function obtenerCsrf() {
  if (_csrf) return _csrf;
  const deCookie = leerCookie("csrftoken");
  if (deCookie) {
    _csrf = deCookie;
    return _csrf;
  }
  if (!_csrfPromise) {
    _csrfPromise = fetch(`${API_URL}/auth/csrf/`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : {}))
      .then((d) => { _csrf = d.csrfToken || null; return _csrf; })
      .catch(() => null)
      .finally(() => { _csrfPromise = null; });
  }
  return _csrfPromise;
}

// DRF: {detail} o {campo: ["msg"]}. Lo aplana a texto legible.
function mensajeDeError(j, fallback) {
  if (!j || typeof j !== "object") return fallback;
  if (j.detalle || j.detail || j.error) return String(j.detalle || j.detail || j.error);
  const partes = [];
  for (const [k, v] of Object.entries(j)) {
    const m = Array.isArray(v) ? v.join(" ") : v && typeof v === "object" ? JSON.stringify(v) : String(v);
    partes.push(k === "non_field_errors" ? m : `${k}: ${m}`);
  }
  return (partes.join(" · ") || fallback).slice(0, 220);
}

async function requestConTimeout(url, init, timeoutMs) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: init.signal ?? ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

/**
 * fetch autenticado por cookie: timeout, CSRF, 401→refresh→reintento y errores DRF legibles.
 * @template [T=unknown]
 * @param {string} path
 * @param {RequestInit & {params?: Record<string, string|number|boolean|null|undefined>, token?: string|null, timeoutMs?: number, retry401?: boolean}} [opciones]
 * @returns {Promise<T|Response>} JSON parseado, o Response cruda (CSV/blob).
 */
export async function authFetch(path, { params, token, timeoutMs = 45000, retry401 = true, ...init } = {}) {
  const url = buildUrl(path, params);
  const metodo = String(init.method || "GET").toUpperCase();
  const armarInit = async (tok) => {
    const headers = {
      ...(init.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
      ...(init.headers || {}),
    };
    // Solo la auth por cookie necesita CSRF; con Bearer explícito no hay cookie en juego.
    if (!METODOS_SEGUROS.has(metodo) && !tok) {
      const csrf = await obtenerCsrf();
      if (csrf) headers["X-CSRFToken"] = csrf;
    }
    return { ...init, credentials: "include", headers };
  };

  let r;
  try {
    r = await requestConTimeout(url, await armarInit(token), timeoutMs);
    if (r.status === 401 && retry401 && !esRutaAuth(path)) {
      const res = await refreshAccess();
      if (res.ok) r = await requestConTimeout(url, await armarInit(null), timeoutMs);
      else if (res.definitivo) await doLogout();
    }
  } catch (err) {
    if (err?.name === "AbortError") {
      const e = new Error(`Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s). Revisa backend /api.`);
      e.status = 408;
      e.url = path;
      throw e;
    }
    throw err;
  }

  if (!r.ok) {
    let detalle = `HTTP ${r.status}`;
    try {
      detalle = mensajeDeError(await r.clone().json(), detalle);
    } catch {
      try {
        const txt = await r.clone().text();
        if (txt) detalle = txt.slice(0, 200);
      } catch {
        /* conserva HTTP status */
      }
    }
    const e = new Error(detalle);
    e.status = r.status;
    e.url = path;
    throw e;
  }

  const ct = r.headers.get("content-type") || "";
  if (ct.includes("application/json")) return r.json();
  return r;
}

/**
 * Cierra sesión (borra cookies en el backend) y, por defecto, redirige a /login.
 * @param {boolean} [redirect]
 * @returns {Promise<void>}
 */
export async function doLogout(redirect = true) {
  try {
    await requestConTimeout(`${API_URL}/auth/logout/`, { method: "POST", credentials: "include" }, 10000);
  } catch {
    /* red caída: las cookies expiran solas; igual se redirige */
  }
  if (redirect && !window.location.pathname.startsWith("/login")) window.location.href = "/login";
}

// Refresh single-flight: todas las llamadas 401 concurrentes comparten una promesa.
// Devuelve { ok, definitivo }:
//   ok         → true si el backend renovó las cookies
//   definitivo → true = el backend RECHAZÓ el refresh (400/401/403) → cerrar sesión
//                false = red/timeout/5xx → transitorio, NO destruir la sesión
let _refreshPromise = null;
/**
 * Renueva las cookies de sesión (single-flight).
 * @param {{timeoutMs?: number}} [opciones]
 * @returns {Promise<import("./tipos.js").ResultadoRefresh>}
 */
export function refreshAccess({ timeoutMs = 15000 } = {}) {
  if (_refreshPromise) return _refreshPromise;
  _refreshPromise = (async () => {
    try {
      const r = await requestConTimeout(
        `${API_URL}/auth/token/refresh/`,
        { method: "POST", credentials: "include" },
        timeoutMs,
      );
      if (r.ok) return { ok: true, definitivo: false };
      return { ok: false, definitivo: [400, 401, 403].includes(r.status) };
    } catch {
      // AbortError (timeout) o TypeError (red caída): transitorio.
      return { ok: false, definitivo: false };
    } finally {
      _refreshPromise = null;
    }
  })();
  return _refreshPromise;
}

/**
 * Comprueba la sesión por cookie (GET /auth/me/) y la renueva si expiró.
 * Sin efectos secundarios: no cierra sesión ni redirige (eso lo decide la ruta).
 * @param {{timeoutMs?: number}} [opciones]
 * @returns {Promise<import("./tipos.js").VerificacionSesion>}
 */
export async function verificarSesion({ timeoutMs = 15000 } = {}) {
  try {
    let r = await requestConTimeout(`${API_URL}/auth/me/`, { credentials: "include" }, timeoutMs);
    if (r.status === 401) {
      const res = await refreshAccess({ timeoutMs });
      if (!res.ok) return { autenticado: false, definitivo: res.definitivo };
      r = await requestConTimeout(`${API_URL}/auth/me/`, { credentials: "include" }, timeoutMs);
    }
    if (r.ok) return { autenticado: true, definitivo: false, usuario: await r.json() };
    if (r.status === 401) return { autenticado: false, definitivo: true };
    return { autenticado: false, definitivo: false }; // 5xx: transitorio
  } catch {
    return { autenticado: false, definitivo: false }; // red/timeout
  }
}
