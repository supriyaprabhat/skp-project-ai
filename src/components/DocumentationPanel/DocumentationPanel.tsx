import { RefreshCw } from "lucide-react";
import type { DocumentationHealth } from "../../types/documentationTypes";
import { documentationActions } from "../../types/documentationTypes";
import { DocumentationHealthCard } from "../DocumentationHealthCard/DocumentationHealthCard";

type DocumentationPanelProps = {
  health: DocumentationHealth;
  isBusy: boolean;
  onGenerate: (targetPath: string) => void;
  onRescan: () => void;
};

export function DocumentationPanel({
  health,
  isBusy,
  onGenerate,
  onRescan,
}: DocumentationPanelProps) {
  return (
    <div className="space-y-5">
      <DocumentationHealthCard health={health} />
      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-white">Documentation Actions</h3>
          <button className="btn-secondary inline-flex items-center gap-2" disabled={isBusy} type="button" onClick={onRescan}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Rescan Documentation
          </button>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {documentationActions.map((action) => (
            <button
              className="focus-ring rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-3 text-left text-sm text-slate-200 transition hover:border-cyan-400/40 hover:bg-cyan-400/10"
              disabled={isBusy}
              key={action.targetPath}
              type="button"
              onClick={() => onGenerate(action.targetPath)}
            >
              <span className="block font-semibold text-white">{action.label}</span>
              <span className="mt-1 block text-xs text-slate-500">{action.targetPath}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Documentation Status</h3>
        <div className="mt-4 overflow-hidden rounded-lg border border-slate-800">
          {health.files.map((file) => (
            <div className="grid gap-3 border-b border-slate-800 p-3 text-sm last:border-b-0 lg:grid-cols-[1fr_8rem_1fr]" key={file.path}>
              <div>
                <p className="font-semibold text-white">{file.label}</p>
                <p className="text-xs text-slate-500">{file.path}</p>
              </div>
              <span className={statusClass(file.status)}>{file.status}</span>
              <p className="text-slate-400">{file.suggestedUpdate}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Suggested Updates</h3>
        {health.suggestedUpdates.length ? (
          <ul className="mt-3 space-y-2 text-sm text-slate-400">
            {health.suggestedUpdates.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-slate-500">No documentation updates suggested.</p>
        )}
      </section>
    </div>
  );
}

function statusClass(status: string) {
  if (status === "missing") {
    return "rounded-full bg-rose-400/10 px-3 py-1 text-center text-xs font-medium text-rose-100";
  }
  if (status === "outdated") {
    return "rounded-full bg-amber-400/10 px-3 py-1 text-center text-xs font-medium text-amber-100";
  }
  return "rounded-full bg-emerald-400/10 px-3 py-1 text-center text-xs font-medium text-emerald-100";
}
