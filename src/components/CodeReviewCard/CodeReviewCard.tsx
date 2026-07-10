import type { CodeReviewRecord } from "../../types/codeReviewTypes";

type CodeReviewCardProps = {
  review: CodeReviewRecord;
  selected: boolean;
  onSelect: (review: CodeReviewRecord) => void;
};

export function CodeReviewCard({ onSelect, review, selected }: CodeReviewCardProps) {
  return (
    <button
      className={`w-full rounded-lg border p-3 text-left transition ${
        selected ? "border-cyan-400/50 bg-cyan-400/10" : "border-slate-800 bg-slate-950/50 hover:border-slate-700"
      }`}
      type="button"
      onClick={() => onSelect(review)}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-white">{review.filePath}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs ${statusClass(review.status)}`}>
          {review.status}
        </span>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {review.actionType} / task {review.taskId ?? "none"} / chat {review.chatId ?? "none"}
      </p>
    </button>
  );
}

function statusClass(status: CodeReviewRecord["status"]) {
  if (status === "pending") {
    return "bg-amber-400/10 text-amber-200";
  }
  if (status === "accepted") {
    return "bg-emerald-400/10 text-emerald-200";
  }
  if (status === "rejected") {
    return "bg-rose-400/10 text-rose-200";
  }
  return "bg-slate-800 text-slate-300";
}
