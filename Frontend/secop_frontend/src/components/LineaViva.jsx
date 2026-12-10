import { useRef, useState } from "react";
import { dineroCorto, dineroExacto, dineroEje, unidadDinero } from "../lib/formato.js";

// Gráfica en vivo: curva monotona (sin sobreoscilación), grilla punteada, puntos
// por mes, ejes Y/ X y scrub. SVG puro: no suma d3 (~30KB) al hero, que es above
// the fold. viewBox 0 0 100 100 + preserveAspectRatio none → la geometría escala,
// y los trazos se mantienen finos con vector-effect.
const W = 100;
const H = 100;

// Fritsch–Carlson: interpolación cúbica monotona entre puntos.
function pathMonotono(xs, ys) {
  const n = xs.length;
  if (n < 2) return "";
  const dx = [];
  const dy = [];
  const m = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = xs[i + 1] - xs[i];
    dy[i] = (ys[i + 1] - ys[i]) / (dx[i] || 1);
  }
  m[0] = dy[0];
  m[n - 1] = dy[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = dy[i - 1] * dy[i] <= 0 ? 0 : (dy[i - 1] + dy[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (dy[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / dy[i];
    const b = m[i + 1] / dy[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * dy[i];
      m[i + 1] = t * b * dy[i];
    }
  }
  let d = `M ${xs[0]},${ys[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const x1 = xs[i] + dx[i] / 3;
    const x2 = xs[i + 1] - dx[i] / 3;
    d += ` C ${x1},${ys[i] + (m[i] * dx[i]) / 3} ${x2},${ys[i + 1] - (m[i + 1] * dx[i]) / 3} ${xs[i + 1]},${ys[i + 1]}`;
  }
  return d;
}

export default function LineaViva({ data = [], titulo }) {
  const [frac, setFrac] = useState(1);
  const [activo, setActivo] = useState(false);
  const ref = useRef(null);

  const n = data.length;
  if (n === 0) {
    return <p className="mt-2 text-xs text-zinc-500 dark:text-white/50">Sin serie para este filtro.</p>;
  }

  const valores = data.map((d) => Number(d.valor) || 0);
  const ordenados = [...valores].sort((a, b) => a - b);
  const min = ordenados[0];
  // Dominio robusto: un outlier (ej. 2018-10) no debe aplastar la curva.
  // Se recorta al p95 y el pico se marca aparte (▲ con tooltip), nunca se oculta.
  const p95 = ordenados[Math.floor((n - 1) * 0.95)];
  const tope = Math.max(p95, min + 1);
  const rango = tope - min || 1;
  const normalizar = (v) => Math.min(1, Math.max(0, (v - min) / rango));
  const xs = valores.map((_, i) => (n === 1 ? 50 : (i / (n - 1)) * W));
  const ys = valores.map((v) => 96 - normalizar(v) * 88);
  const d = pathMonotono(xs, ys);
  const dArea = n > 1 ? `${d} L ${W},${H} L 0,${H} Z` : "";

  const idx = Math.min(n - 1, Math.max(0, Math.round(frac * (n - 1))));
  const actual = data[idx];
  const cx = xs[idx];
  const cy = ys[idx];

  // Una sola unidad para TODOS los ticks: la decide el tope del dominio.
  const unidad = unidadDinero(tope);
  const ticksY = [0, 1, 2, 3, 4].map((i) => min + (rango * i) / 4);
  // Solo el pico máximo se marca: varios triángulos hacían ruido visual.
  const idxMax = valores.indexOf(Math.max(...valores));
  const fueraDeEscala = valores[idxMax] > tope ? [idxMax] : [];
  const leftPct = Math.min(88, Math.max(12, (idx / (n - 1 || 1)) * 100));

  const leer = (e) => {
    const r = ref.current.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p title={dineroExacto(actual.valor)} className="min-w-0 break-words font-mono text-[22px] font-semibold leading-tight tracking-tight text-zinc-900 tabular-nums dark:text-white sm:text-[26px]">
          {dineroCorto(actual.valor)}
        </p>
        <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-1 font-mono text-[11px] tabular-nums text-emerald-600 dark:text-emerald-300">
          {actual.label}
        </span>
      </div>
      <p className="mt-1 flex items-center gap-2 text-[11px] tabular-nums text-zinc-500 dark:text-white/50">
        <span>{titulo ?? "acumulado mensual"}</span>
        <span className="text-zinc-300 dark:text-white/20">·</span>
        <span>arrastra para explorar</span>
      </p>

      <div className="mt-3 flex gap-2">
        {/* Eje Y: ancho fijo para que ningún tick se corte o se envuelva. */}
        <div className="relative h-[168px] w-16 shrink-0" aria-hidden="true">
          {ticksY.map((v, i) => (
            <span key={i} className="absolute right-1 -translate-y-1/2 whitespace-nowrap text-right font-mono text-[10px] tabular-nums text-zinc-400 dark:text-white/40" style={{ top: `${96 - (i / 4) * 88}%` }}>
              {dineroEje(v, unidad)}
            </span>
          ))}
        </div>

        {/* Área de dibujo + etiquetas X en su propia fila (sin superposición). */}
        <div className="min-w-0 flex-1">
          <div
            ref={ref}
            role="slider"
            aria-label="Explorar serie mensual"
            aria-valuemin={0}
            aria-valuemax={n - 1}
            aria-valuenow={idx}
            aria-valuetext={`${actual.label}: ${dineroCorto(actual.valor)}`}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") setFrac((f) => Math.max(0, (Math.round(f * (n - 1)) - 1) / (n - 1 || 1)));
              if (e.key === "ArrowRight") setFrac((f) => Math.min(1, (Math.round(f * (n - 1)) + 1) / (n - 1 || 1)));
              if (e.key === "Home") setFrac(0);
              if (e.key === "End") setFrac(1);
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setActivo(true);
              setFrac(leer(e));
            }}
            onPointerMove={(e) => {
              if (e.buttons) setFrac(leer(e));
            }}
            onPointerUp={() => setActivo(false)}
            onPointerCancel={() => setActivo(false)}
            onPointerEnter={() => setActivo(true)}
            onPointerLeave={() => setActivo(false)}
            onFocus={() => setActivo(true)}
            onBlur={() => setActivo(false)}
            className="relative h-[168px] min-w-0 cursor-ew-resize touch-pan-y select-none rounded-xl focus-visible:ring-2 focus-visible:ring-emerald-400/60"
            style={{ touchAction: "pan-y" }}
          >
            <svg key={`${data[0]?.label}-${n}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-full w-full" aria-hidden="true">
              <defs>
                <linearGradient id="gradViva" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                </linearGradient>
              </defs>
              {ticksY.map((_, i) => (
                <line key={i} x1={0} x2={W} y1={96 - (i / 4) * 88} y2={96 - (i / 4) * 88} stroke="currentColor" strokeDasharray="3 3" strokeWidth={0.5} vectorEffect="non-scaling-stroke" className="text-zinc-300 dark:text-white/15" />
              ))}
              <path d={dArea} fill="url(#gradViva)" className="linea-viva-area" />
              <path d={d} fill="none" stroke="#10b981" strokeWidth={2} pathLength={1} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" className="linea-viva-trazo" />
              {xs.map((x, i) => (
                <path key={i} d={`M ${x} ${ys[i]} l 0.0001 0`} stroke="#34d399" strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              ))}
              {/* Punto pulsante en el último mes: "esto es lo más reciente". */}
              <path d={`M ${xs[n - 1]} ${ys[n - 1]} l 0.0001 0`} stroke="#34d399" strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" className="linea-viva-pulso" />
              <line x1={cx} x2={cx} y1={0} y2={H} stroke="#10b981" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
              <path d={`M ${cx} ${cy} l 0.0001 0`} stroke="#059669" strokeWidth={9} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>

            {/* Picos fuera de escala: visibles, marcados y con su valor real. */}
            {fueraDeEscala.map((i) => (
              <span key={i} title={`${data[i].label}: ${dineroCorto(valores[i])} (fuera de escala)`} className="absolute -translate-x-1/2 select-none text-[10px] leading-none text-amber-500" style={{ left: `${(i / (n - 1 || 1)) * 100}%`, top: 0 }}>
                ▲
              </span>
            ))}

            {/* Tooltip de lectura: fecha + valor formateado, pegado al cursor. */}
            {activo && (
              <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+8px)] whitespace-nowrap rounded-lg bg-zinc-900 px-2 py-1 font-mono text-[10px] text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900" style={{ left: `${leftPct}%`, top: `${Math.max(20, ys[idx])}%` }}>
                {actual.label} · {dineroCorto(actual.valor)}
              </div>
            )}
          </div>

          {/* Eje X: solo primero y último (el mes activo ya vive en el badge). */}
          <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-400 tabular-nums dark:text-white/40">
            <span>{data[0].label}</span>
            <span>{data[n - 1].label}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
