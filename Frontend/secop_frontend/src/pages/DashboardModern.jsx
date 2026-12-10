import { useState, useEffect, useMemo, useRef, memo, lazy, Suspense } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useInfiniteQuery, keepPreviousData } from "@tanstack/react-query";
import { animate } from "animejs";
import { motion } from "motion/react";
import { toast } from "sonner";
import Banderas from "./Banderas.jsx";
import PredominioDirecta from "./PredominioDirecta.jsx";
import Umbrales from "./Umbrales.jsx";
import ActualizacionMasiva from "./ActualizacionMasiva.jsx";
import Entidades from "./Entidades.jsx";
// P2: leaflet (149KB) + force-graph (194KB) fuera del paint inicial. Qué: lazy + Suspense.
const MapaDirecta = lazy(() => import("./MapaDirecta.jsx"));
const Grafo = lazy(() => import("./Grafo.jsx"));
// Lote 2: donut + heatmap traen su propio chunk (y recharts) al hacer scroll.
const GraficasResumen = lazy(() => import("../components/GraficasResumen.jsx"));
import ProfilerDual from "./ProfilerDual.jsx";
import DataTableSECOP from "./DataTableSECOP.jsx";
import StatusMark from "../components/StatusMark.jsx";
import Enlace from "../components/Enlace.jsx";
import DashboardSidebar, { DASHBOARD_NAV_GROUPS } from "../components/DashboardSidebar.jsx";
import CommandPalette from "../components/CommandPalette.jsx";
import ThemeToggle from "../components/ThemeToggleAnimado.jsx";
import LazySection from "../components/LazySection.jsx";
import ErrorBoundary from "../components/ErrorBoundary.jsx";
import LineaViva from "../components/LineaViva.jsx";
import TopContratistas from "../components/TopContratistas.jsx";
import { dineroCorto, dineroExacto } from "../lib/formato.js";
import { ArrowRight, DownloadSimple as Download, X, Database, CurrencyCircleDollar, TrendUp, MapPin, ChartBar, BellRinging, Lightning, MagnifyingGlass } from "@phosphor-icons/react";
import "../components/glass-card.css";

import { authFetch, doLogout } from "../lib/api.js";

