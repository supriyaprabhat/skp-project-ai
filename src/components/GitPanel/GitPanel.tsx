import { GitBranch, RefreshCw, RotateCcw } from "lucide-react";
import { summarizeGitChange } from "../../services/gitStatusParser";
import type { GitDiffResult, GitFileChange, GitStatus } from "../../types/gitTypes";
import { CommitBox } from "../CommitBox/CommitBox";
import { GitDiffViewer } from "../GitDiffViewer/GitDiffViewer";

type GitPanelProps = {
  branchName: string;
  commitMessage: string;
  diff: GitDiffResult | null;
  isBusy: boolean;
  isDiffLoading: boolean;
  message: { type: "success" | "error"; text: string } | null;
  selectedPath: string | null;
  status: GitStatus;
  onBranchNameChange: (value: string) => void;
  onCheckoutBranch: () => void;
  onCommitMessageChange: (value: string) => void;
  onCommit: () => void;
  onCreateBranch: () => void;
  onInitializeRepo: () => void;
  onRefresh: () => void;
  onRestoreFile: (path: string) => void;
  onSelectFile: (change: GitFileChange) => void;
};

export function GitPanel({
  branchName,
  commitMessage,
  diff,
  isBusy,
  isDiffLoading,
  message,
  selectedPath,
  status,
  onBranchNameChange,
  onCheckoutBranch,
  onCommit,
  onCommitMessageChange,
  onCreateBranch,
  onInitializeRepo,
  onRefresh,
  onRestoreFile,
  onSelectFile,
}: GitPanelProps) {
  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Git Manager</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Project Tracking
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Review diffs, manage branches, commit, and rollback selected files.
            Editing and terminal work stay in VS Code.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={onRefresh}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Refresh
          </button>
          {!status.isRepo ? (
            <button
              className="btn-primary"
              disabled={isBusy}
              type="button"
              onClick={onInitializeRepo}
            >
              Initialize Git Repo
            </button>
          ) : null}
        </div>
      </div>

      {message ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : "border-rose-400/30 bg-rose-400/10 text-rose-100"
          }`}
        >
          {message.text}
        </div>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-4">
        <InfoTile label="Repository" value={status.isRepo ? "Initialized" : "Missing"} />
        <InfoTile label="Current branch" value={status.currentBranch ?? "None"} />
        <InfoTile label="Changed files" value={String(status.changedFiles.length)} />
        <InfoTile label="Last commit" value={status.lastCommit ?? "None"} />
      </section>

      {status.isRepo ? (
        <section className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
          <div className="space-y-5">
            <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
              <h3 className="text-sm font-semibold text-slate-100">Branches</h3>
              <div className="mt-3 flex gap-2">
                <input
                  className="field"
                  disabled={isBusy}
                  placeholder="feature/my-branch"
                  value={branchName}
                  onChange={(event) => onBranchNameChange(event.target.value)}
                />
                <button
                  className="btn-secondary"
                  disabled={isBusy || !branchName.trim()}
                  type="button"
                  onClick={onCreateBranch}
                >
                  Create
                </button>
                <button
                  className="btn-secondary"
                  disabled={isBusy || !branchName.trim()}
                  type="button"
                  onClick={onCheckoutBranch}
                >
                  <GitBranch aria-hidden="true" className="h-4 w-4" />
                  Checkout
                </button>
              </div>
            </section>

            <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
              <h3 className="text-sm font-semibold text-slate-100">Changed Files</h3>
              {status.changedFiles.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {status.changedFiles.map((change) => (
                    <button
                      className={`focus-ring w-full rounded-lg border px-3 py-2 text-left transition ${
                        selectedPath === change.path
                          ? "border-cyan-400/50 bg-cyan-400/10"
                          : "border-slate-800 bg-slate-950/60 hover:bg-slate-900"
                      }`}
                      key={change.path}
                      type="button"
                      onClick={() => onSelectFile(change)}
                    >
                      <span className="block truncate text-sm font-medium text-slate-100">
                        {change.path}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {summarizeGitChange(change)}
                      </span>
                      <span
                        className="mt-2 inline-flex items-center gap-1 text-xs text-rose-300"
                        onClick={(event) => {
                          event.stopPropagation();
                          onRestoreFile(change.path);
                        }}
                      >
                        <RotateCcw aria-hidden="true" className="h-3 w-3" />
                        Restore file
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-lg border border-dashed border-slate-800 p-6 text-center text-sm text-slate-500">
                  Working tree is clean.
                </p>
              )}
            </section>

            <CommitBox
              commitMessage={commitMessage}
              disabled={!status.isRepo || status.changedFiles.length === 0}
              isBusy={isBusy}
              onChange={onCommitMessageChange}
              onCommit={onCommit}
            />
          </div>

          <GitDiffViewer diff={diff} isLoading={isDiffLoading} />
        </section>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
          This project is not a Git repository yet. Initialize Git when you want SKP
          to track changes and support rollback review.
        </div>
      )}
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
