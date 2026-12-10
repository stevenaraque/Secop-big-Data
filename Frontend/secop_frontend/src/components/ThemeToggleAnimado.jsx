import { AnimatedThemeToggler } from "./ui/animated-theme-toggler.jsx";
import { useTheme } from "../hooks/useTheme.js";

// Toggle animado (magicui): transición en diamante desde el botón.
// Controlado: useTheme es la fuente de verdad y persiste en "secop-theme";
// el componente suelto guardaría en "theme" y el tema se perdería al recargar.
export default function ThemeToggleAnimado() {
  const { toggle, dark } = useTheme();
  return (
    <AnimatedThemeToggler
      variant="diamond"
      duration={450}
      theme={dark ? "dark" : "light"}
      onThemeChange={toggle}
      aria-label={dark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
      title={dark ? "Tema claro" : "Tema oscuro"}
      className="h-9 w-9 grid place-items-center rounded-full border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 transition-colors dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 [&>svg]:size-5"
    />
  );
}
