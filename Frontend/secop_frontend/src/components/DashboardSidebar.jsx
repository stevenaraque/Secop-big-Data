import {
  Stack,
  ChartBar,
  Lightning,
  MapPin,
  TrendUp,
  Database,
  Flag,
  ShieldCheck,
  Users,
  Graph,
  SlidersHorizontal,
  ArrowsClockwise,
  CurrencyCircleDollar,
  CaretLeft,
  CaretRight,
  X,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const ICONS = {
  resumen: ChartBar,
  profiler: Lightning,
  mapa: MapPin,
  top: TrendUp,
  contratos: Database,
  banderas: Flag,
  predominio: ShieldCheck,
  entidades: Users,
  grafo: Graph,
  umbrales: SlidersHorizontal,
  actualizacion: ArrowsClockwise,
  exportar: CurrencyCircleDollar,
};

export const DASHBOARD_NAV_GROUPS = [
  {
    title: "Principal",
    items: [
      { key: "resumen", label: "Resumen" },
      { key: "profiler", label: "Profiler dual" },
      { key: "mapa", label: "Mapa · % directa" },
      { key: "top", label: "Top contratistas" },
      { key: "contratos", label: "Contratos" },
    ],
  },
  {
    title: "Análisis",
    items: [
      { key: "banderas", label: "Banderas" },
      { key: "predominio", label: "Predominio directa" },
      { key: "entidades", label: "Entidades" },
      { key: "grafo", label: "Grafo red" },
    ],
  },
  {
    title: "Sistema",
    items: [
      { key: "umbrales", label: "Umbrales" },
      { key: "actualizacion", label: "Actualización" },
      { key: "exportar", label: "Exportar CSV" },
    ],
  },
];

// Un ítem de navegación: activo estilo Linear (fondo tenue + barra 3px),
// tooltip solo cuando el sidebar está colapsado (íconos sueltos en 72px).
function NavItem({ item, icono: Icon, isActive, collapsed, onNavigate }) {
  const boton = (
    <Button
      variant="ghost"
      onClick={() => onNavigate?.(item)}
      className={`relative w-full min-w-0 h-auto justify-start gap-3 px-3 py-2.5 text-sm font-medium
        ${collapsed ? "justify-center px-0" : ""}
        ${isActive
          ? "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15 dark:bg-emerald-500/15 dark:text-emerald-400 dark:hover:bg-emerald-500/20"
          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white"}`}
    >
      {isActive && !collapsed && (
        <span aria-hidden="true" className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-emerald-500" />
      )}
      {Icon && <Icon size={21} weight="regular" className="shrink-0" aria-hidden="true" />}
      {!collapsed && <span className="min-w-0 truncate">{item.label}</span>}
    </Button>
  );

  if (!collapsed) return boton;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{boton}</TooltipTrigger>
      <TooltipContent side="right" className="font-medium">
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}

export default function DashboardSidebar({
  groups = DASHBOARD_NAV_GROUPS,
  active,
  onNavigate,
  collapsed = false,
  onToggleCollapsed,
  mobileOpen = false,
  onCloseMobile,
  brand = { title: "SECOP Insight", subtitle: "Observatorio" },
  // Sin sesión no hay footer: el sidebar no debe inventar un usuario logueado.
  footer = null,
}) {
  const isCollapsedDesktop = collapsed && !mobileOpen;

  return (
    <TooltipProvider delayDuration={150}>
      <>
        {/* Overlay móvil/tablet */}
        <div
          className={`fixed inset-0 z-40 bg-black/40 transition-opacity lg:hidden ${mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
          onClick={onCloseMobile}
          aria-hidden="true"
        />

        {/* Móvil/tablet: overlay fixed (no reserva ancho). Desde lg: sticky a toda la altura. */}
        <div
          className={`fixed inset-y-0 left-0 z-40 flex h-[100dvh] shrink-0 flex-col transition-transform will-change-transform duration-200 ease-out lg:sticky lg:top-0 lg:z-30
            ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        >
          <aside
            className={`flex min-h-0 flex-1 flex-col border-r border-zinc-200/70 bg-white/70 text-zinc-800 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-zinc-950/70 dark:text-zinc-200
              ${isCollapsedDesktop ? "w-[72px]" : "w-[280px]"}`}
            aria-label="Navegación del dashboard"
          >
            {/* Logo card: colapsado queda solo el ícono, sin caja que lo estire. */}
            <div className={`relative mt-4 flex shrink-0 items-center gap-3 ${isCollapsedDesktop ? "mx-auto size-10 justify-center rounded-xl p-0" : "mx-3.5 rounded-xl border border-zinc-200/70 bg-white/60 p-3 dark:border-zinc-700/70 dark:bg-zinc-900/60"}`}>
              <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-[0_4px_12px_rgba(16,185,129,0.3)]">
                <Stack size={20} weight="bold" aria-hidden="true" />
              </div>
              {!isCollapsedDesktop && (
                <div className="min-w-0 flex-1">
                  <p className="text-[1.05rem] font-extrabold leading-tight tracking-tight text-zinc-900 dark:text-white">
                    {brand.title}
                  </p>
                  <p className="text-[0.62rem] font-medium uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400">
                    {brand.subtitle}
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={onCloseMobile}
                className="absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-lg bg-zinc-100/80 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800/80 dark:text-zinc-300 dark:hover:bg-zinc-700 lg:hidden"
                aria-label="Cerrar menú"
              >
                <X size={14} weight="bold" aria-hidden="true" />
              </button>
            </div>

            {/* Nav: ScrollArea custom (S1), separadores (S5), compacto (S3). */}
            <ScrollArea className="mt-4 min-h-0 flex-1">
              <nav className="flex flex-col gap-4 px-3.5 pb-4">
                {groups.map((g, i) => (
                  <div key={g.title}>
                    {i > 0 && <Separator className="mb-4 bg-zinc-200/60 dark:bg-zinc-800/60" />}
                    {!isCollapsedDesktop && (
                      <p className="px-3 pb-1.5 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-zinc-400 dark:text-zinc-500">
                        {g.title}
                      </p>
                    )}
                    <div className="flex flex-col gap-1">
                      {g.items.map((it) => (
                        <NavItem
                          key={it.key}
                          item={it}
                          icono={ICONS[it.key]}
                          isActive={active === it.key}
                          collapsed={isCollapsedDesktop}
                          onNavigate={onNavigate}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </nav>
            </ScrollArea>

            {/* Footer con Avatar shadcn, solo si hay sesión. */}
            {footer && (
              <div className="shrink-0 p-3">
                <div className={`flex items-center gap-2.5 rounded-xl ${isCollapsedDesktop ? "justify-center border-0 bg-transparent p-0" : "border border-zinc-200/70 bg-white/50 p-3 dark:border-zinc-800/70 dark:bg-zinc-900/50"}`}>
                  <Avatar className="size-[34px] shrink-0">
                    <AvatarFallback className="bg-gradient-to-br from-emerald-500 to-sky-500 text-xs font-bold text-white">
                      {footer.avatar}
                    </AvatarFallback>
                  </Avatar>
                  {!isCollapsedDesktop && (
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white">{footer.name}</p>
                      <p className="truncate text-[0.7rem] text-zinc-500 dark:text-zinc-400">{footer.role}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Toggle neutro (S4): no compite con el logo emerald. Fixed al viewport (S11). */}
        <button
          type="button"
          onClick={onToggleCollapsed}
          className={`fixed top-6 z-50 hidden size-9 place-items-center rounded-full bg-zinc-900 text-white shadow-[0_8px_24px_rgba(0,0,0,0.25)] ring-1 ring-white/10 transition-transform duration-150 hover:scale-110 hover:bg-zinc-800 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700 lg:grid
            ${isCollapsedDesktop ? "left-[56px]" : "left-[264px]"}`}
          aria-label={collapsed ? "Expandir panel" : "Contraer panel"}
          title={collapsed ? "Expandir" : "Contraer"}
        >
          {collapsed ? <CaretRight size={16} weight="bold" aria-hidden="true" /> : <CaretLeft size={16} weight="bold" aria-hidden="true" />}
        </button>
      </>
    </TooltipProvider>
  );
}
