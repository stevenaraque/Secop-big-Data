import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { API_URL, authFetch, doLogout, refreshAccess, verificarSesion } from "./api.js";

// Response real (Node/undici) para que authFetch pueda leer headers/clone igual que en el navegador.
function respuesta(body, status = 200, headers = {}) {
  const texto = body === undefined ? null : JSON.stringify(body);
  return new Response(texto, {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function urlDeLlamada(n) {
  return String(fetch.mock.calls[n][0]);
}

describe("authFetch", () => {
  let fetch;

  beforeEach(() => {
    fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    // CSRF legible como cookie (mismo origen): evita el GET /auth/csrf/ extra.
    document.cookie = "csrftoken=test-csrf";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parsea JSON, envía credenciales y arma los query params", async () => {
    fetch.mockResolvedValueOnce(respuesta({ ok: 1 }));

    const data = await authFetch("/contratos/", { params: { depto: "Huila", page: 0, vacio: "" } });

    expect(data).toEqual({ ok: 1 });
    expect(urlDeLlamada(0)).toBe(`${API_URL}/contratos/?depto=Huila&page=0`);
    expect(fetch.mock.calls[0][1].credentials).toBe("include");
  });

  it("devuelve la Response cruda cuando no es JSON (CSV)", async () => {
    fetch.mockResolvedValueOnce(
      new Response("a,b\n1,2", { status: 200, headers: { "content-type": "text/csv" } }),
    );

    const r = await authFetch("/exportar/");

    expect(r).toBeInstanceOf(Response);
  });

  it("aplana errores DRF y adjunta status/url al Error", async () => {
    fetch.mockResolvedValueOnce(
      respuesta({ correo: ["Ya existe."], non_field_errors: ["Fallo."] }, 400),
    );

    const error = await authFetch("/registro/", { method: "POST", body: "{}" }).catch((e) => e);

    expect(error.status).toBe(400);
    expect(error.url).toBe("/registro/");
    expect(error.message).toContain("correo: Ya existe.");
    expect(error.message).toContain("Fallo.");
  });

  it("en 401 refresca y reintenta una sola vez", async () => {
    fetch
      .mockResolvedValueOnce(respuesta({ detail: "no" }, 401))
      .mockResolvedValueOnce(respuesta({}, 200)) // refresh
      .mockResolvedValueOnce(respuesta({ ok: true }, 200));

    const data = await authFetch("/privado/");

    expect(data).toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(urlDeLlamada(1)).toContain("/auth/token/refresh/");
  });

  it("no reintenta en rutas de auth (el refresh no se refresca a sí mismo)", async () => {
    fetch.mockResolvedValueOnce(respuesta({ detalle: "Credenciales inválidas." }, 401));

    await expect(authFetch("/auth/login/", { method: "POST" })).rejects.toMatchObject({ status: 401 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("añade X-CSRFToken en métodos inseguros cuando usa cookies", async () => {
    fetch.mockResolvedValueOnce(respuesta({ ok: 1 }));

    await authFetch("/radares/", { method: "POST", body: JSON.stringify({ a: 1 }) });

    const init = fetch.mock.calls[0][1];
    expect(init.headers["X-CSRFToken"]).toBe("test-csrf");
    expect(init.headers["Content-Type"]).toBe("application/json");
  });

  it("con Bearer explícito no pide CSRF ni depende de cookies", async () => {
    fetch.mockResolvedValueOnce(respuesta({ ok: 1 }));

    await authFetch("/radares/", { method: "POST", token: "abc", body: JSON.stringify({ a: 1 }) });

    const init = fetch.mock.calls[0][1];
    expect(init.headers.Authorization).toBe("Bearer abc");
    expect(init.headers["X-CSRFToken"]).toBeUndefined();
  });

  it("convierte el timeout en un error 408 con url", async () => {
    fetch.mockImplementationOnce(
      (url, init) =>
        new Promise((_, reject) => {
          init.signal.addEventListener("abort", () =>
            reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
          );
        }),
    );

    await expect(authFetch("/lento/", { timeoutMs: 10 })).rejects.toMatchObject({
      status: 408,
      url: "/lento/",
    });
  });
});

describe("refreshAccess", () => {
  let fetch;

  beforeEach(() => {
    fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("es single-flight: llamadas concurrentes comparten una sola petición", async () => {
    let resolver;
    fetch.mockImplementationOnce(
      () => new Promise((res) => { resolver = () => res(new Response(null, { status: 204 })); }),
    );

    const p1 = refreshAccess();
    const p2 = refreshAccess();

    expect(fetch).toHaveBeenCalledTimes(1);

    resolver();
    await expect(p1).resolves.toEqual({ ok: true, definitivo: false });
    await expect(p2).resolves.toEqual({ ok: true, definitivo: false });
  });

  it("marca definitivo cuando el backend rechaza el refresh (401)", async () => {
    fetch.mockResolvedValueOnce(respuesta({ detail: "expirado" }, 401));

    await expect(refreshAccess()).resolves.toEqual({ ok: false, definitivo: true });
  });

  it("no marca definitivo ante un 5xx o caída de red", async () => {
    fetch.mockResolvedValueOnce(respuesta({}, 500));
    await expect(refreshAccess()).resolves.toEqual({ ok: false, definitivo: false });

    fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(refreshAccess()).resolves.toEqual({ ok: false, definitivo: false });
  });
});

describe("verificarSesion", () => {
  let fetch;

  beforeEach(() => {
    fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("devuelve el usuario si /auth/me/ responde", async () => {
    fetch.mockResolvedValueOnce(respuesta({ id: 1, correo: "a@b.co" }));

    const res = await verificarSesion();

    expect(res).toEqual({
      autenticado: true,
      definitivo: false,
      usuario: { id: 1, correo: "a@b.co" },
    });
  });

  it("refresca si /auth/me/ da 401 y luego responde", async () => {
    fetch
      .mockResolvedValueOnce(respuesta({ detail: "no" }, 401))
      .mockResolvedValueOnce(respuesta({}, 200))
      .mockResolvedValueOnce(respuesta({ id: 2 }));

    const res = await verificarSesion();

    expect(res.autenticado).toBe(true);
    expect(res.usuario).toEqual({ id: 2 });
  });

  it("sin sesión válida devuelve definitivo", async () => {
    fetch
      .mockResolvedValueOnce(respuesta({ detail: "no" }, 401))
      .mockResolvedValueOnce(respuesta({ detail: "no" }, 401));

    await expect(verificarSesion()).resolves.toEqual({ autenticado: false, definitivo: true });
  });

  it("un fallo de red es transitorio, no definitivo", async () => {
    fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await expect(verificarSesion()).resolves.toEqual({ autenticado: false, definitivo: false });
  });
});

describe("doLogout", () => {
  let fetch;

  beforeEach(() => {
    fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("avisa al backend para que borre las cookies", async () => {
    fetch.mockResolvedValueOnce(new Response(null, { status: 205 }));

    await doLogout(false);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(urlDeLlamada(0)).toContain("/auth/logout/");
    expect(fetch.mock.calls[0][1]).toMatchObject({ method: "POST", credentials: "include" });
  });

  it("redirige igual si el backend no responde", async () => {
    fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    await expect(doLogout(false)).resolves.toBeUndefined();
  });
});
