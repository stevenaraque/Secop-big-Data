import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import { useTheme } from "../hooks/useTheme.js";
import { dineroExacto } from "../lib/formato.js";

// Gráfica del top de contratistas, aislada para cargarla con React.lazy:
// recharts (~400KB) sale del chunk inicial y solo baja al llegar a esta sección.
function nombreCorto(nombre = "") {
  const n = String(nombre).trim();
  return n.length > 16 ? `${n.slice(0, 15)}…` : n;
}

export default function TopContratistasChart({ datos = [] }) {
  const { dark } = useTheme();
  if (!datos.length) {
    return (
      <div className="h-[260px] grid place-items-center text-xs text-zinc-500 dark:text-zinc-400">
        Sin contratistas para este territorio.
      </div>
    );
  }
  const max = Math.max(...datos.map((d) => Number(d.suma_valor) || 0), 1);
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={datos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={dark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)"} />
        <XAxis
          dataKey="contratista_nombre"
          tickFormatter={nombreCorto}
          tick={{ fontSize: 10 }}
          interval={0}
          angle={-18}
          textAnchor="end"
          height={48}
          stroke={dark ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.35)"}
        />
        <YAxis
          tick={{ fontSize: 11 }}
          width={58}
          tickFormatter={(v) => `${(v / 1e6).toFixed(0)}M`}
          stroke={dark ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.35)"}
        />
        <Tooltip
          cursor={{ fill: dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)" }}
          formatter={(v) => [dineroExacto(v), "Contratado"]}
          labelFormatter={(n) => n}
          contentStyle={{ borderRadius: 12, fontSize: 12 }}
        />
        <Bar dataKey="suma_valor" radius={[8, 8, 0, 0]} animationDuration={700} animationEasing="ease-out" activeBar={{ fill: "#047857" }}>
          {datos.map((d, i) => (
            <Cell
              key={d.contratista_nombre ?? i}
              fill={i === 0 ? "#059669" : "#10b981"}
              fillOpacity={i === 0 ? 1 : 0.45 + 0.5 * ((Number(d.suma_valor) || 0) / max)}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
