import { FolderOpen, Plus, RotateCcw } from "lucide-react";
import type { ProjectMetadata } from "../workspace/projectTypes";

type ProjectsPageProps = {
  currentProject: ProjectMetadata | null;
  isBusy: boolean;
  message: { type: "success" | "error"; text: string } | null;
  onCreateProject: () => void;
  onOpenProject: () => void;
  onOpenRecentProject: (project: ProjectMetadata) => void;
  onOpenHelp: () => void;
  recentProjects: ProjectMetadata[];
};

export function ProjectsPage({
  currentProject,
  isBusy,
  message,
  onCreateProject,
  onOpenProject,
  onOpenRecentProject,
  onOpenHelp,
  recentProjects,
}: ProjectsPageProps) {
  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Phase 3</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Projects
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Open or create a local project folder and initialize SKP metadata without
            enabling chat, agents, terminal, Git, templates, or file editing.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" type="button" onClick={onOpenHelp}>
            [?] How Projects Work
          </button>
          <button
            className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isBusy}
            type="button"
            onClick={onOpenProject}
          >
            <FolderOpen aria-hidden="true" className="h-4 w-4" />
            Open Existing Project
          </button>
          <button
            className="focus-ring inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isBusy}
            type="button"
            onClick={onCreateProject}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Create New Project
          </button>
        </div>
      </div>

      {message ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : "border-rose-400/30 bg-rose-400/10 text-rose-100"
          }`}
          role="status"
        >
          {message.text}
        </div>
      ) : null}

      <CurrentProjectCard project={currentProject} />

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-semibold text-white">Recent Projects</h3>
          <span className="text-sm text-slate-500">{recentProjects.length} saved</span>
        </div>
        {recentProjects.length > 0 ? (
          <div className="mt-5 space-y-3">
            {recentProjects.map((project) => (
              <button
                key={project.path}
                className="focus-ring flex w-full items-center justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/50 p-4 text-left transition hover:border-cyan-400/40"
                disabled={isBusy}
                type="button"
                onClick={() => onOpenRecentProject(project)}
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-100">{project.name}</p>
                  <p className="mt-1 truncate text-sm text-slate-500">{project.path}</p>
                </div>
                <div className="hidden shrink-0 text-right text-sm text-slate-500 sm:block">
                  <p>Last opened</p>
                  <p className="text-slate-300">{formatTimestamp(project.lastOpenedAt)}</p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-lg border border-dashed border-slate-800 p-8 text-center">
            <RotateCcw aria-hidden="true" className="mx-auto h-6 w-6 text-slate-600" />
            <p className="mt-3 text-sm text-slate-400">
              Recent projects will appear after you open or create one.
            </p>
          </div>
        )}
      </section>
    </section>
  );
}

function CurrentProjectCard({ project }: { project: ProjectMetadata | null }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Current Project</h3>
      {project ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <InfoTile label="Project name" value={project.name} />
          <InfoTile label="Project path" value={project.path} />
          <InfoTile label="Created/opened time" value={formatTimestamp(project.openedAt)} />
          <InfoTile label="Last opened time" value={formatTimestamp(project.lastOpenedAt)} />
        </div>
      ) : (
        <div className="mt-5 rounded-lg border border-dashed border-slate-800 p-8 text-center">
          <p className="text-sm text-slate-400">No project selected.</p>
        </div>
      )}
    </section>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 break-words text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}

function formatTimestamp(value: string) {
  const seconds = Number(value);

  if (!Number.isFinite(seconds) || seconds <= 0) {
    return value || "Unknown";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(seconds * 1000));
}
