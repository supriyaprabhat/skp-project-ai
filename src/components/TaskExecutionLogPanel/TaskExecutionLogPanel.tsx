import { ToolActivityCard } from "../ToolActivityCard/ToolActivityCard";
import type { TaskExecutionLogEntry, TaskExecutionResult } from "../../types/taskExecutionTypes";
import type { ToolActivity } from "../../types/toolTypes";

type TaskExecutionLogPanelProps = {
  activities: ToolActivity[];
  entries: TaskExecutionLogEntry[];
  result: TaskExecutionResult | null;
};

export function TaskExecutionLogPanel({
  activities,
  entries,
  result,
}: TaskExecutionLogPanelProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <p className="text-xs uppercase tracking-wide text-cyan-300">Agent Execution Log</p>
      <div className="mt-3 max-h-72 overflow-auto rounded-lg">
        <ToolActivityCard activities={activities} />
      </div>
      <div className="mt-4 max-h-56 space-y-2 overflow-auto rounded-lg border border-slate-800 bg-slate-950/60 p-3">
        {entries.length === 0 ? (
          <p className="text-sm text-slate-500">No execution events yet.</p>
        ) : (
          entries.map((entry, index) => (
            <div className="text-sm text-slate-300" key={`${entry.timestamp}-${index}`}>
              <span className="font-mono text-xs text-slate-500">{entry.type}</span>{" "}
              {entry.message}
            </div>
          ))
        )}
      </div>
      {result ? (
        <div className="mt-4 max-h-80 overflow-auto rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm text-slate-300">
          <p className="font-semibold text-white">Final result: {result.status}</p>
          <p className="mt-2 whitespace-pre-wrap">{result.finalResult}</p>
          {result.logPath ? <p className="mt-2 text-xs text-slate-500">Log: {result.logPath}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
