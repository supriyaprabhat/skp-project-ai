import type { EnvironmentReport } from "../../environment/environmentTypes";
import type { PerformanceMetrics } from "../../types/performanceTypes";
import { StorageUsageCard } from "../StorageUsageCard/StorageUsageCard";

type PerformanceDashboardProps = {
  environmentReport: EnvironmentReport | null;
  metrics: PerformanceMetrics;
};

export function PerformanceDashboard({
  environmentReport,
  metrics,
}: PerformanceDashboardProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Performance</h3>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Info label="Project file count" value={String(metrics.projectFileCount)} />
        <Info
          label="Scan time"
          value={environmentReport ? `${environmentReport.scanDurationMs} ms` : "Unknown"}
        />
        <Info
          label="Memory usage"
          value={metrics.memoryUsageBytes ? formatBytes(metrics.memoryUsageBytes) : "Unavailable"}
        />
        <StorageUsageCard label="Snapshot storage" bytes={metrics.snapshotStorageBytes} />
        <StorageUsageCard label="Backup storage" bytes={metrics.backupStorageBytes} />
        <Info label="Timeline events" value={String(metrics.timelineEventCount)} />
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

function formatBytes(value: number) {
  if (value < 1024) {
    return `${value} B`;
  }
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}
