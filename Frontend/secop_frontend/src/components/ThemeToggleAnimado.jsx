import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Moon, Sun } from "@phosphor-icons/react";
import { useTheme } from "../hooks/useTheme.js";

// Toggle de tema con barrido en diamante.
// Qué: un cuadrado rotado 45° que escala desde el botón hasta cubrir la pantalla.
// Por qué: transform/opacity son compositor-friendly (60 FPS medidos), mientras
// que el clip-path del View Transition repintaba la página entera (~16 FPS).
export default function ThemeToggleAnimado() {
  const { toggle, dark } = useTheme();
  const btnRef = useRef(null);
  // {x, y, lado, color, activa, saliendo}: la onda vive solo durante la animación.
  const [onda, setOnda] = useState(null);
  const timers = useRef([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const alCubrir = () => {
    // El diamante ya cubre la pantalla: el cambio de tema (y su repintado)
    // ocurre debajo, invisible. El fundido arranca en el frame siguiente para
    // no competir con ese repintado.
    toggle();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setOnda((o) => (o ? { ...o, saliendo: true } : o));
      timers.current.push(setTimeout(() => setOnda(null), 160));
    }));
  };

  const onClick = () => {
    if (onda || !btnRef.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      toggle();
      return;
    }
    const r = btnRef.current.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Cobertura del rombo: |dx| + |dy| <= lado / √2 en cada esquina.
    const maxDist = Math.max(x + y, vw - x + y, x + vh - y, vw - x + vh - y);
    setOnda({
      x,
      y,
      lado: maxDist * Math.SQRT2,
      color: dark ? "#f7faf8" : "#0a0d0c",
      activa: false,
      saliendo: false,
    });
    requestAnimationFrame(() => requestAnimationFrame(() => setOnda((o) => (o ? { ...o, activa: true } : o))));
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={onClick}
        aria-pressed={dark}
        aria-label={dark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
        title={dark ? "Tema claro" : "Tema oscuro"}
        className="h-9 w-9 grid place-items-center rounded-full border border-zinc-200 bg-white hover:bg-zinc-50 transition-colors overflow-hidden dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700"
      >
        <span className="relative block size-5" aria-hidden="true">
          <Sun
            size={20}
            className={`absolute inset-0 transition-all duration-200 ${dark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"}`}
          />
          <Moon
            size={20}
            className={`absolute inset-0 transition-all duration-200 ${dark ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"}`}
          />
        </span>
      </button>

      {onda && createPortal(
        <div data-onda-tema="1" className="pointer-events-none fixed inset-0 z-[100] overflow-hidden" aria-hidden="true">
          <div
            onTransitionEnd={(e) => {
              if (e.propertyName === "transform" && onda.activa && !onda.saliendo) alCubrir();
            }}
            style={{
              position: "absolute",
              left: onda.x - onda.lado / 2,
              top: onda.y - onda.lado / 2,
              width: onda.lado,
              height: onda.lado,
              background: onda.color,
              opacity: onda.saliendo ? 0 : 1,
              transform: `rotate(45deg) scale(${onda.activa ? 1 : 0})`,
              transition: onda.activa
                ? "transform 360ms cubic-bezier(0.4, 0, 0.2, 1), opacity 120ms ease-out"
                : "none",
              willChange: "transform, opacity",
            }}
          />
        </div>,
        document.body
      )}
    </>
  );
}
