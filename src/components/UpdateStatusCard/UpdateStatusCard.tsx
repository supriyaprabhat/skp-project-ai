import type { UpdateState } from "../../types/updateTypes";

type UpdateStatusCardProps = {
  state: UpdateState;
};

export function UpdateStatusCard({ state }: UpdateStatusCardProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Update Status</h3>
      <div className="mt-4 grid gap-4 lg:grid-cols-4">
        <Info label="Current app version" value={state.currentVersion} />
        <Info label="Latest available" value={state.latestAvailableVersion ?? "Unknown"} />
        <Info label="Update status" value={statusLabel(state)} />
        <Info label="Last checked" value={formatTimestamp(state.lastCheckedAt)} />
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 break-words text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}

function statusLabel(state: UpdateState) {
  if (state.updateAvailable) {
    return "Update available";
  }
  if (state.status === "failed") {
    return "Check failed";
  }
  if (state.status === "skipped") {
    return "Version skipped";
  }
  if (state.status === "current") {
    return "Up to date";
  }
  return "Not checked";
}

function formatTimestamp(value: string | null) {
  if (!value) {
    return "Never";
  }
  return new Date(Number(value) * 1000).toLocaleString();
}
