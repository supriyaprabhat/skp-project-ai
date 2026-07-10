import type { GitDiffResult } from "../../types/gitTypes";

type GitDiffViewerProps = {
  diff: GitDiffResult | null;
  isLoading: boolean;
};

export function GitDiffViewer({ diff, isLoading }: GitDiffViewerProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Diff Preview</p>
          <h3 className="mt-1 text-sm font-semibold text-slate-100">
            {diff?.path ?? "Select a changed file"}
          </h3>
        </div>
      </div>
      <pre className="mt-4 max-h-[28rem] overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs leading-5 text-slate-300">
        {isLoading ? "Loading diff..." : diff?.diff ?? "No diff selected."}
      </pre>
    </section>
  );
}
