import { useMemo } from "react";
import { useTheme } from "../hooks/useTheme.js";

// Calendario estilo GitHub: columnas = semanas, filas = días (lun→dom).
// Sin librería: son ~53×7 rectángulos SVG; un chart de recharts pesaría ~400KB.
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const ETIQUETAS_DIA = { 0: "Lun", 2: "Mié", 4: "Vie" };
const PALETA_CLARA = ["#e4e4e7", "#d1fae5", "#6ee7b7", "#10b981", "#047857"];
const PALETA_OSCURA = ["#27272a", "#064e3b", "#065f46", "#10b981", "#34d399"];
const CELDA = 11;
const PASO = 14;
const IZQUIERDA = 28;
const ARRIBA = 20;

const sumarDias = (fecha, n) => {
  const d = new Date(fecha);
  d.setDate(d.getDate() + n);
  return d;
};
const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const inicioDelDia = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

/**
 * @param {Object} props
 * @param {import("../lib/tipos.js").ActividadDiaria[]} [props.datos]
 * @param {number} [props.dias]
 */
export default function ActividadHeatmap({ datos = [], dias = 365 }) {
  const { dark } = useTheme();
  const paleta = dark ? PALETA_OSCURA : PALETA_CLARA;

  const { celdas, semanas, total, diaTop, max, inicio } = useMemo(() => {
    const conteo = new Map(datos.map((d) => [d.fecha, Number(d.total) || 0]));
    const ventana = Math.max(7, Number(dias) || 365);
    const hoy = inicioDelDia(new Date());
    const desde = sumarDias(hoy, -(ventana - 1));
    const offsetLunes = (desde.getDay() + 6) % 7; // 0 = lunes
    const inicio = sumarDias(desde, -offsetLunes);
    const semanas = Math.ceil((offsetLunes + ventana) / 7);
    const celdas = [];
    let total = 0;
    let diaTop = null;
    let max = 0;
    for (let i = 0; i < semanas * 7; i++) {
      const fecha = sumarDias(inicio, i);
      if (fecha < desde || fecha > hoy) {
        celdas.push(null);
        continue;
      }
      const clave = iso(fecha);
      const n = conteo.get(clave) ?? 0;
      total += n;
      if (n > max) {
        max = n;
        diaTop = { fecha: clave, total: n };
      }
      celdas.push({ fecha: clave, total: n, semana: Math.floor(i / 7), dia: i % 7 });
    }
    return { celdas, semanas, total, diaTop, max, inicio };
  }, [datos, dias]);

  // Raíz cuadrada: un día atípico no aplasta el resto de la escala a un solo tono.
  const nivel = (n) => {
    if (!n) return 0;
    if (!max) return 1;
    return Math.min(4, Math.max(1, Math.ceil(Math.sqrt(n / max) * 4)));
  };

  const etiquetasMes = [];
  let ultimoMes = -1;
  for (let s = 0; s < semanas; s++) {
    const mes = sumarDias(inicio, s * 7).getMonth();
    if (mes !== ultimoMes) {
      etiquetasMes.push({ x: IZQUIERDA + s * PASO, texto: MESES[mes] });
      ultimoMes = mes;
    }
  }

  const ancho = IZQUIERDA + semanas * PASO;
  const alto = ARRIBA + 7 * PASO;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
            {total.toLocaleString("es-CO")}
          </span>{" "}
          contratos en {Number(dias) || 365} días
        </p>
        {diaTop?.total > 0 && (
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Día más activo: <span className="font-mono">{diaTop.fecha}</span> · {diaTop.total}
          </p>
        )}
      </div>

      <div className="mt-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${ancho} ${alto}`}
          className="min-w-[560px] w-full"
          role="img"
          aria-label={`Actividad diaria: ${total} contratos en los últimos ${Number(dias) || 365} días`}
        >
          {etiquetasMes.map((m) => (
            <text key={`${m.x}-${m.texto}`} x={m.x} y={10} fontSize="9" fill={dark ? "#a1a1aa" : "#71717a"}>
              {m.texto}
            </text>
          ))}
          {Object.entries(ETIQUETAS_DIA).map(([fila, texto]) => (
            <text key={fila} x={0} y={ARRIBA + Number(fila) * PASO + 9} fontSize="9" fill={dark ? "#a1a1aa" : "#71717a"}>
              {texto}
            </text>
          ))}
          {celdas.map((c, i) =>
            c ? (
              <rect
                key={i}
                x={IZQUIERDA + c.semana * PASO}
                y={ARRIBA + c.dia * PASO}
                width={CELDA}
                height={CELDA}
                rx={2}
                fill={paleta[nivel(c.total)]}
              >
                <title>{`${c.fecha}: ${c.total} contratos`}</title>
              </rect>
            ) : null
          )}
        </svg>
      </div>

      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
        <span>Menos</span>
        {paleta.map((color, i) => (
          <span key={i} className="size-2.5 rounded-sm" style={{ background: color }} />
        ))}
        <span>Más</span>
      </div>
    </div>
  );
}
