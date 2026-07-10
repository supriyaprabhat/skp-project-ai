import type { NavigationItem } from "../components/layout/navigation";
import type { AppSettings } from "../settings/appSettings";
import type { ProjectMetadata } from "../workspace/projectTypes";

const pageCopy: Record<NavigationItem, string> = {
  Dashboard: "A clean starting point for project status and workspace activity.",
  Projects: "Project management will be introduced in a later phase.",
  Files: "Browse project files from the Files page after opening a project.",
  Memory: "Project memory is available from the Memory page after opening a project.",
  Chat: "Chat is reserved for a future phase and is intentionally inactive.",
  Agents: "Agent functionality is out of scope for this foundation phase.",
  "Task Board": "Task planning will be connected after the core app shell is stable.",
  Documentation: "Documentation Manager is available after opening a project.",
  Updates: "Update Manager is available after opening a project.",
  Git: "Git Manager is available after opening a project.",
  Preview: "Browser Preview is available after opening a project.",
  Docker: "Docker Sandbox Manager is available after opening a project.",
  Voice: "Voice Manager is available after opening a project.",
  "VS Code": "VS Code integration is available after opening a project.",
  Bootstrap: "Project Bootstrap creates real framework projects through official initializers.",
  "Project Setup": "Project Setup verifies environment, database, dependencies, and readiness.",
  Commands: "Controlled Command Runner executes approved structured commands.",
  Security: "Security Center reviews workspace, command, model, plugin, and protected-file safeguards.",
  Benchmarks: "Benchmark Center evaluates SKP agent behavior across repeatable development projects.",
  Logs: "App logs show local SKP activity and errors.",
  Help: "Help Center explains every SKP module and workflow.",
  Snapshots: "Snapshot management is available after opening a project.",
  Backups: "Backup recovery is available after opening a project.",
  Reviews: "Code change reviews are available after opening a project.",
  Templates: "Template Manager is available from the Templates page.",
  Plugins: "Plugin Manager is available after opening a project.",
  About: "Release information, diagnostics, and RC feedback actions.",
  Settings: "Application preferences will be added after the foundation is verified.",
};

export function PlaceholderPage({
  page,
  currentProject,
  settings,
}: {
  page: NavigationItem;
  currentProject: ProjectMetadata | null;
  settings: AppSettings;
}) {
  return (
    <section className="mx-auto flex min-h-[calc(100vh-8rem)] w-full max-w-6xl items-center">
      <div className="w-full rounded-lg border border-slate-800 bg-slate-900/50 p-6 shadow-2xl shadow-black/20 lg:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-cyan-300">Foundation Phase</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
              {page}
            </h2>
          </div>
          <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-100">
            Placeholder
          </span>
        </div>
        <p className="max-w-2xl text-base leading-7 text-slate-300">{pageCopy[page]}</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <InfoTile label="Current Project" value={currentProject?.name ?? "None"} />
          <InfoTile
            label="Model"
            value={settings.modelProvider.defaultModel || "Not Selected"}
          />
          <InfoTile label="Access Mode" value={settings.accessMode} />
        </div>
      </div>
    </section>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}
