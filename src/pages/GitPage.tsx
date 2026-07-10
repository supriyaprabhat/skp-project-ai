import { useEffect, useState } from "react";
import { ApprovalModal } from "../components/permissions/ApprovalModal";
import { GitPanel } from "../components/GitPanel/GitPanel";
import {
  checkoutGitBranch,
  commitGitChanges,
  createGitBranch,
  getGitDiff,
  getGitStatus,
  initializeGitRepo,
  restoreGitFile,
} from "../services/gitService";
import {
  checkProjectPermission,
  recordProjectApprovalDecision,
} from "../permissions/permissionService";
import type { AccessMode } from "../settings/appSettings";
import type { PendingApproval } from "../permissions/permissionTypes";
import type { GitDiffResult, GitFileChange, GitStatus } from "../types/gitTypes";
import { emptyGitStatus } from "../types/gitTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type GitPageProps = {
  accessMode: AccessMode;
  currentProject: ProjectMetadata | null;
  gitStatus: GitStatus;
  onGitStatusChange: (status: GitStatus) => void;
};

type PendingGitAction = {
  action: () => Promise<GitStatus>;
  description: string;
};

export function GitPage({
  accessMode,
  currentProject,
  gitStatus,
  onGitStatusChange,
}: GitPageProps) {
  const [branchName, setBranchName] = useState("");
  const [commitMessage, setCommitMessage] = useState("");
  const [diff, setDiff] = useState<GitDiffResult | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isDiffLoading, setIsDiffLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingGitAction | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);

  useEffect(() => {
    if (currentProject) {
      void refreshStatus();
    } else {
      onGitStatusChange(emptyGitStatus);
    }
  }, [currentProject?.path]);

  async function refreshStatus() {
    if (!currentProject) {
      return;
    }

    setIsBusy(true);
    setMessage(null);
    try {
      onGitStatusChange(await getGitStatus(currentProject.path));
    } catch (error) {
      setMessage({ type: "error", text: normalizeError(error) });
    } finally {
      setIsBusy(false);
    }
  }

  async function selectFile(change: GitFileChange) {
    if (!currentProject) {
      return;
    }

    setSelectedPath(change.path);
    setIsDiffLoading(true);
    setMessage(null);
    try {
      setDiff(await getGitDiff(currentProject.path, change.path));
    } catch (error) {
      setDiff(null);
      setMessage({ type: "error", text: normalizeError(error) });
    } finally {
      setIsDiffLoading(false);
    }
  }

  async function runProtected(description: string, action: () => Promise<GitStatus>) {
    if (!currentProject) {
      return;
    }

    setMessage(null);
    try {
      const permission = await checkProjectPermission(
        currentProject.path,
        accessMode,
        "git_action",
        description,
      );

      if (permission.decision === "denied") {
        setMessage({ type: "error", text: permission.message });
        return;
      }

      if (permission.decision === "requiresApproval") {
        setPendingApproval({
          actionType: "git_action",
          description,
          riskLevel: permission.riskLevel,
        });
        setPendingAction({ action, description });
        return;
      }

      await executeAction(action);
    } catch (error) {
      setMessage({ type: "error", text: normalizeError(error) });
    }
  }

  async function executeAction(action: () => Promise<GitStatus>) {
    setIsBusy(true);
    try {
      const nextStatus = await action();
      onGitStatusChange(nextStatus);
      setMessage({ type: "success", text: "Git action completed." });
      if (selectedPath && !nextStatus.changedFiles.some((change) => change.path === selectedPath)) {
        setSelectedPath(null);
        setDiff(null);
      }
    } catch (error) {
      setMessage({ type: "error", text: normalizeError(error) });
    } finally {
      setIsBusy(false);
    }
  }

  async function resolveApproval(approved: boolean) {
    if (!currentProject || !pendingAction || !pendingApproval) {
      setPendingApproval(null);
      setPendingAction(null);
      return;
    }

    await recordProjectApprovalDecision(
      currentProject.path,
      pendingApproval.actionType,
      pendingApproval.description,
      approved,
    );

    const action = pendingAction.action;
    setPendingApproval(null);
    setPendingAction(null);

    if (!approved) {
      setMessage({ type: "error", text: "Git action rejected." });
      return;
    }

    await executeAction(action);
  }

  async function handleCommit() {
    if (!currentProject) {
      return;
    }

    const projectPath = currentProject.path;
    await runProtected("Commit current Git changes", async () => {
      const nextStatus = await commitGitChanges(projectPath, commitMessage);
      setCommitMessage("");
      return nextStatus;
    });
  }

  if (!currentProject) {
    return (
      <div className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to use Git Manager.
      </div>
    );
  }

  return (
    <>
      <GitPanel
        branchName={branchName}
        commitMessage={commitMessage}
        diff={diff}
        isBusy={isBusy}
        isDiffLoading={isDiffLoading}
        message={message}
        selectedPath={selectedPath}
        status={gitStatus}
        onBranchNameChange={setBranchName}
        onCheckoutBranch={() =>
          void runProtected(`Checkout Git branch ${branchName}`, () =>
            checkoutGitBranch(currentProject.path, branchName),
          )
        }
        onCommit={() => void handleCommit()}
        onCommitMessageChange={setCommitMessage}
        onCreateBranch={() =>
          void runProtected(`Create Git branch ${branchName}`, () =>
            createGitBranch(currentProject.path, branchName),
          )
        }
        onInitializeRepo={() =>
          void runProtected("Initialize Git repository", () =>
            initializeGitRepo(currentProject.path),
          )
        }
        onRefresh={() => void refreshStatus()}
        onRestoreFile={(path) =>
          void runProtected(`Restore Git file ${path}`, () =>
            restoreGitFile(currentProject.path, path),
          )
        }
        onSelectFile={(change) => void selectFile(change)}
      />
      {pendingApproval ? (
        <ApprovalModal
          approval={pendingApproval}
          isSaving={isBusy}
          onApprove={() => void resolveApproval(true)}
          onReject={() => void resolveApproval(false)}
        />
      ) : null}
    </>
  );
}

function normalizeError(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