// Secciones navegables: la URL (?seccion=) es la fuente de verdad para que la
// vista se pueda compartir, recargar y recorrer con atrás/adelante.
// "exportar" es un alias de "contratos": no tiene sección propia.
const SECCIONES = ["resumen", "profiler", "mapa", "top", "contratos", "banderas", "predominio", "entidades", "grafo", "umbrales", "actualizacion", "exportar"];
const seccionValida = (s) => (SECCIONES.includes(s) ? s : null);
const anclaDe = (s) => (s === "exportar" ? "contratos" : s);
// Iniciales para el avatar del sidebar (ej. "steven.araque" → "SA").
const iniciales = (nombre) => String(nombre || "?").trim().split(/[\s._-]+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?";

/** @returns {Promise<import("../lib/tipos.js").ResumenContratos>} */
async function fetchResumen(d) {
  return authFetch("/optimized/resumen/", { params: d ? { depto: d } : undefined });
}
/** @returns {Promise<import("../lib/tipos.js").TopContratistas>} */
async function fetchTop(d) {
  return authFetch("/optimized/top-contratistas/", { params: { limit: 5, ...(d ? { depto: d } : {}) } });
}
/** @returns {Promise<import("../lib/tipos.js").MapaDirecta>} */
async function fetchMapa() {
  return authFetch("/optimized/mapa-directa/");
}
/** @returns {Promise<import("../lib/tipos.js").Paginado<import("../lib/tipos.js").Contrato>>} */
async function fetchContratos({ depto, contratista, page = 1 }) {
  // conteo=0: filas primero; el total sale del ranking (ya lo conoce) para no pausar la tabla.
  return authFetch("/contratos/", { params: { page, page_size: 20, ...(depto ? { depto } : {}), ...(contratista ? { contratista, conteo: 0 } : {}) } });
}

// CTA radar estándar: la misma píldora en header, hero y sección CTA.
// Qué: un solo estilo h-10 + motion. Por qué: 3 versiones distintas confundían.
// sobreOscuro: píldora clara para las tarjetas oscuras (CTA radar, gráfica viva).
// SPA: navega sin recarga (antes motion.a + href = flash blanco + refetch).
function EnlaceRadar({ href, children, icono, sobreOscuro }) {
  const nav = useNavigate();
  const colores = sobreOscuro
    ? "bg-white text-black hover:bg-zinc-200"
    : "bg-zinc-900 dark:bg-white text-white dark:text-black hover:bg-zinc-700 dark:hover:bg-zinc-200";
  return (
    <motion.a
      href={href}
      onClick={(e) => { e.preventDefault(); nav(href); }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      className={`h-10 inline-flex items-center gap-1.5 rounded-full px-5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${colores}`}
    >
      {children} {icono ?? <ArrowRight size={16} aria-hidden="true" />}
    </motion.a>
  );
}

// Sparkline mínima en SVG (sin librería): tendencia de la serie mensual.
function Sparkline({ valores, className = "" }) {
  if (!valores || valores.length < 2) return null;
  const w = 96;
  const h = 32;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const rango = max - min || 1;
  const puntos = valores
    .map((v, i) => `${(i / (valores.length - 1)) * w},${h - 2 - ((v - min) / rango) * (h - 4)}`)
    .join(" ");
  const sube = valores[valores.length - 1] >= valores[0];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={puntos} fill="none" stroke={sube ? "#10b981" : "#f43f5e"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const KPICard = memo(function KPICard({ label, value, sub, delay = 0, icon: Icon, loading, title, spark, delta }) {  return (
    <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ type: "spring", stiffness: 110, damping: 20, delay: delay * 0.001 }} whileHover={{ y: -2 }} className="group relative rounded-[24px] glass-card p-6 overflow-hidden transition-shadow duration-300 hover:shadow-[0_16px_48px_rgba(16,185,129,0.14)]" style={{ contain: "layout paint" }}>
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.04] via-transparent to-sky-500/[0.04] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      <div className="absolute -top-12 -right-12 w-24 h-24 bg-gradient-to-br from-emerald-500/10 to-sky-500/10 rounded-full blur-2xl" />
      <div className="flex items-center justify-between relative">
        <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400 font-medium">{label}</p>
        {Icon && (
          <span className="size-8 grid place-items-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <Icon size={17} aria-hidden="true" />
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-2 h-10 w-2/3 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" aria-label="Cargando indicador" />
      ) : (
        <motion.p key={String(value)} title={title} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: "easeOut" }} className="text-3xl sm:text-4xl tracking-tighter font-bold mt-2 tabular-nums relative text-zinc-900 dark:text-white break-words leading-[1.05] min-w-0" style={{ fontVariantNumeric: "tabular-nums", letterSpacing: "-0.03em", overflowWrap: "anywhere" }}>{value}</motion.p>
      )}
      <div className="mt-2 flex items-end justify-between gap-3 relative">
        <p className="text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
          <StatusMark status="done" size={14} /> {sub}
          {delta && (
            <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${delta.sube ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-rose-500/10 text-rose-700 dark:text-rose-300"}`} title="Variación del último mes de la serie mensual">
              {delta.sube ? "↑" : "↓"} {Math.abs(delta.pct).toFixed(1)}% <span className="font-normal opacity-70">vs mes ant.</span>
            </span>
          )}
        </p>
        {spark?.length > 1 && <Sparkline valores={spark} className="h-7 w-20 shrink-0 opacity-80" />}
      </div>
    </motion.div>
  );
});

/** @returns {Promise<import("../lib/tipos.js").SerieMensualResp>} */
async function fetchSerie(depto) {
  return authFetch("/optimized/serie-mensual/", { params: depto ? { depto } : undefined });
}

