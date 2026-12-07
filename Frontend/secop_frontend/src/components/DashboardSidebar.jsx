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

export default function DashboardSidebar({
  groups = DASHBOARD_NAV_GROUPS,
  active,
  onNavigate,
  collapsed = false,
  onToggleCollapsed,
  mobileOpen = false,
  onCloseMobile,
  brand = { title: "SECOP Insight", subtitle: "Observatorio · Reportes" },
  footer = { avatar: "SA", name: "Steven Araque", role: "Admin" },
}) {
  const isCollapsedDesktop = collapsed && !mobileOpen;

  return (
    <>
      {/* Overlay móvil */}
      <div
        className={`fixed inset-0 bg-black/40 backdrop-blur-[2px] z-40 transition-opacity md:hidden ${mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <div
        className={`relative z-30 h-[100dvh] flex flex-col shrink-0 transition-all duration-100 ease-out
          ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        <aside
          className={`flex-1 flex flex-col min-h-0
            bg-white/70 dark:bg-zinc-950/70 backdrop-blur-xl
            text-zinc-800 dark:text-zinc-200
            border-r border-zinc-200/70 dark:border-zinc-800/70
            transition-[width,padding] duration-100 ease-out overflow-y-auto overflow-x-hidden
            ${isCollapsedDesktop ? "w-[72px] px-2.5 py-4" : "w-[280px] px-3.5 py-4"}`}
          aria-label="Navegación del dashboard"
        >
          {/* Logo card */}
          <div
            className={`relative flex items-center gap-3 rounded-xl border p-3
              bg-white/60 dark:bg-zinc-900/60 backdrop-blur
              border-zinc-200/70 dark:border-zinc-700/70
              ${isCollapsedDesktop ? "justify-center" : ""}`}
          >
            <div className="w-9 h-9 shrink-0 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600 grid place-items-center text-white shadow-[0_4px_12px_rgba(16,185,129,0.3)]">
              <Stack size={20} weight="bold" />
            </div>
            {!isCollapsedDesktop && (
              <div className="min-w-0 flex-1">
                <p className="text-[1.05rem] font-extrabold tracking-tight text-zinc-900 dark:text-white leading-tight truncate">
                  {brand.title}
                </p>
                <p className="text-[0.62rem] font-medium uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400 truncate">
                  {brand.subtitle}
                </p>
              </div>
            )}

            {/* Cerrar (solo móvil) */}
            <button
              type="button"
              onClick={onCloseMobile}
              className="md:hidden absolute top-2.5 right-2.5 w-7 h-7 rounded-lg grid place-items-center
                bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
              aria-label="Cerrar menú"
            >
              <X size={14} weight="bold" />
            </button>
          </div>

          {/* Nav groups */}
          <div className="flex flex-col gap-5 mt-5">
            {groups.map((g) => (
              <div key={g.title}>
                {!isCollapsedDesktop && (
                  <p className="px-3 pb-2 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                    {g.title}
                  </p>
                )}
                <div className="flex flex-col gap-1.5">
                  {g.items.map((it) => {
                    const Icon = ICONS[it.key];
                    const isActive = active === it.key;
                    return (
                      <button
                        key={it.key}
                        type="button"
                        onClick={() => onNavigate?.(it)}
                        title={isCollapsedDesktop ? it.label : undefined}
                        className={`group flex items-center gap-3 rounded-xl border text-sm font-medium transition-colors
                          ${isCollapsedDesktop ? "justify-center px-0 py-3" : "px-3.5 py-3"}
                          ${isActive
                            ? "bg-emerald-600/95 dark:bg-emerald-500/95 text-white border-emerald-600/95 dark:border-emerald-500/95 shadow-[0_6px_20px_rgba(16,185,129,0.3)] backdrop-blur"
                            : "bg-white/40 dark:bg-zinc-900/40 text-zinc-700 dark:text-zinc-300 border-transparent hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-white backdrop-blur"}`}
                      >
                        {Icon && (
                          <Icon
                            size={21}
                            weight="regular"
                            className={`shrink-0 transition-colors ${
                              isActive
                                ? "text-white"
                                : "text-emerald-600 dark:text-emerald-400 group-hover:text-emerald-700 dark:group-hover:text-emerald-300"
                            }`}
                          />
                        )}
                        {!isCollapsedDesktop && <span className="truncate">{it.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div
            className={`mt-auto rounded-xl border flex items-center gap-2.5
              bg-white/50 dark:bg-zinc-900/50 backdrop-blur border-zinc-200/70 dark:border-zinc-800/70
              ${isCollapsedDesktop ? "justify-center p-2" : "p-3"}`}
          >
            <div className="w-[34px] h-[34px] shrink-0 rounded-full bg-gradient-to-br from-emerald-500 to-sky-500 grid place-items-center text-white text-xs font-bold shadow-[0_4px_12px_rgba(16,185,129,0.25)]">
              {footer.avatar}
            </div>
            {!isCollapsedDesktop && (
              <div className="min-w-0 leading-tight">
                <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">{footer.name}</p>
                <p className="text-[0.7rem] text-zinc-500 dark:text-zinc-400 truncate">{footer.role}</p>
              </div>
            )}
          </div>
        </aside>

        {/* Toggle flotante FUERA de la barra lateral (desktop) — visible y no recortado */}
        <button
          type="button"
          onClick={onToggleCollapsed}
          className={`hidden md:grid absolute z-50 w-9 h-9 rounded-full place-items-center
            bg-gradient-to-br from-emerald-500 to-emerald-600 text-white
            shadow-[0_8px_24px_rgba(16,185,129,0.45)] ring-1 ring-white/20 backdrop-blur
            hover:from-emerald-400 hover:to-emerald-600 hover:scale-110 hover:shadow-[0_10px_28px_rgba(16,185,129,0.55)]
            active:scale-95 transition-all duration-150 ease-out
            focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-950
            top-6 -right-[42px]`}
          aria-label={collapsed ? "Expandir panel" : "Contraer panel"}
          title={collapsed ? "Expandir" : "Contraer"}
        >
          {collapsed ? <CaretRight size={16} weight="bold" /> : <CaretLeft size={16} weight="bold" />}        </button>
      </div>
    </>
  );
}
