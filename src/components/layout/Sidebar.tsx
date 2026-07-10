import { BrandLogo } from "../BrandLogo";
import { navigationIcons, navigationItems, type NavigationItem } from "./navigation";

type SidebarProps = {
  activePage: NavigationItem;
  onPageChange: (page: NavigationItem) => void;
};

export function Sidebar({ activePage, onPageChange }: SidebarProps) {
  return (
    <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 bg-slate-950/95 px-3 py-4 lg:block">
      <div className="mb-6 flex items-center gap-3 px-3">
        <BrandLogo className="h-9 w-9" />
        <div>
          <p className="text-sm font-semibold text-white">SKP</p>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
            Workspace
          </p>
        </div>
      </div>
      <nav className="space-y-1" aria-label="Primary navigation">
        {navigationItems.map((item) => {
          const Icon = navigationIcons[item];
          const isActive = item === activePage;

          return (
            <button
              key={item}
              type="button"
              data-tour-target={item}
              className={`focus-ring flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                isActive
                  ? "bg-cyan-400/10 text-cyan-100 ring-1 ring-cyan-400/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
              }`}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onPageChange(item)}
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
              <span>{item}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
