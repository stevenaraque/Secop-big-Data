import { motion } from "motion/react";
import { ChartBar } from "@phosphor-icons/react";
import { dineroCorto } from "../lib/formato.js";

// Ranking horizontal animado del top de contratistas (opción a del md).
// Qué: barra relativa al máximo (no al total) para que un outlier no aplaste al resto.
// Por qué: recharts pesaba ~400KB y el BarChart anterior ocultaba los nombres y
// formateaba mal el eje Y ("1000000M" x5). Esto es DOM puro: más liviano y legible.
export default function TopContratistas({ data, onSeleccionar }) {
  const items = (data?.top || []).slice(0, 5);

  if (items.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
        Sin datos para este filtro — prueba con Todos · Nacional
      </p>
    );
  }

  const total = items.reduce((a, b) => a + Number(b.suma_valor || 0), 0);
  const max = Math.max(...items.map((i) => Number(i.suma_valor || 0)), 0);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          <ChartBar size={15} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          Top contratistas
          <span className="text-xs font-normal text-zinc-400">· por valor ($COP)</span>
        </h3>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 font-mono text-[11px] text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
          GROUP BY en BD
        </span>
      </div>

      <div className="space-y-3">
        {items.map((it, i) => {
          const valor = Number(it.suma_valor || 0);
          const pct = total ? (valor / total) * 100 : 0;
          const ancho = max ? (valor / max) * 100 : 0;
          const nombre = String(it.contratista_nombre || "—");
          // Un bucket gigante (ej. "No Definido": 8.2M filas) tarda ~60s en filtrar:
          // el índice por nombre obliga a revisar millones de filas con el depto.
          // Se muestra igual, pero sin drill-down.
          const filas = Number(it.total_contratos || 0);
          const filtrable = filas <= 50000;
          return (
            <button key={`${nombre}-${i}`} type="button" onClick={filtrable ? () => onSeleccionar?.(nombre) : undefined} disabled={!filtrable} title={filtrable ? nombre : `${nombre}: ${filas.toLocaleString("es-CO")} contratos, demasiado amplio para filtrar`} className={`group w-full text-left ${filtrable ? "" : "cursor-not-allowed opacity-70"}`}>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate font-medium text-zinc-900 dark:text-white">{nombre}</span>
                <span className="shrink-0 font-mono text-xs text-zinc-500 dark:text-zinc-400">{dineroCorto(valor)}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-white/5">
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: `${ancho}%` }}
                  viewport={{ once: true, margin: "-20px" }}
                  transition={{ duration: 0.6, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-colors group-hover:from-emerald-400 group-hover:to-sky-400"
                />
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                {pct.toFixed(1)}% del top 5{filtrable ? "" : " · no filtrable"}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
