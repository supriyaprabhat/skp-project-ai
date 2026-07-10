import type { AppSettings } from "../../settings/appSettings";

type PerformanceSettingsPanelProps = {
  settings: AppSettings["performance"];
};

export function PerformanceSettingsPanel({ settings }: PerformanceSettingsPanelProps) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4 text-sm text-slate-400">
      Scan depth {settings.maxScanDepth}, file limit {settings.maxFilesToScan}, chat context{" "}
      {settings.chatContextLimit}, timeline page size {settings.timelinePageSize}, retention{" "}
      {settings.snapshotRetentionDays} days. Caching is{" "}
      {settings.enableCaching ? "enabled" : "disabled"}.
    </div>
  );
}
