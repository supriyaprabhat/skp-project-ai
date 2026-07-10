import type { ControlledCommandResult } from "../../types/commandTypes";

export function CommandLogViewer({ result }: { result: ControlledCommandResult | null }) {
  if (!result) {
    return null;
  }
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-white">Latest Command Log</h3>
        <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
          {result.status}
        </span>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <OutputBlock label="stdout" lines={result.stdout} />
        <OutputBlock label="stderr" lines={result.stderr} />
      </div>
      <p className="mt-4 break-words text-xs text-slate-500">
        Log: {result.logPath ?? "Not saved"}
      </p>
      {result.errorMessage ? (
        <p className="mt-2 text-sm text-rose-200">{result.errorMessage}</p>
      ) : null}
    </section>
  );
}

function OutputBlock({ label, lines }: { label: string; lines: string[] }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <pre className="mt-2 max-h-80 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200">
        {lines.slice(-200).join("\n") || "No output."}
      </pre>
    </div>
  );
}
