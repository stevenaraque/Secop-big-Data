import { useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { dineroCorto } from "../lib/formato.js";

// Donut de modalidad de contratación. Aislado para cargarse con React.lazy:
// recharts (~400KB) solo baja cuando la sección entra en pantalla.
const COLORES = ["#059669", "#10b981", "#34d399", "#6ee7b7", "#a7f3d0", "#0ea5e9", "#38bdf8", "#94a3b8", "#cbd5e1"];

/**
 * @param {Object} props
 * @param {import("../lib/tipos.js").ModalidadContrato[]} [props.datos]
 */
export default function ModalidadDonut({ datos = [] }) {
  // Hover en sector o leyenda: el detalle va al CENTRO del donut.
  // Qué: sin tooltip flotante. Por qué: el cuadro blanco tapaba la leyenda y el total.
  const [activo, setActivo] = useState(null);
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
              onMouseEnter={(_, i) => setActivo(i)}
              onMouseLeave={() => setActivo(null)}
            >
              {datos.map((d, i) => (
                <Cell key={d.modalidad ?? i} fill={COLORES[i % COLORES.length]} fillOpacity={activo == null || activo === i ? 1 : 0.35} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          <div className="max-w-[120px] text-center">
            {activo != null && datos[activo] ? (
              <>
                <p className="text-base font-bold tabular-nums text-zinc-900 dark:text-white">{(Number(datos[activo].total) || 0).toLocaleString("es-CO")}</p>
                <p className="text-[11px] font-medium tabular-nums text-emerald-700 dark:text-emerald-300">{dineroCorto(datos[activo].suma_valor)}</p>
                <p className="mt-0.5 truncate text-[9px] uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400" title={datos[activo].modalidad}>{datos[activo].modalidad}</p>
              </>
            ) : (
              <>
                <p className="text-lg font-bold tabular-nums text-zinc-900 dark:text-white">{total.toLocaleString("es-CO")}</p>
                <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">contratos</p>
              </>
            )}
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-1" aria-label="Participación por modalidad">
        {datos.map((d, i) => {
          const pct = total ? ((Number(d.total) || 0) / total) * 100 : 0;
          return (
            <li
              key={d.modalidad ?? i}
              onMouseEnter={() => setActivo(i)}
              onMouseLeave={() => setActivo(null)}
              title={`${d.modalidad}: ${(Number(d.total) || 0).toLocaleString("es-CO")} contratos · ${dineroCorto(d.suma_valor)}`}
              className={`flex items-center gap-2 rounded-md px-1.5 -mx-1.5 py-0.5 text-xs min-w-0 transition-colors ${activo === i ? "bg-emerald-50 dark:bg-emerald-950/40" : ""}`}
            >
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
