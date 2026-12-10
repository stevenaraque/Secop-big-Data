import { useEffect, useMemo, useRef, useState } from "react";
import { MagnifyingGlass, ArrowRight } from "@phosphor-icons/react";

// Cmd/Ctrl+K: salta a sección, cambia departamento o ejecuta una acción rápida.
// Sin librería: input + listbox filtrado; teclado completo y 0 KB extra.
function normalizar(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * @param {Object} props
 * @param {boolean} props.abierto
 * @param {() => void} props.onCerrar
 * @param {{id:string,label:string,grupo?:string,detalle?:string,onSelect:() => void}[]} [props.items]
 */
export default function CommandPalette({ abierto, onCerrar, items = [] }) {
  const [consulta, setConsulta] = useState("");
  const [activo, setActivo] = useState(0);
  const inputRef = useRef(null);

  const filtrados = useMemo(() => {
    const q = normalizar(consulta.trim());
    if (!q) return items;
    return items.filter((it) => normalizar(`${it.label} ${it.grupo ?? ""} ${it.detalle ?? ""}`).includes(q));
  }, [items, consulta]);

  const grupos = useMemo(() => {
    const mapa = new Map();
    filtrados.forEach((it, i) => {
      const g = it.grupo ?? "Resultados";
      if (!mapa.has(g)) mapa.set(g, []);
      mapa.get(g).push({ ...it, _i: i });
    });
    return [...mapa.entries()];
  }, [filtrados]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  if (!abierto) return null;

  const elegir = (item) => {
    item?.onSelect?.();
    onCerrar?.();
  };

  const alTeclear = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onCerrar?.();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((i) => Math.min(i + 1, filtrados.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      elegir(filtrados[activo]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-start justify-center px-4 pt-[12vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Búsqueda rápida"
        onKeyDown={alTeclear}
        className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2 px-4 border-b border-zinc-100 dark:border-zinc-800">
          <MagnifyingGlass size={16} aria-hidden="true" className="text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            value={consulta}
            onChange={(e) => {
              setConsulta(e.target.value);
              setActivo(0);
            }}
            placeholder="Buscar sección, departamento o acción…"
            aria-label="Buscar"
            className="w-full h-12 bg-transparent text-sm outline-none text-zinc-900 dark:text-white placeholder:text-zinc-400"
          />
          <kbd className="hidden sm:block text-[10px] font-mono text-zinc-400 border border-zinc-200 dark:border-zinc-700 rounded px-1.5 py-0.5">esc</kbd>
        </div>

        <div className="max-h-[50vh] overflow-y-auto py-2" role="listbox" aria-label="Resultados">
          {filtrados.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin resultados para “{consulta}”.</p>
          ) : (
            grupos.map(([grupo, lista]) => (
              <div key={grupo}>
                <p className="px-4 pt-2 pb-1 text-[10px] uppercase tracking-[0.14em] text-zinc-400 font-semibold">{grupo}</p>
                {lista.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    role="option"
                    aria-selected={it._i === activo}
                    onMouseEnter={() => setActivo(it._i)}
                    onClick={() => elegir(it)}
                    className={`w-full flex items-center gap-2 px-4 py-2 text-left text-sm transition-colors ${
                      it._i === activo
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200"
                        : "text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                    }`}
                  >
                    <span className="flex-1 min-w-0 truncate">{it.label}</span>
                    {it.detalle && <span className="text-[11px] text-zinc-400 shrink-0">{it.detalle}</span>}
                    <ArrowRight size={13} aria-hidden="true" className="shrink-0 opacity-40" />
                  </button>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2 border-t border-zinc-100 dark:border-zinc-800 text-[10px] text-zinc-400 flex items-center gap-3">
          <span>↑↓ navegar</span>
          <span>↵ abrir</span>
          <span>esc cerrar</span>
        </div>
      </div>
    </div>
  );
}
