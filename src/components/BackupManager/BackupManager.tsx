import type { BackupMetadata } from "../../types/snapshotTypes";

type BackupManagerProps = {
  backups: BackupMetadata[];
  isBusy: boolean;
  onDelete: (backupId: string) => void;
  onRestore: (backupId: string) => void;
};

export function BackupManager({
  backups,
  isBusy,
  onDelete,
  onRestore,
}: BackupManagerProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <div className="grid gap-3">
        {backups.map((backup) => (
          <article
            className="rounded-lg border border-slate-800 bg-slate-950/50 p-4"
            key={backup.id}
          >
            <h3 className="text-sm font-semibold text-white">{backup.filePath}</h3>
            <p className="mt-1 text-xs text-slate-500">
              {backup.action} · {formatTimestamp(backup.timestamp)}
            </p>
            <p className="mt-2 break-all text-xs text-slate-500">{backup.backupPath}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                className="focus-ring rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
                disabled={isBusy}
                type="button"
                onClick={() => onRestore(backup.id)}
              >
                Restore Backup
              </button>
              <button
                className="focus-ring rounded-md border border-rose-400/30 px-3 py-1.5 text-xs text-rose-200 transition hover:bg-rose-400/10 disabled:opacity-50"
                disabled={isBusy}
                type="button"
                onClick={() => onDelete(backup.id)}
              >
                Delete Backup
              </button>
            </div>
          </article>
        ))}
        {backups.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-800 p-8 text-center text-sm text-slate-500">
            No pending backups.
          </p>
        ) : null}
      </div>
    </section>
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
