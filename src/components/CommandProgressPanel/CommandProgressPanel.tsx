import type { ControlledCommandResult } from "../../types/commandTypes";

export function CommandProgressPanel({
  isRunning,
  result,
}: {
  isRunning: boolean;
  result: ControlledCommandResult | null;
}) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Command Progress</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <InfoTile label="Status" value={isRunning ? "running" : result?.status ?? "idle"} />
        <InfoTile label="Exit code" value={String(result?.exitCode ?? "none")} />
        <InfoTile label="Completed" value={result?.completedAt ?? "not yet"} />
      </div>
    </section>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-100">{value}</p>
    </div>
  );
}
