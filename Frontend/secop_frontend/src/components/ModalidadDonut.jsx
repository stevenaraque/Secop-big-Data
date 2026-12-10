import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { dineroCorto } from "../lib/formato.js";

// Tooltip propio: el default de recharts es un cuadro blanco gigante que tapa la
// leyenda (el valor exacto en COP se desbordaba). Corto, oscuro y con el dato clave.
function TooltipDonut({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload ?? {};
  return (
    <div className="max-w-[200px] rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/95">
      <p className="truncate font-medium text-zinc-900 dark:text-white">{d.modalidad}</p>
      <p className="tabular-nums text-zinc-600 dark:text-zinc-300">{(Number(d.total) || 0).toLocaleString("es-CO")} contratos</p>
      <p className="tabular-nums text-zinc-500 dark:text-zinc-400">{dineroCorto(d.suma_valor)}</p>
    </div>
  );
}

// Donut de modalidad de contratación. Aislado para cargarse con React.lazy:
// recharts (~400KB) solo baja cuando la sección entra en pantalla.
const COLORES = ["#059669", "#10b981", "#34d399", "#6ee7b7", "#a7f3d0", "#0ea5e9", "#38bdf8", "#94a3b8", "#cbd5e1"];

/**
 * @param {Object} props
 * @param {import("../lib/tipos.js").ModalidadContrato[]} [props.datos]
 */
export default function ModalidadDonut({ datos = [] }) {
  if (!datos.length) {
    return (
      <div className="h-[240px] grid place-items-center text-xs text-zinc-500 dark:text-zinc-400">
        Sin datos de modalidad para este territorio.
      </div>
    );
  }
  const total = datos.reduce((a, d) => a + (Number(d.total) || 0), 0);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4 min-w-0">
      <div className="relative h-[220px] w-full sm:w-[220px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={datos}
              dataKey="total"
              nameKey="modalidad"
              innerRadius="62%"
              outerRadius="88%"
              paddingAngle={2}
              stroke="none"
              animationDuration={700}
            >
              {datos.map((d, i) => (
                <Cell key={d.modalidad ?? i} fill={COLORES[i % COLORES.length]} />
              ))}
            </Pie>
            <Tooltip content={<TooltipDonut />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          <div className="text-center">
            <p className="text-lg font-bold tabular-nums text-zinc-900 dark:text-white">
              {total.toLocaleString("es-CO")}
            </p>
            <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">contratos</p>
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-1.5" aria-label="Participación por modalidad">
        {datos.map((d, i) => {
          const pct = total ? ((Number(d.total) || 0) / total) * 100 : 0;
          return (
            <li key={d.modalidad ?? i} className="flex items-center gap-2 text-xs min-w-0">
              <span className="size-2.5 rounded-full shrink-0" style={{ background: COLORES[i % COLORES.length] }} aria-hidden="true" />
              <span className="truncate flex-1 text-zinc-600 dark:text-zinc-300" title={d.modalidad}>{d.modalidad}</span>
              <span className="tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">{pct.toFixed(1)}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
