import type { AppLogEntry } from "../../types/appLogTypes";

type AppLogsPanelProps = {
  logs: AppLogEntry[];
  onClear: () => void;
};

export function AppLogsPanel({ logs, onClear }: AppLogsPanelProps) {
  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-cyan-300">App Logs</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">Activity Log</h2>
          <p className="mt-2 text-sm text-slate-400">
            Local app events for startup, settings, projects, agents, tasks, tools, and errors.
          </p>
        </div>
        <button className="btn-secondary" type="button" onClick={onClear}>
          Clear Logs
        </button>
      </div>
      {logs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
          No app logs yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900/40">
          {logs.map((log) => (
            <div className="grid gap-2 border-b border-slate-800 p-4 text-sm last:border-b-0 lg:grid-cols-[10rem_10rem_1fr]" key={log.id}>
              <span className="text-slate-500">{formatTimestamp(log.timestamp)}</span>
              <span className={levelClass(log.level)}>{log.type}</span>
              <span className="text-slate-300">{log.message}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function formatTimestamp(value: string) {
  return new Date(Number(value) * 1000).toLocaleString();
}

function levelClass(level: AppLogEntry["level"]) {
  if (level === "error") {
    return "text-rose-300";
  }
  if (level === "success") {
    return "text-emerald-300";
  }
  if (level === "warning") {
    return "text-amber-300";
  }
  return "text-cyan-300";
}
