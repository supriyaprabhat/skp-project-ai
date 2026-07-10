import type { CodeReviewRecord } from "../../types/codeReviewTypes";
import { DiffPreview } from "../DiffPreview/DiffPreview";

type CodeReviewPanelProps = {
  isBusy: boolean;
  review: CodeReviewRecord | null;
  onAccept: (review: CodeReviewRecord) => void;
  onOpenVsCode: (review: CodeReviewRecord) => void;
  onReject: (review: CodeReviewRecord) => void;
  onRestore: (review: CodeReviewRecord) => void;
  onViewSnapshot: (review: CodeReviewRecord) => void;
};

export function CodeReviewPanel({
  isBusy,
  onAccept,
  onOpenVsCode,
  onReject,
  onRestore,
  onViewSnapshot,
  review,
}: CodeReviewPanelProps) {
  if (!review) {
    return (
      <section className="rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-500">
        Select a review to inspect changes.
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-cyan-300">Code Change Review</p>
          <h3 className="mt-1 break-words text-lg font-semibold text-white">{review.filePath}</h3>
          <p className="mt-1 text-sm text-slate-400">
            {review.actionType} / {review.status} / snapshot {review.snapshotId ?? "none"} / backup {review.backupId ?? "none"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {review.status === "pending" ? (
            <button className="btn-primary" disabled={isBusy} type="button" onClick={() => onAccept(review)}>
              Accept Change
            </button>
          ) : null}
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={() => onReject(review)}>
            Reject Change
          </button>
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={() => onRestore(review)}>
            Restore from Backup
          </button>
          <button className="btn-secondary" type="button" onClick={() => onOpenVsCode(review)}>
            Open in VS Code
          </button>
          <button className="btn-secondary" disabled={!review.snapshotId} type="button" onClick={() => onViewSnapshot(review)}>
            View Snapshot
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Preview title="Before" value={review.beforePreview} />
        <Preview title="After" value={review.afterPreview} />
      </div>
      <DiffPreview before={review.beforeContent || review.beforePreview} after={review.afterContent || review.afterPreview} />
      <div className="grid gap-3 text-sm md:grid-cols-3">
        <Info label="Related task" value={review.taskId ?? "None"} />
        <Info label="Related chat" value={review.chatId ?? "None"} />
        <Info label="Agent" value={review.agentId ?? "None"} />
      </div>
    </section>
  );
}

function Preview({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{title}</p>
      <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs leading-5 text-slate-300">
        {value || "Empty"}
      </pre>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 break-words text-slate-200">{value}</p>
    </div>
  );
}
