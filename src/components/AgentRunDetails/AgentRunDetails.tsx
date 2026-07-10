import type { AgentWorkflowRun } from "../../types/orchestrationTypes";

export function AgentRunDetails({ run }: { run: AgentWorkflowRun | null }) {
  if (!run) {
    return (
      <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/40 p-4 text-sm text-slate-500">
        Start a multi-agent workflow to see collaboration details.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Info label="Status" value={run.status} />
        <Info label="Active agent" value={run.activeAgent ?? "None"} />
        <Info label="Completed agents" value={String(run.completedAgents.length)} />
      </div>
      {run.finalSummary ? (
        <pre className="mt-4 whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-sm leading-6 text-slate-300">
          {run.finalSummary}
        </pre>
      ) : null}
      {run.logPath ? (
        <p className="mt-3 break-all text-xs text-slate-500">Log: {run.logPath}</p>
      ) : null}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}
