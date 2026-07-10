import { accessModes, type AppSettings } from "../../settings/appSettings";
import type { ProjectMetadata } from "../../workspace/projectTypes";
import { BrandLogo } from "../BrandLogo";

type TopBarProps = {
  currentProject: ProjectMetadata | null;
  onAccessModeChange: (accessMode: AppSettings["accessMode"]) => void;
  settings: AppSettings;
};

export function TopBar({ currentProject, onAccessModeChange, settings }: TopBarProps) {
  const statusItems = [
    ["Current Project", currentProject?.name ?? "None"],
    ["Provider", settings.modelProvider.providerType],
    ["Model", settings.modelProvider.defaultModel.trim() || "Not Selected"],
    ["Runtime Mode", settings.runtimeMode],
  ] as const;

  return (
    <header className="sticky top-0 z-10 border-b border-slate-800/80 bg-slate-950/90 px-4 py-3 backdrop-blur lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BrandLogo className="h-10 w-10 shadow-lg shadow-cyan-950/30" />
          <div>
            <h1 className="text-base font-semibold leading-tight text-white">SKP</h1>
            <p className="text-xs text-slate-500">Windows desktop foundation</p>
          </div>
        </div>
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 xl:w-auto xl:grid-cols-5">
          {statusItems.map(([label, value]) => (
            <div
              key={label}
              className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2"
            >
              <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-0.5 text-sm font-medium text-slate-100">{value}</p>
            </div>
          ))}
          <label className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
            <span className="text-[11px] uppercase tracking-wide text-slate-500">
              Access Mode
            </span>
            <select
              className="mt-0.5 w-full bg-transparent text-sm font-medium text-slate-100 outline-none"
              value={settings.accessMode}
              onChange={(event) =>
                onAccessModeChange(event.target.value as AppSettings["accessMode"])
              }
            >
              {accessModes.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </header>
  );
}