export default function DashboardModern() {
  const nav = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [depto, setDepto] = useState(() => searchParams.get("depto") ?? "Boyacá");
  const [exportando, setExportando] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [paletaAbierta, setPaletaAbierta] = useState(false);
  const [contratistaFiltro, setContratistaFiltro] = useState(null);
  // Total que trae el ranking al hacer clic: el COUNT real con buckets gigantes tarda
  // minutos, así que se muestra "≈" con este valor y la tabla nunca se pausa.
  const [contratistaTotal, setContratistaTotal] = useState(null);
  const [activeSection, setActiveSection] = useState(() => seccionValida(searchParams.get("seccion")) ?? "resumen");
  // Secciones que ya entraron en pantalla: habilita sus queries (la tabla de
  // contratos no se pide al abrir si nunca se ha hecho scroll hasta ella).
  const [seccionesVistas, setSeccionesVistas] = useState(() => new Set());
  const activeRef = useRef(activeSection);
  const heroRef = useRef(null);

  // La sesión vive en cookies HttpOnly: JS no puede leerla sin preguntar.
  // Una consulta ligera (sin intentar refresh) decide el header, el sidebar y el gate del ETL.
  const [sesion, setSesion] = useState(null);
  useEffect(() => {
    let vivo = true;
    authFetch("/auth/sesion/", { retry401: false })
      .then((d) => vivo && setSesion(d?.autenticado ? d : null))
      .catch(() => {});
    return () => { vivo = false; };
  }, []);
  const autenticado = !!sesion;

  // Cambiar territorio también queda en la URL: una vista compartida conserva depto + sección.
  const cambiarDepto = (d) => {
    setDepto(d);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      if (d) p.set("depto", d);
      else p.delete("depto");
      return p;
    }, { replace: true });
  };

  // URL → scroll: cubre deep links y atrás/adelante del navegador.
  useEffect(() => {
    const s = seccionValida(new URLSearchParams(window.location.search).get("seccion"));
    if (!s || s === activeRef.current) return;
    document.getElementById(anclaDe(s))?.scrollIntoView({ behavior: "smooth", block: "start" });
    activeRef.current = s;
    setActiveSection(s);
  }, [searchParams]);

  // Al montar: si la URL trae una sección baja hasta ella (resumen ya está arriba).
  useEffect(() => {
    const s = seccionValida(new URLSearchParams(window.location.search).get("seccion"));
    if (s && s !== "resumen") requestAnimationFrame(() => document.getElementById(anclaDe(s))?.scrollIntoView({ block: "start" }));
  }, []);

  const reduce = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (!heroRef.current || reduce) return;
    const anim = animate(heroRef.current.children, { opacity: [0, 1], translateY: [20, 0], delay: (_, i) => i * 80, duration: 700, easing: "easeOutExpo" });
    return () => anim?.pause?.();
  }, [reduce]);

  // Cmd/Ctrl+K abre la paleta de comandos desde cualquier punto del dashboard.
  useEffect(() => {
    const alTeclear = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletaAbierta((v) => !v);
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);

  async function handleLogout() {
    await doLogout();
    setSesion(null);
  }

  // Compartido por el botón de la tabla y la paleta: mismo aviso, mismos errores.
  async function exportarCSV() {
    if (exportando) return;
    setExportando(true);
    const aviso = toast.loading(`Exportando CSV ${depto || "nacional"}…`);
    try {
      const r = await authFetch("/exportar/", { params: depto ? { depto } : undefined, timeoutMs: 120000 });
      const b = await r.blob();
      const u = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = u;
      a.download = `contratos${depto ? "-" + depto : ""}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(u);
      toast.success("CSV descargado", { id: aviso });
    } catch (e) {
      const msg = e?.status === 429
        ? "Límite de descargas: espera 1 minuto y reintenta."
        : e?.status === 401
          ? "Sesión vencida. Vuelve a entrar o descarga sin login."
          : e?.message || "No se pudo exportar. Reintenta.";
      toast.error(msg, { id: aviso });
    } finally {
      setExportando(false);
    }
  }

  // Público: cookies HttpOnly identifican al usuario si hay sesión; authFetch
  // adjunta la cookie y refresca sola en 401. Ya no hay token legible en JS.
  const { data: resumen, isLoading: cargandoResumen } = useQuery({ queryKey: ["resumen", depto], queryFn: () => fetchResumen(depto), staleTime: 5 * 60 * 1000, placeholderData: keepPreviousData });
  const { data: topData } = useQuery({ queryKey: ["top", depto], queryFn: () => fetchTop(depto), staleTime: 5 * 60 * 1000, placeholderData: keepPreviousData });
  const { data: mapaData } = useQuery({ queryKey: ["mapa"], queryFn: () => fetchMapa(), staleTime: 5 * 60 * 1000 });
  const territorios = [...(mapaData?.mapa || [])].sort((a, b) => String(a.departamento).localeCompare(String(b.departamento), "es"));
  // P1: conteo nacional real desde el mapa (siempre nacional). Sin hardcodear "6M".
  const totalNacional = (mapaData?.mapa || []).reduce((a, t) => a + (Number(t.total) || 0), 0);
  const totalCorto = totalNacional ? `${(totalNacional / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })}M` : null;
  // Error 5: una sola fuente de verdad. Hero y KPIs hablan de lo mismo:
  // depto seleccionado si hay filtro, nacional si no. Topbar/footer siguen en nacional.
  const totalHero = depto ? (resumen?.total ?? null) : totalNacional;
  const totalHeroTexto = totalHero
    ? totalHero >= 1e6
      ? `${(totalHero / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} millones de`
      : totalHero.toLocaleString("es-CO")
    : null;
  // Consulta viva: la página 1 aparece ya y las siguientes se buscan mientras la miras
  // (el virtualizador pide más al acercarse al final). Cada página trae 20 filas.
  const { data: contratosPag, isLoading: cargandoTabla, isFetching, isFetchingNextPage, isError: errorTabla, refetch: reintentarTabla, fetchNextPage, hasNextPage } = useInfiniteQuery({
    queryKey: ["contratos", depto, contratistaFiltro],
    queryFn: ({ pageParam }) => fetchContratos({ depto, contratista: contratistaFiltro, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => ((lastPage?.results?.length ?? 0) >= 20 ? pages.length + 1 : undefined),
    staleTime: 5 * 60 * 1000,
    enabled: seccionesVistas.has("contratos") || !!contratistaFiltro,
  });
  const rows = useMemo(() => (contratosPag?.pages ?? []).flatMap((p) => p.results ?? []), [contratosPag]);
  const totalContratos = contratosPag?.pages?.[0]?.count ?? (contratistaFiltro ? contratistaTotal : null);

  // Serie mensual para el scrub: una sola serie manda (valor, cambio, %).
  const { data: serieData } = useQuery({ queryKey: ["serie", depto], queryFn: () => fetchSerie(depto), staleTime: 5 * 60 * 1000, placeholderData: keepPreviousData });
  // Defensa front: el backend ya recorta el mes incompleto; esto cubre datos
  // viejos en caché de react-query o respuestas de un backend anterior.
  const serieMensual = useMemo(() => {
    const hoy = new Date();
    const serie = (serieData?.serie ?? [])
      .map((s) => ({ label: String(s.mes ?? "").slice(0, 7), valor: Number(s.suma ?? 0) }))
      .filter((s) => s.label && new Date(`${s.label}-01`) <= hoy);
    // Sanity: solo el último mes. Si es reciente y trae <25% de la mediana
    // de los anteriores, está incompleto (el SECOP publica con lag).
    if (serie.length > 3) {
      const ultimo = serie.at(-1);
      const [anio, mes] = ultimo.label.split("-").map(Number);
      const mesesDeAntiguedad = (hoy.getFullYear() - anio) * 12 + (hoy.getMonth() + 1 - mes);
      const previos = serie.slice(0, -1).map((s) => s.valor).sort((a, b) => a - b);
      const mediana = previos[Math.floor(previos.length / 2)];
      if (mesesDeAntiguedad <= 3 && mediana > 0 && ultimo.valor < mediana * 0.25) serie.pop();
    }
    return serie;
  }, [serieData]);
  // Tendencia real del último tramo de la serie (el backend no expone deltas precalculados).
  const valoresSerie = serieMensual.map((s) => s.valor);
  const ultimoValor = valoresSerie.at(-1);
  const penultimoValor = valoresSerie.at(-2);
  const deltaSerie = ultimoValor != null && penultimoValor > 0
    ? { pct: ((ultimoValor - penultimoValor) / penultimoValor) * 100, sube: ultimoValor >= penultimoValor }
    : null;

  // Scrollspy: marca la sección activa según el scroll
  useEffect(() => {
    const ids = ["resumen", "profiler", "mapa", "top", "contratos", "banderas", "predominio", "entidades", "grafo", "umbrales", "actualizacion"];
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const id = e.target.id;
          setSeccionesVistas((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
          activeRef.current = id;
          setActiveSection(id);
          // replace: el scrollspy no debe llenar el historial del navegador.
          setSearchParams((prev) => {
            if (prev.get("seccion") === id) return prev;
            const p = new URLSearchParams(prev);
            p.set("seccion", id);
            return p;
          }, { replace: true });
        });
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: 0 }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [setSearchParams]);

  const handleSidebarNavigate = (item) => {
    document.getElementById(anclaDe(item.key))?.scrollIntoView({ behavior: "smooth", block: "start" });
    activeRef.current = item.key;
    setActiveSection(item.key);
    // push: cada clic del menú es una entrada de historial → "atrás" vuelve a la anterior.
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set("seccion", item.key);
      return p;
    });
    setMobileSidebarOpen(false);
  };

  // Ítems de la paleta: las mismas secciones del sidebar, territorios y acciones.
  const itemsPaleta = [
    ...DASHBOARD_NAV_GROUPS.flatMap((g) =>
      g.items.map((it) => ({
        id: `seccion-${it.key}`,
        label: it.label,
        grupo: g.title,
        detalle: "Sección",
        onSelect: () => handleSidebarNavigate(it),
      }))
    ),
    { id: "depto-todos", label: "Todos · Nacional", grupo: "Departamento", onSelect: () => cambiarDepto("") },
    ...territorios.map((t) => ({
      id: `depto-${t.departamento}`,
      label: t.departamento,
      grupo: "Departamento",
      detalle: `${Number(t.total).toLocaleString("es-CO")} contratos`,
      onSelect: () => cambiarDepto(t.departamento),
    })),
    { id: "accion-exportar", label: "Exportar CSV del territorio", grupo: "Acciones", onSelect: exportarCSV },
    { id: "accion-oportunidades", label: "Mis oportunidades", grupo: "Acciones", onSelect: () => nav("/app") },
  ];

  return (
    <div className="relative isolate min-h-[100dvh] text-zinc-900 dark:text-white antialiased selection:bg-emerald-500/30 transition-colors duration-300" style={{ fontFamily: "Geist, system-ui, sans-serif" }}>
      <div className="flex min-h-[100dvh]">
        <DashboardSidebar
          active={activeSection}
          onNavigate={handleSidebarNavigate}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={() => setSidebarCollapsed((v) => !v)}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          footer={sesion ? { avatar: iniciales(sesion.nombre_usuario), name: sesion.nombre_usuario, role: "Mi cuenta" } : null}
        />
        <div className="flex-1 min-w-0 flex flex-col">
      {/* Fondo + Toaster viven en App (layout persistente) */}

      {/* Topbar */}
      <header className="sticky top-0 z-20 glass-card border-x-0 border-t-0">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 min-h-[64px] py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="lg:hidden w-9 h-9 shrink-0 rounded-lg border border-zinc-200 dark:border-zinc-700 grid place-items-center text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            aria-label="Abrir menú"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
          </button>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 shrink-0 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 grid place-items-center text-[11px] font-mono">SI</div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight truncate">SECOP Insight</p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 font-mono truncate">{totalCorto ? `${totalCorto} • Freemium 2 en 1` : "SECOP • Observatorio"}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {autenticado ? (
              <Enlace to="/app" className="text-xs px-3 py-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1">Mis oportunidades</Enlace>
            ) : (
              <Enlace to="/login" className="text-xs px-3 py-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1">Iniciar sesión</Enlace>
            )}
            <button
              type="button"
              onClick={() => setPaletaAbierta(true)}
              aria-label="Abrir búsqueda rápida (Ctrl K)"
              className="hidden sm:inline-flex items-center gap-2 h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-xs text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/30"
            >
              <MagnifyingGlass size={14} aria-hidden="true" /> Buscar
              <kbd className="rounded border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 text-[10px] font-mono">Ctrl K</kbd>
            </button>
            <label htmlFor="filtro-territorio" className="sr-only">Filtrar por territorio</label>
            <select id="filtro-territorio" value={depto} onChange={(e) => cambiarDepto(e.target.value)} className="h-9 max-w-[170px] sm:max-w-[240px] truncate rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/30">
              <option value="">Todos · Nacional</option>
              {territorios.map((t) => <option key={t.departamento} value={t.departamento}>{t.departamento} · {Number(t.total).toLocaleString("es-CO")} contratos</option>)}
            </select>
            {autenticado ? (
              <button aria-label="Cerrar sesión" onClick={handleLogout} className="h-9 w-9 shrink-0 rounded-full border border-zinc-200 dark:border-zinc-700 grid place-items-center text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"><X size={16} aria-hidden="true" /></button>
            ) : null}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main id="contenido" className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8 w-full min-w-0" role="main" tabIndex={-1}>
        <section id="resumen" ref={heroRef} className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 min-w-0 scroll-mt-24">
          <div className="xl:col-span-7 rounded-[24px] sm:rounded-[32px] glass-card text-zinc-900 dark:text-zinc-100 p-6 sm:p-8 md:p-10 overflow-hidden relative min-w-0">
            <div aria-hidden="true" className="absolute -top-20 -right-20 w-64 h-64 bg-gradient-to-br from-emerald-500/20 to-sky-500/20 rounded-full blur-3xl pointer-events-none" />
            <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400 font-medium flex items-center gap-2">
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              Observatorio público • {depto ? `Filtrando: ${depto}` : "Vista nacional"}
            </p>
            <h1 className="text-[2rem] leading-[1.05] sm:text-4xl md:text-5xl font-bold tracking-tighter sm:leading-[0.95] mt-3 text-balance break-words" style={{ letterSpacing: "-0.04em" }}>
              {totalHeroTexto ?? "Millones de"}{" "}
              <span className="bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent">contratos</span>{" "}
              sin congelar tu navegador.
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-4 max-w-[50ch] leading-relaxed">Agregamos en PostgreSQL y enviamos 50KB, no 100MB. Virtualizamos a 100 FPS con solo 50 nodos en el DOM.</p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <motion.a whileTap={{ scale: 0.97 }} href="#mapa" className="h-10 inline-flex items-center gap-1.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-black px-5 text-sm font-semibold hover:bg-zinc-700 dark:hover:bg-zinc-200 transition-colors">
                <MapPin size={16} aria-hidden="true" /> Explorar mapa
              </motion.a>
              <EnlaceRadar href="/app" icono={<BellRinging size={16} aria-hidden="true" />}>Crear alerta</EnlaceRadar>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="px-3 py-1.5 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-mono inline-flex items-center gap-1.5"><Lightning size={13} aria-hidden="true" /> 100 FPS</span>
              <span className="px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-xs inline-flex items-center gap-1.5"><Database size={13} aria-hidden="true" /> 50KB</span>
              <span className="px-3 py-1.5 rounded-full glass-card text-xs text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5"><ChartBar size={13} aria-hidden="true" /> {totalCorto ? `${totalCorto} filas` : "… filas"}</span>
            </div>
          </div>
          <div className="xl:col-span-5 rounded-[32px] glass-card text-zinc-900 dark:text-zinc-100 p-6 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 via-transparent to-sky-500/10" />
            <div aria-hidden="true" className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 w-[280px] h-[170px] bg-emerald-500/15 blur-[70px] rounded-full pointer-events-none" />
            <div className="flex items-center justify-between relative">
              <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500 dark:text-white/60 flex items-center gap-2">
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                Gráfica en vivo
              </p>
              <span className="text-[11px] font-mono px-2 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-600 dark:bg-white/5 dark:border-white/10 dark:text-white/70">Mensual</span>
            </div>
            <div className="mt-3 relative">
              <LineaViva data={serieMensual} titulo={`serie ${depto || "nacional"}`} />
            </div>
            <p className="text-xs text-zinc-500 dark:text-white/60 mt-2 relative flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 font-mono text-[10px]">SCRUB</span>
              <span className="truncate">arrastra sobre la línea para explorar cada mes</span>
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* P1: sin resumen no se pinta 0 — "—" distingue error de cero real. */}
          <KPICard label="Total contratos" value={resumen ? Number(resumen.total ?? 0).toLocaleString("es-CO") : "—"} sub={`Contratos · ${depto || "Nacional"}`} delay={0} icon={Database} loading={cargandoResumen && !resumen} />
          <KPICard label="Total dinero" value={resumen ? dineroCorto(resumen.suma_valor) : "—"} title={resumen ? dineroExacto(resumen.suma_valor) : undefined} sub="Valor total contratado" delay={80} icon={CurrencyCircleDollar} loading={cargandoResumen && !resumen} spark={valoresSerie.slice(-12)} delta={deltaSerie} />
          <KPICard label="Valor promedio" value={resumen ? dineroCorto(resumen.promedio_valor) : "—"} title={resumen ? dineroExacto(resumen.promedio_valor) : undefined} sub="Promedio por contrato" delay={160} icon={TrendUp} loading={cargandoResumen && !resumen} />
        </section>

        {/* Lote 2: donut de modalidad + heatmap de actividad (endpoints cacheados 1h).
            LazySection: las 2 queries salen solo al acercarse a esta sección. */}
        <section className="min-w-0">
          <LazySection minHeight={340} label="Cargando modalidad y actividad">
            <ErrorBoundary nombre="Modalidad y actividad">
              <Suspense fallback={<div className="h-[340px] animate-pulse rounded-[24px] bg-zinc-100 dark:bg-zinc-800" aria-label="Cargando gráficas" />}>
                <GraficasResumen depto={depto} />
              </Suspense>
            </ErrorBoundary>
          </LazySection>
        </section>

        {/* Profiler diferido: mide al acercarse (2 queries pesadas menos al abrir) */}
        <div id="profiler" className="scroll-mt-24">
        <LazySection minHeight={140} label="Cargando profiler">
          <ErrorBoundary nombre="Profiler"><ProfilerDual depto={depto} /></ErrorBoundary>
        </LazySection>
        </div>

        <section id="mapa" className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 min-w-0 scroll-mt-24">
          <motion.div whileInView={{ opacity: 1, y: 0 }} initial={{ opacity: 0, y: 16 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.5, ease: "easeOut" }} className="rounded-[24px] glass-card p-4 sm:p-6 min-w-0" style={{ contain: "layout paint" }}>
            <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-2"><MapPin size={15} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" /> Mapa · % directa</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Clic filtra todo en sync • 100 FPS</p>
            <div className="mt-4 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 min-w-0">
              <Suspense fallback={<p className="p-4 text-xs text-zinc-500 dark:text-zinc-400">Cargando mapa…</p>}>
                <ErrorBoundary nombre="Mapa"><MapaDirecta deptoActivo={depto} onSelectDepto={cambiarDepto} /></ErrorBoundary>
              </Suspense>
            </div>
          </motion.div>
          <motion.div id="top" whileInView={{ opacity: 1, y: 0 }} initial={{ opacity: 0, y: 16 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.5, ease: "easeOut", delay: 0.08 }} className="rounded-[24px] glass-card p-4 sm:p-6 min-w-0 scroll-mt-24">
            <TopContratistas
              data={topData}
              onSeleccionar={(nombre, total) => {
                setContratistaFiltro(nombre);
                setContratistaTotal(total ?? null);
                document.getElementById("contratos")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            />
          </motion.div>
        </section>

        <section id="contratos" className="space-y-4 min-w-0 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight">Contratos · DataTable 100 FPS</h2>
            <motion.button
              whileTap={{ scale: 0.97 }}
              disabled={exportando}
              onClick={exportarCSV}
              className="h-8 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 text-xs font-medium text-zinc-900 dark:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
            >
              <Download size={14} aria-hidden="true" /> {exportando ? "Exportando…" : "CSV"}
            </motion.button>
          </div>
          {contratistaFiltro && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-zinc-500 dark:text-zinc-400">Filtrando por:</span>
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                <span className="truncate">{contratistaFiltro}</span>
                <button type="button" onClick={() => { setContratistaFiltro(null); setContratistaTotal(null); }} aria-label="Quitar filtro de contratista" className="shrink-0 rounded-full p-0.5 hover:bg-emerald-200/60 dark:hover:bg-emerald-800/60">
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            </div>
          )}
          {!seccionesVistas.has("contratos") && !contratistaFiltro ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400 glass-card rounded-2xl p-8 text-center flex items-center justify-center gap-2"><MagnifyingGlass size={16} aria-hidden="true" /> Los contratos se cargan al llegar a esta sección…</p>
          ) : errorTabla && rows.length === 0 ? (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-2xl px-4 py-3">
              <span>No se pudo cargar</span>
              <button onClick={() => reintentarTabla()} className="h-8 rounded-full border border-red-300 dark:border-red-800 px-4 text-xs font-medium">Reintentar</button>
            </div>
          ) : cargandoTabla ? (
            <div className="glass-card rounded-2xl p-6 space-y-3" aria-label="Cargando contratos">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-8 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />)}
            </div>
          ) : rows.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400 glass-card rounded-2xl p-8 text-center flex items-center justify-center gap-2"><MagnifyingGlass size={16} aria-hidden="true" /> Sin contratos para este filtro — prueba con Todos · Nacional</p>
          ) : (
            <div className="min-w-0 overflow-hidden">
            <DataTableSECOP rows={rows} isFetching={isFetching} count={totalContratos} aprox={!!contratistaFiltro} hayMas={!!hasNextPage} onCargarMas={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }} />
            </div>
          )}
        </section>

        {/* Bajo el fold: cada sección pide su API al hacer scroll, no al abrir.
            Antes eran ~12 queries a la vez contra runserver (1 hilo). */}
        <section className="grid grid-cols-1 gap-4 sm:gap-6 min-w-0">
          <div id="banderas" className="scroll-mt-24">
          <LazySection minHeight={480} label="Cargando banderas">
            <ErrorBoundary nombre="Banderas"><Banderas depto={depto} /></ErrorBoundary>
          </LazySection>
          </div>
          <div id="predominio" className="scroll-mt-24">
          <LazySection minHeight={480} label="Cargando predominio">
            <ErrorBoundary nombre="Predominio"><PredominioDirecta depto={depto} /></ErrorBoundary>
          </LazySection>
          </div>
          <div id="umbrales" className="scroll-mt-24">
          <LazySection minHeight={160} label="Cargando umbrales">
            <ErrorBoundary nombre="Umbrales"><Umbrales /></ErrorBoundary>
          </LazySection>
          </div>
          <div id="actualizacion" className="scroll-mt-24">
          <LazySection minHeight={220} label="Cargando actualización">
            <ErrorBoundary nombre="Actualización"><ActualizacionMasiva autenticado={autenticado} /></ErrorBoundary>
          </LazySection>
          </div>
          <div id="entidades" className="scroll-mt-24">
          <LazySection minHeight={200} label="Cargando entidades">
            <ErrorBoundary nombre="Entidades"><Entidades /></ErrorBoundary>
          </LazySection>
          </div>
          <div id="grafo" className="scroll-mt-24">
          <LazySection minHeight={520} label="Cargando grafo">
              <Suspense fallback={<p className="text-xs text-zinc-500 dark:text-zinc-400">Cargando grafo…</p>}>
                <ErrorBoundary nombre="Grafo"><Grafo depto={depto} /></ErrorBoundary>
              </Suspense>
          </LazySection>
          </div>
        </section>

        <p className="text-[11px] text-zinc-500 dark:text-white/60 border-t border-zinc-200 dark:border-white/10 pt-4">Sincronizado: Query cache 5min + 50 nodos + animejs transform/opacity → 100 FPS • Freemium 2 en 1 • 95 cols • {totalCorto ? `${totalCorto} sin estallar` : "agregados, no filas"}</p>
      </main>
        </div>
      </div>
      {paletaAbierta && (
        <CommandPalette abierto onCerrar={() => setPaletaAbierta(false)} items={itemsPaleta} />
      )}
    </div>
  );
}
