import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { authFetch } from "../lib/api.js";
import ModalidadDonut from "./ModalidadDonut.jsx";
import ActividadHeatmap from "./ActividadHeatmap.jsx";

// Lote 2 del dashboard: donut de modalidad + heatmap de actividad.
// Vive en su propio componente para que DashboardModern lo monte con
// LazySection/Suspense: las 2 queries solo salen al acercarse a la sección.
async function fetchModalidad(depto) {
  return authFetch("/optimized/por-modalidad/", { params: depto ? { depto } : undefined });
}

async function fetchActividad(depto) {
  return authFetch("/optimized/actividad-diaria/", { params: { dias: 365, ...(depto ? { depto } : {}) } });
}

function Esqueleto({ alto = 240 }) {
  return <div className="animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" style={{ height: alto }} aria-label="Cargando gráfica" />;
}

function ErrorGrafica({ mensaje }) {
  return (
    <div role="alert" className="h-[240px] grid place-items-center rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 text-center text-xs text-red-700 dark:text-red-300">
      {mensaje}
    </div>
  );
}

export default function GraficasResumen({ depto }) {
  const {
    data: modalidadData,
    isLoading: cargandoModalidad,
    isError: errorModalidad,
  } = useQuery({
    queryKey: ["modalidad", depto],
    queryFn: () => fetchModalidad(depto),
    staleTime: 60 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
  const {
    data: actividadData,
    isLoading: cargandoActividad,
    isError: errorActividad,
  } = useQuery({
    queryKey: ["actividad", depto],
    queryFn: () => fetchActividad(depto),
    staleTime: 60 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 min-w-0">
      <div className="rounded-[24px] glass-card p-4 sm:p-6 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">Modalidad de contratación</h3>
          <span className="text-[11px] px-2 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 font-mono">GROUP BY</span>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">Distribución de {depto || "todo el país"} · cache 1h</p>
        {errorModalidad ? (
          <ErrorGrafica mensaje="No se pudo cargar la modalidad. Reintenta recargando." />
        ) : cargandoModalidad && !modalidadData ? (
          <Esqueleto />
        ) : (
          <ModalidadDonut datos={modalidadData?.modalidades ?? []} />
        )}
      </div>

      <div className="rounded-[24px] glass-card p-4 sm:p-6 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">Actividad diaria</h3>
          <span className="text-[11px] px-2 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 font-mono">365 días</span>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">Contratos firmados por día · cache 1h</p>
        {errorActividad ? (
          <ErrorGrafica mensaje="No se pudo cargar la actividad. Reintenta recargando." />
        ) : cargandoActividad && !actividadData ? (
          <Esqueleto alto={170} />
        ) : (
          <ActividadHeatmap datos={actividadData?.actividad ?? []} dias={actividadData?.dias ?? 365} />
        )}
      </div>
    </div>
  );
}
