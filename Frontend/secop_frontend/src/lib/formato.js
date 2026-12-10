// Formato de dinero a prueba de billones.
// Qué: ≥1 billón (1e12) se compacta ("$1,24 billones"), lo demás completo.
// Por qué: "$1.234.567.890.123" en text-4xl se sale de la tarjeta en móvil.
// El valor exacto va en `title` (tooltip nativo) para no perder precisión.

// eslint-disable-next-line no-magic-numbers
const BILLON = 1e12;

export function dineroCorto(v) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "$0";
  if (Math.abs(n) >= BILLON) {
    return `$${(n / BILLON).toLocaleString("es-CO", { maximumFractionDigits: 2 })} billones`;
  }
  return `$${n.toLocaleString("es-CO", { maximumFractionDigits: 0 })}`;
}

export function dineroExacto(v) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "$0 COP";
  return `$${n.toLocaleString("es-CO", { maximumFractionDigits: 2 })} COP`;
}

// Unidad fija para un eje: la decide el máximo del dominio UNA vez, no cada tick.
// Qué: { divisor, sufijo, decimales } para que todos los ticks compartan escala.
// Por qué: mezclar "$5.000.000" con "$217,74 billones" en el mismo eje es ilegible.
export function unidadDinero(maximo) {
  const n = Math.abs(Number(maximo) || 0);
  if (n >= BILLON) return { divisor: BILLON, sufijo: " bill", decimales: 1 };
  if (n >= 1e9) return { divisor: 1e9, sufijo: " mil M", decimales: 0 };
  if (n >= 1e6) return { divisor: 1e6, sufijo: " M", decimales: 0 };
  return { divisor: 1, sufijo: "", decimales: 0 };
}

export function dineroEje(v, unidad = unidadDinero(v)) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "$0";
  return `$${(n / unidad.divisor).toLocaleString("es-CO", { maximumFractionDigits: unidad.decimales })}${unidad.sufijo}`;
}
