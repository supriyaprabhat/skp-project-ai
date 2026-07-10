import { useEffect, useMemo, useState } from "react";
import { CodeReviewCard } from "../components/CodeReviewCard/CodeReviewCard";
import { CodeReviewPanel } from "../components/CodeReviewPanel/CodeReviewPanel";
import { ApprovalModal } from "../components/permissions/ApprovalModal";
import {
  acceptCodeReview,
  getCodeReviewState,
  openCodeReview,
  rejectCodeReview,
  restoreCodeReview,
} from "../services/reviewStorageService";
import { openFileInVsCode } from "../services/vscodeService";
import { checkProjectPermission, recordProjectApprovalDecision } from "../permissions/permissionService";
import { recordTimeline } from "../services/timelineService";
import type { PendingApproval } from "../permissions/permissionTypes";
import type { AccessMode } from "../settings/appSettings";
import type { CodeReviewRecord, CodeReviewState, CodeReviewStatus } from "../types/codeReviewTypes";
import { emptyCodeReviewState } from "../types/codeReviewTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type ReviewHistoryPageProps = {
  accessMode: AccessMode;
  currentProject: ProjectMetadata | null;
  reviewState: CodeReviewState;
  onOpenSnapshots: () => void;
  onReviewStateChange: (state: CodeReviewState) => void;
};

export function ReviewHistoryPage({
  accessMode,
  currentProject,
  onOpenSnapshots,
  onReviewStateChange,
  reviewState,
}: ReviewHistoryPageProps) {
  const [filter, setFilter] = useState<CodeReviewStatus | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState<MessageState | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [approvalResolver, setApprovalResolver] =
    useState<((approved: boolean) => void) | null>(null);

  useEffect(() => {
    if (!currentProject) {
      onReviewStateChange(emptyCodeReviewState);
      return;
    }
    void refresh();
  }, [currentProject?.path]);

  const filteredReviews = useMemo(
    () =>
      reviewState.reviews.filter((review) =>
        filter === "all" ? true : review.status === filter,
      ),
    [filter, reviewState.reviews],
  );
  const selectedReview =
    reviewState.reviews.find((review) => review.id === selectedId) ??
    filteredReviews[0] ??
    null;

  async function refresh() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    try {
      onReviewStateChange(await getCodeReviewState(currentProject.path));
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function selectReview(review: CodeReviewRecord) {
    setSelectedId(review.id);
    if (!currentProject) {
      return;
    }
    await openCodeReview(currentProject.path, review.id).catch(() => undefined);
  }

  async function protectedReviewAction(
    review: CodeReviewRecord,
    description: string,
    action: () => Promise<CodeReviewState>,
  ) {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      const permission = await checkProjectPermission(
        currentProject.path,
        accessMode,
        "edit_file",
        description,
      );
      if (permission.decision === "requiresApproval") {
        const approved = await requestApproval({
          actionType: "edit_file",
          description,
          riskLevel: permission.riskLevel,
        });
        await recordProjectApprovalDecision(currentProject.path, "edit_file", description, approved);
        if (!approved) {
          setMessage({ type: "error", text: "Review action rejected." });
          return;
        }
      } else if (permission.decision === "denied") {
        setMessage({ type: "error", text: permission.message });
        return;
      }
      const state = await action();
      onReviewStateChange(state);
      setSelectedId(review.id);
      setMessage({ type: "success", text: "Review updated." });
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function openVsCode(review: CodeReviewRecord) {
    if (!currentProject) {
      return;
    }
    try {
      await openFileInVsCode(currentProject.path, review.filePath);
      await recordTimeline(currentProject.path, "code_review_file_opened_vscode", review.filePath);
    } catch (error) {
      showError(error);
    }
  }

  function requestApproval(approval: PendingApproval) {
    setPendingApproval(approval);
    return new Promise<boolean>((resolve) => setApprovalResolver(() => resolve));
  }

  function resolveApproval(approved: boolean) {
    approvalResolver?.(approved);
    setApprovalResolver(null);
    setPendingApproval(null);
  }

  function showError(error: unknown) {
    setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) });
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to review code changes.
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Review History</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Code Change Reviews
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            Inspect agent-generated file changes before accepting, rejecting, or restoring them.
          </p>
        </div>
        <button className="btn-secondary" disabled={isBusy} type="button" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>
      {message ? <Message message={message} /> : null}
      <div className="grid gap-5 lg:grid-cols-[24rem_1fr]">
        <aside className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
          <select
            className="field"
            value={filter}
            onChange={(event) => setFilter(event.target.value as CodeReviewStatus | "all")}
          >
            <option value="all">All reviews</option>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="restored">Restored</option>
          </select>
          <div className="mt-4 space-y-2">
            {filteredReviews.map((review) => (
              <CodeReviewCard
                key={review.id}
                review={review}
                selected={review.id === selectedReview?.id}
                onSelect={(item) => void selectReview(item)}
              />
            ))}
            {filteredReviews.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-sm text-slate-500">
                No reviews found.
              </p>
            ) : null}
          </div>
        </aside>
        <CodeReviewPanel
          isBusy={isBusy}
          review={selectedReview}
          onAccept={(review) =>
            void protectedReviewAction(review, `Accept review ${review.filePath}`, () =>
              acceptCodeReview(currentProject.path, review.id),
            )
          }
          onReject={(review) =>
            void protectedReviewAction(review, `Reject review ${review.filePath}`, () =>
              rejectCodeReview(currentProject.path, review.id),
            )
          }
          onRestore={(review) =>
            void protectedReviewAction(review, `Restore review ${review.filePath}`, () =>
              restoreCodeReview(currentProject.path, review.id),
            )
          }
          onOpenVsCode={(review) => void openVsCode(review)}
          onViewSnapshot={onOpenSnapshots}
        />
      </div>
      {pendingApproval ? (
        <ApprovalModal
          approval={pendingApproval}
          isSaving={false}
          onApprove={() => resolveApproval(true)}
          onReject={() => resolveApproval(false)}
        />
      ) : null}
    </section>
  );
}

type MessageState = { type: "success" | "error"; text: string };

function Message({ message }: { message: MessageState }) {
  return (
    <div
      className={`rounded-lg border px-4 py-3 text-sm ${
        message.type === "error"
          ? "border-rose-400/30 bg-rose-400/10 text-rose-100"
          : "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
      }`}
    >
      {message.text}
    </div>
  );
}
