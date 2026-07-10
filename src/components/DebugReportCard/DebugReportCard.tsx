import type { DebugReport } from "../../types/debugTypes";

type DebugReportCardProps = {
  report: DebugReport;
};

export function DebugReportCard({ report }: DebugReportCardProps) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-white">{report.summary}</p>
        <span className="rounded-full border border-slate-700 px-2 py-0.5 text-xs text-slate-300">
          {report.status}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-xs text-slate-500">{report.likelyCause}</p>
      <p className="mt-2 text-xs text-slate-500">
        Files: {report.relatedFiles.length ? report.relatedFiles.join(", ") : "None detected"}
      </p>
    </div>
  );
}
