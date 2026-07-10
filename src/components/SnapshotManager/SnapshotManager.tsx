import type { SnapshotMetadata } from "../../types/snapshotTypes";

type SnapshotManagerProps = {
  content: string;
  filter: string;
  isBusy: boolean;
  selectedSnapshotId: string | null;
  snapshots: SnapshotMetadata[];
  onFilterChange: (filter: string) => void;
  onRestore: (snapshotId: string) => void;
  onView: (snapshotId: string) => void;
};

export function SnapshotManager({
  content,
  filter,
  isBusy,
  selectedSnapshotId,
  snapshots,
  onFilterChange,
  onRestore,
  onView,
}: SnapshotManagerProps) {
  const filtered = snapshots.filter((snapshot) =>
    [snapshot.id, snapshot.action, snapshot.filePath]
      .join(" ")
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[24rem_1fr]">
      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
        <input
          className="field"
          placeholder="Filter snapshots"
          value={filter}
          onChange={(event) => onFilterChange(event.target.value)}
        />
        <div className="mt-4 space-y-2">
          {filtered.map((snapshot) => (
            <article
              className={`rounded-lg border p-3 ${
                snapshot.id === selectedSnapshotId
                  ? "border-cyan-400/40 bg-cyan-400/10"
                  : "border-slate-800 bg-slate-950/50"
              }`}
              key={snapshot.id}
            >
              <button
                className="focus-ring block w-full text-left"
                type="button"
                onClick={() => onView(snapshot.id)}
              >
                <span className="block text-sm font-semibold text-white">
                  {snapshot.filePath}
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  {snapshot.action} · {formatTimestamp(snapshot.timestamp)}
                </span>
              </button>
              <button
                className="focus-ring mt-3 rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
                disabled={isBusy}
                type="button"
                onClick={() => onRestore(snapshot.id)}
              >
                Restore Snapshot
              </button>
            </article>
          ))}
          {filtered.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-sm text-slate-500">
              No snapshots found.
            </p>
          ) : null}
        </div>
      </section>
      <section className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
        <h3 className="text-sm font-semibold text-white">Changed file snapshot</h3>
        <pre className="mt-4 max-h-[36rem] overflow-auto whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-950 p-4 text-sm leading-6 text-slate-300">
          {content || "Select a snapshot to view the saved original content."}
        </pre>
      </section>
    </div>
  );
}

function formatTimestamp(value: string) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return "Unknown";
  }
  const millis = value.length > 13 ? Math.floor(numeric / 1_000_000) : numeric * 1000;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(millis));
}

