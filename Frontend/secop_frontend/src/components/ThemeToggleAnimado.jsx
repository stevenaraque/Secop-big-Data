import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Moon, Sun } from "@phosphor-icons/react";
import { useTheme } from "../hooks/useTheme.js";

// Toggle de tema con barrido en diamante.
// Qué: el botón cambia PRIMERO (icono y color) y desde él un cuadrado rotado 45°
// escala hasta cubrir la pantalla; el tema real se aplica debajo y se desvanece.
// Por qué: transform/opacity son compositor-friendly (60 FPS medidos), mientras
// que el clip-path del View Transition repintaba la página entera (~16 FPS).
export default function ThemeToggleAnimado() {
  const { toggle, dark } = useTheme();
  const btnRef = useRef(null);
  // {x, y, lado, color, activa, saliendo}: la onda vive solo durante la animación.
  const [onda, setOnda] = useState(null);
  // Estado visual inmediato del botón: cambia al clic, no cuando termina el barrido.
  const [pendiente, setPendiente] = useState(null);
  // idle → expandiendo → saliendo: evita dobles clics y transiciones huérfanas
  // (pestaña oculta: el fallback por timer cierra igual).
  const fase = useRef("idle");
  const timers = useRef([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const oscuroVisible = pendiente ?? dark;

  const alCubrir = () => {
    if (fase.current !== "expandiendo") return;
    fase.current = "saliendo";
    // El diamante ya cubre la pantalla: el cambio de tema (y su repintado)
    // ocurre debajo, invisible. El fundido corre en el compositor.
    toggle();
    setOnda((o) => (o ? { ...o, saliendo: true } : o));
    timers.current.push(setTimeout(() => {
      setOnda(null);
      setPendiente(null);
      fase.current = "idle";
    }, 100));
  };

  const onClick = () => {
    if (fase.current !== "idle" || !btnRef.current) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      toggle();
      return;
    }
    fase.current = "expandiendo";
    setPendiente(!dark);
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
      // Mismo fondo que el tema destino (--background: blanco / casi negro).
      color: dark ? "#ffffff" : "#0a0a0a",
      activa: false,
      saliendo: false,
    });
    // Un frame después arranca la transición (si no, no hay transición que animar).
    timers.current.push(setTimeout(() => setOnda((o) => (o ? { ...o, activa: true } : o)), 20));
    // Fallback: si transitionend no llega (pestaña de fondo), no dejar la app a medias.
    timers.current.push(setTimeout(alCubrir, 300));
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={onClick}
        aria-pressed={oscuroVisible}
        aria-label={oscuroVisible ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
        title={oscuroVisible ? "Tema claro" : "Tema oscuro"}
        className={`h-9 w-9 grid place-items-center rounded-full border transition-colors duration-150 ${oscuroVisible ? "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700" : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"}`}
      >
        <span className="relative block size-5" aria-hidden="true">
          <Sun
            size={20}
            className={`absolute inset-0 transition-all duration-150 ${oscuroVisible ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"}`}
          />
          <Moon
            size={20}
            className={`absolute inset-0 transition-all duration-150 ${oscuroVisible ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"}`}
          />
        </span>
      </button>

      {onda && createPortal(
        <div data-onda-tema="1" className="pointer-events-none fixed inset-0 z-[100] overflow-hidden" aria-hidden="true">
          <div
            onTransitionEnd={(e) => {
              if (e.propertyName === "transform") alCubrir();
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
                ? "transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 80ms ease-out"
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
