import type { DocumentationHealth } from "../../types/documentationTypes";

type DocumentationHealthCardProps = {
  health: DocumentationHealth;
};

export function DocumentationHealthCard({ health }: DocumentationHealthCardProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Documentation Health</h3>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Info label="Health" value={health.documentationHealth} />
        <Info label="Missing docs" value={String(health.missingDocs.length)} />
        <Info label="Last updated" value={formatTimestamp(health.lastUpdatedAt)} />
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

function formatTimestamp(value: string | null) {
  if (!value) {
    return "Never";
  }
  return new Date(Number(value) * 1000).toLocaleString();
}
