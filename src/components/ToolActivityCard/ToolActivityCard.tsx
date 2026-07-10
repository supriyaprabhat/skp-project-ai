import type { ToolActivity } from "../../types/toolTypes";

export function ToolActivityCard({ activities }: { activities: ToolActivity[] }) {
  if (activities.length === 0) {
    return null;
  }

  return (
    <section className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Tool Activity
      </p>
      {activities.map((activity) => (
        <article
          className="rounded-md border border-slate-800 bg-slate-900/70 p-3 text-xs"
          key={activity.id}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white">{activity.tool}</span>
            <span className={statusClass(activity.status)}>{activity.status}</span>
          </div>
          <p className="mt-2 text-slate-400">{activity.inputSummary}</p>
          {activity.resultSummary ? (
            <p className="mt-2 line-clamp-3 text-slate-500">{activity.resultSummary}</p>
          ) : null}
          {activity.error ? <p className="mt-2 text-rose-300">{activity.error}</p> : null}
        </article>
      ))}
    </section>
  );
}

function statusClass(status: ToolActivity["status"]) {
  if (status === "completed" || status === "approved") {
    return "text-emerald-300";
  }
  if (status === "failed" || status === "rejected") {
    return "text-rose-300";
  }
  return "text-amber-300";
}

