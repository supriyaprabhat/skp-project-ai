import type { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import type { NavigationItem } from "./navigation";
import type { AppSettings } from "../../settings/appSettings";
import type { ProjectMetadata } from "../../workspace/projectTypes";

type AppShellProps = {
  activePage: NavigationItem;
  children: ReactNode;
  currentProject: ProjectMetadata | null;
  onAccessModeChange: (accessMode: AppSettings["accessMode"]) => void;
  onPageChange: (page: NavigationItem) => void;
  settings: AppSettings;
};

export function AppShell({
  activePage,
  children,
  currentProject,
  onAccessModeChange,
  onPageChange,
  settings,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="flex min-h-screen">
        <Sidebar activePage={activePage} onPageChange={onPageChange} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            currentProject={currentProject}
            settings={settings}
            onAccessModeChange={onAccessModeChange}
          />
          <main className="min-w-0 flex-1 overflow-auto px-5 py-5 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
