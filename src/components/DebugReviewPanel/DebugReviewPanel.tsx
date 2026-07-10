import { ExternalLink } from "lucide-react";
import type { DebugAnalysis, DebugReport } from "../../types/debugTypes";
import { CreateDebugTaskButton } from "../CreateDebugTaskButton/CreateDebugTaskButton";

type DebugReviewPanelProps = {
  analysis: DebugAnalysis;
  disabled?: boolean;
  report: DebugReport | null;
  onApproveFix: () => void;
  onCreateTask: () => void;
  onOpenFiles: () => void;
  onRejectFix: () => void;
};

export function DebugReviewPanel({
  analysis,
  disabled,
  report,
  onApproveFix,
  onCreateTask,
  onOpenFiles,
  onRejectFix,
}: DebugReviewPanelProps) {
  return (
    <div className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/10 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-amber-200">Debug Review</p>
          <h3 className="mt-1 text-lg font-semibold text-white">{analysis.summary}</h3>
          <p className="mt-2 text-sm text-slate-300">{analysis.likelyCause}</p>
          {report ? (
            <p className="mt-2 text-xs text-slate-500">
              Report {report.id} / status {report.status}
            </p>
          ) : null}
        </div>
        <span className={riskClass(analysis.riskLevel)}>Risk: {analysis.riskLevel}</span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Panel title="Related files" empty="No related files detected." items={analysis.relatedFiles} />
        <Panel title="Proposed fix steps" empty="No fix steps proposed." items={analysis.proposedFixSteps} />
      </div>

      <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/50 p-3">
        <p className="text-sm font-semibold text-slate-200">Proposed file changes</p>
        {analysis.proposedFileChanges.length ? (
          <div className="mt-3 space-y-3">
            {analysis.proposedFileChanges.map((change) => (
              <div key={`${change.actionType}-${change.path}`} className="rounded-lg border border-slate-800 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                    {change.actionType}
                  </span>
                  <span className="break-all text-sm font-medium text-white">{change.path}</span>
                </div>
                <p className="mt-2 text-xs text-slate-500">{change.explanation}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-500">No file changes prepared yet.</p>
        )}
      </div>

      <p className="mt-4 text-sm text-slate-300">{analysis.proposedFix}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" disabled={disabled} type="button" onClick={onApproveFix}>
          Approve Fix
        </button>
        <button className="btn-secondary" disabled={disabled} type="button" onClick={onRejectFix}>
          Reject Fix
        </button>
        <CreateDebugTaskButton disabled={disabled} onClick={onCreateTask} />
        <button
          className="btn-secondary inline-flex items-center gap-2"
          disabled={disabled || analysis.relatedFiles.length === 0}
          type="button"
          onClick={onOpenFiles}
        >
          <ExternalLink aria-hidden="true" className="h-4 w-4" />
          Open Related Files in VS Code
        </button>
      </div>
    </div>
  );
}

function Panel({ empty, items, title }: { empty: string; items: string[]; title: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
      <p className="text-sm font-semibold text-slate-200">{title}</p>
      {items.length ? (
        <ul className="mt-2 space-y-1 text-sm text-slate-400">
          {items.map((item) => (
            <li key={item} className="break-words">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-500">{empty}</p>
      )}
    </div>
  );
}

function riskClass(risk: string) {
  if (risk === "High") {
    return "rounded-full border border-rose-400/40 bg-rose-400/10 px-3 py-1 text-xs font-medium text-rose-100";
  }
  if (risk === "Low") {
    return "rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-100";
  }
  return "rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-100";
}
