import { Code2, FolderOpen, Terminal } from "lucide-react";
import type { VsCodeIntegrationState } from "../../types/vscodeTypes";

type VSCodePanelProps = {
  currentProjectName: string;
  isBusy: boolean;
  savedCliPath: string;
  state: VsCodeIntegrationState | null;
  onBrowseCli: () => void;
  onOpenFile: (filePath: string) => void;
  onOpenProject: () => void;
  onOpenTerminal: () => void;
  onTestCli: () => void;
};

export function VSCodePanel({
  currentProjectName,
  isBusy,
  savedCliPath,
  state,
  onBrowseCli,
  onOpenFile,
  onOpenProject,
  onOpenTerminal,
  onTestCli,
}: VSCodePanelProps) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <p className="text-xs uppercase tracking-wide text-slate-500">Current project</p>
        <h3 className="mt-2 text-2xl font-semibold text-white">{currentProjectName}</h3>
        <p className="mt-2 break-all text-sm text-slate-400">
          {state?.projectPath ?? "No project path loaded."}
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            className="focus-ring inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isBusy || !state?.status.isAvailable}
            type="button"
            onClick={onOpenProject}
          >
            <FolderOpen aria-hidden="true" className="h-4 w-4" />
            Open Project
          </button>
          <button
            className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isBusy || !state?.status.isAvailable}
            type="button"
            onClick={onOpenTerminal}
          >
            <Terminal aria-hidden="true" className="h-4 w-4" />
            Open Terminal in VS Code
          </button>
        </div>

        <div className="mt-6 rounded-lg border border-slate-800 bg-slate-950/50 p-4">
          <p className="text-sm font-semibold text-white">Terminal helper</p>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            SKP requests VS Code with <code>code -r "&lt;projectPath&gt;"</code>.
            If the integrated terminal does not focus automatically, open it manually
            in VS Code with <code>Ctrl+`</code>.
          </p>
        </div>
      </section>

      <aside className="space-y-5">
        <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">CLI status</p>
          <p
            className={`mt-2 text-sm font-semibold ${
              state?.status.isAvailable ? "text-emerald-300" : "text-amber-300"
            }`}
          >
            {state?.status.isAvailable ? state.status.detectionSource : "Not found"}
          </p>
          {state?.status.version ? (
            <p className="mt-2 text-xs text-slate-400">Version: {state.status.version}</p>
          ) : null}
          <p className="mt-2 break-all text-xs text-slate-500">
            Detected path: {state?.status.cliPath ?? "None"}
          </p>
          <p className="mt-2 break-all text-xs text-slate-500">
            Saved path: {savedCliPath || "None"}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              className="btn-secondary"
              disabled={isBusy}
              type="button"
              onClick={onBrowseCli}
            >
              Browse for VS Code CLI
            </button>
            <button
              className="btn-secondary"
              disabled={isBusy}
              type="button"
              onClick={onTestCli}
            >
              Test VS Code CLI
            </button>
          </div>
          {!state?.status.isAvailable ? (
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-amber-100">
              {(state?.status.setupInstructions ?? []).map((instruction) => (
                <li key={instruction}>{instruction}</li>
              ))}
            </ol>
          ) : null}
        </section>

        <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
          <p className="text-sm font-semibold text-white">Recently opened files</p>
          <div className="mt-3 space-y-2">
            {state?.recentFiles.length ? (
              state.recentFiles.map((filePath) => (
                <button
                  className="focus-ring flex w-full items-center gap-2 rounded-md border border-slate-800 bg-slate-950/50 px-3 py-2 text-left text-sm text-slate-300 transition hover:bg-slate-900"
                  key={filePath}
                  type="button"
                  onClick={() => onOpenFile(filePath)}
                >
                  <Code2 aria-hidden="true" className="h-4 w-4 text-slate-500" />
                  <span className="truncate">{filePath}</span>
                </button>
              ))
            ) : (
              <p className="rounded-lg border border-dashed border-slate-800 p-4 text-sm text-slate-500">
                No files opened yet.
              </p>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
