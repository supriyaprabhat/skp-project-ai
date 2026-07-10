import type { ControlledCommandResult } from "../../types/commandTypes";

export function RunningProcessesPanel({
  processes,
}: {
  processes: ControlledCommandResult[];
}) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Recent Processes</h3>
      {processes.length > 0 ? (
        <div className="mt-4 space-y-2">
          {processes.map((process) => (
            <div
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm"
              key={process.id}
            >
              <span className="truncate text-slate-200">{process.id}</span>
              <span className="shrink-0 text-slate-400">{process.status}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500">No recent command processes.</p>
      )}
    </section>
  );
}
