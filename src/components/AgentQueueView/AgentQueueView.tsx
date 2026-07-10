import type { AgentQueueItem } from "../../types/orchestrationTypes";

export function AgentQueueView({ queue }: { queue: AgentQueueItem[] }) {
  if (queue.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/40 p-4 text-sm text-slate-500">
        No agents queued.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {queue.map((item) => (
        <div
          className="rounded-lg border border-slate-800 bg-slate-950/50 p-3"
          key={item.id}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-100">{item.agentName}</p>
            <span className={`rounded-full px-2 py-1 text-xs ${statusClass(item.status)}`}>
              {item.status}
            </span>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-400">{item.instruction}</p>
          {item.message ? (
            <p className="mt-2 line-clamp-3 text-xs text-slate-500">{item.message}</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function statusClass(status: AgentQueueItem["status"]) {
  if (status === "Completed") {
    return "bg-emerald-400/10 text-emerald-200";
  }
  if (status === "Running") {
    return "bg-cyan-400/10 text-cyan-200";
  }
  if (status === "Waiting Approval") {
    return "bg-amber-400/10 text-amber-200";
  }
  if (status === "Failed") {
    return "bg-rose-400/10 text-rose-200";
  }
  return "bg-slate-800 text-slate-300";
}
