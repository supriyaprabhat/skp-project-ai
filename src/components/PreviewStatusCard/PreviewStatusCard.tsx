import type { PreviewSettings } from "../../types/previewTypes";

type PreviewStatusCardProps = {
  devCommand: string;
  settings: PreviewSettings;
};

export function PreviewStatusCard({ devCommand, settings }: PreviewStatusCardProps) {
  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <InfoTile label="Preview URL" value={settings.previewUrl ?? "Not configured"} />
      <InfoTile label="Preview status" value={statusLabel(settings.status)} />
      <InfoTile label="Detected dev command" value={devCommand || "Not detected"} />
    </section>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 break-words text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}

function statusLabel(status: PreviewSettings["status"]) {
  return status.replace("_", " ");
}
