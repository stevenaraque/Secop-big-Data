import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import "./App.css";

// Lazy por ruta: recharts/leaflet/graph no entran al chunk inicial.
// Sin espera artificial: PantallaCarga (Suspense) ya cubre el hueco sin sumar 800ms.
const DashboardModern = lazy(() => import("./pages/DashboardModern.jsx"));
const Login = lazy(() => import("./pages/Login.jsx"));
const Registro = lazy(() => import("./pages/Registro.jsx"));
const SolicitarRecuperacion = lazy(
  () => import("./pages/SolicitarRecuperacion.jsx"),
);
const Restablecer = lazy(() => import("./pages/Restablecer.jsx"));
const PrivateDashboard = lazy(() => import("./pages/PrivateDashboard.jsx"));
import PantallaCarga from "./components/PantallaCarga.jsx";
import PageBackground from "./components/PageBackground.jsx";

// Scroll arriba al cambiar de ruta (SPA: el navegador ya no lo hace solo).
function ScrollArriba() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

// Fondo único: misma instancia siempre (sin remount = sin flash WebGL).
// Intensidad por ruta sin desmontar: /app usa la sutil de PrivateDashboard.
function FondoPersistente() {
  const { pathname } = useLocation();
  const suave = pathname.startsWith("/app");
  return <PageBackground opacityDark={suave ? 0.7 : 0.85} opacityLight={suave ? 0.65 : 0.8} />;
}

// RNF-11: skip link para teclado — Qué: Tab salta a contenido. Por qué: WCAG 2.4.1
function SkipLink() {
  return (
    <a href="#contenido" className="skip-link">
      Saltar al contenido
    </a>
  );
}

function PublicDashboardRoute() {
  // Público real: observatorio sin login. Si hay sesión por cookie, authFetch la usa sola.
  return (
    <>
      <SkipLink />
      <DashboardModern />
    </>
  );
}

function PrivateRoute() {
  // Sesión por cookie HttpOnly: JS no puede leer el token, así que se pregunta a
  // /auth/me/ (verificarSesion renueva el refresh si el access expiró).
  // Si la red falla, la sesión NO se destruye: se muestra "Reintentar".
  const [estado, setEstado] = useState("revisar");
  const [usuario, setUsuario] = useState(null);
  useEffect(() => {
    if (estado !== "revisar") return;
    let vivo = true;
    (async () => {
      const { verificarSesion } = await import("./lib/api.js");
      const res = await verificarSesion();
      if (!vivo) return;
      if (res.autenticado) {
        setUsuario(res.usuario);
        setEstado("ok");
      } else {
        setEstado(res.definitivo ? "no" : "error");
      }
    })();
    return () => { vivo = false; };
  }, [estado]);
  if (estado === "no") return <Navigate to="/login" replace />;
  if (estado === "revisar") return <PantallaCarga />;
  if (estado === "error") {
    return (
      <div className="min-h-[60dvh] grid place-items-center px-4">
        <div className="max-w-sm text-center">
          <p className="text-sm font-medium">No se pudo verificar tu sesión</p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Fallo de red o el servidor no responde. Tu sesión sigue guardada.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setEstado("revisar")}
              className="h-9 px-4 rounded-full bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={async () => {
                const { doLogout } = await import("./lib/api.js");
                await doLogout(false);
                setEstado("no");
              }}
              className="h-9 px-4 rounded-full border border-zinc-300 dark:border-zinc-600 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <>
      <SkipLink />
      <PrivateDashboard usuario={usuario} />
    </>
  );
}

function App() {
  // P0-2: prefetch crítico tras idle — Login/Registro precargan PrivateDashboard/DashboardModern para /app instantáneo, no bloquea FCP
  useEffect(() => {
    const prefetch = () => {
      import("./pages/PrivateDashboard.jsx");
      import("./pages/DashboardModern.jsx");
      import("./pages/Registro.jsx");
    };
    if ("requestIdleCallback" in window)
      requestIdleCallback(prefetch, { timeout: 2500 });
    else setTimeout(prefetch, 1800);
  }, []);

  return (
    <BrowserRouter>
      {/* Layout persistente: isolate propio para que el fondo -z-10 quede visible;
          las páginas usan fondo transparente y el metal pinta la base */}
      <div className="relative isolate min-h-[100dvh]">
        <ScrollArriba />
        <FondoPersistente />
        <Toaster richColors closeButton position="bottom-left" toastOptions={{ style: { fontFamily: "Geist, system-ui, sans-serif" } }} />
        <Suspense fallback={<PantallaCarga />}>
          <div className="relative">
          <Routes>
          <Route
            path="/login"
            element={
              <>
                <SkipLink />
                <Login />
              </>
            }
          />
          <Route
            path="/registro"
            element={
              <>
                <SkipLink />
                <Registro />
              </>
            }
          />
          <Route
            path="/recuperar"
            element={
              <>
                <SkipLink />
                <SolicitarRecuperacion />
              </>
            }
          />
          <Route
            path="/restablecer"
            element={
              <>
                <SkipLink />
                <Restablecer />
              </>
            }
          />
          <Route
            path="/restablecer/:token"
            element={
              <>
                <SkipLink />
                <Restablecer />
              </>
            }
          />
          <Route path="/app" element={<PrivateRoute />} />
          {/* Aliases históricos: conservan bookmarks, no duplican componente */}
          <Route path="/privado" element={<Navigate to="/app" replace />} />
          <Route
            path="/mis-oportunidades"
            element={<Navigate to="/app" replace />}
          />
          <Route path="/" element={<PublicDashboardRoute />} />
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </div>
        </Suspense>
      </div>
    </BrowserRouter>
  );
}
export default App;
