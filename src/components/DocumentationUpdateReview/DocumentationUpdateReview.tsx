import type { DocumentationDraft } from "../../types/documentationTypes";

type DocumentationUpdateReviewProps = {
  draft: DocumentationDraft;
  isBusy: boolean;
  onApprove: () => void;
  onCancel: () => void;
  onContentChange: (content: string) => void;
};

export function DocumentationUpdateReview({
  draft,
  isBusy,
  onApprove,
  onCancel,
  onContentChange,
}: DocumentationUpdateReviewProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm">
      <section className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-lg border border-slate-800 bg-slate-950 p-5 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-cyan-300">Documentation Review</p>
            <h3 className="mt-2 text-xl font-semibold text-white">{draft.targetPath}</h3>
            <p className="mt-2 text-sm text-slate-400">{draft.suggestedUpdate}</p>
          </div>
          <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
            {draft.exists ? "Overwrite existing file" : "Create new file"}
          </span>
        </div>
        <textarea
          className="input mt-4 min-h-[26rem] flex-1 resize-none font-mono text-xs leading-5"
          value={draft.content}
          onChange={(event) => onContentChange(event.target.value)}
        />
        <div className="mt-5 flex justify-end gap-3">
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn-primary" disabled={isBusy} type="button" onClick={onApprove}>
            {isBusy ? "Saving..." : "Approve Documentation Update"}
          </button>
        </div>
      </section>
    </div>
  );
}
