import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { BackupManager } from "../components/BackupManager/BackupManager";
import { ApprovalModal } from "../components/permissions/ApprovalModal";
import {
  deleteBackup,
  listBackups,
  restoreBackup,
} from "../services/fileOperationService";
import { cleanupExpiredBackups } from "../services/cleanupService";
import type { AccessMode } from "../settings/appSettings";
import type { PendingApproval } from "../permissions/permissionTypes";
import type { BackupMetadata } from "../types/snapshotTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type BackupRecoveryPageProps = {
  accessMode: AccessMode;
  currentProject: ProjectMetadata | null;
  onChanged: () => void;
  retentionDays: number;
};

export function BackupRecoveryPage({
  accessMode,
  currentProject,
  onChanged,
  retentionDays,
}: BackupRecoveryPageProps) {
  const [backups, setBackups] = useState<BackupMetadata[]>([]);
  const [message, setMessage] = useState<MessageState | null>(null);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [approvalResolver, setApprovalResolver] =
    useState<((approved: boolean) => void) | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (!currentProject) {
      setBackups([]);
      return;
    }
    void refresh();
  }, [currentProject?.path]);

  async function refresh() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      setBackups(await listBackups(currentProject.path));
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleRestore(backupId: string) {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      await restoreBackup(
        {
          accessMode,
          projectPath: currentProject.path,
          requestApproval,
        },
        backupId,
      );
      setMessage({ type: "success", text: "Backup restored." });
      await refresh();
      onChanged();
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDelete(backupId: string) {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      setBackups(await deleteBackup(currentProject.path, backupId));
      setMessage({ type: "success", text: "Backup deleted." });
      onChanged();
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleCleanup() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      const result = await cleanupExpiredBackups(currentProject.path, retentionDays);
      setMessage({
        type: "success",
        text: `Cleanup completed. Removed ${result.removedBackups} backup(s).`,
      });
      await refresh();
      onChanged();
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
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
    setMessage({
      type: "error",
      text: error instanceof Error ? error.message : String(error),
    });
  }

  if (!currentProject) {
    return <EmptyState text="Open a project to use Backup Recovery." />;
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <Header
        title="Backup Recovery"
        subtitle="Restore, remove, or clean up pending temporary backups."
        action={
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={() => void handleCleanup()}>
            Cleanup backups older than {retentionDays} days
          </button>
        }
      />
      {message ? <Message message={message} /> : null}
      <BackupManager
        backups={backups}
        isBusy={isBusy}
        onDelete={(backupId) => void handleDelete(backupId)}
        onRestore={(backupId) => void handleRestore(backupId)}
      />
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

function Header({
  action,
  subtitle,
  title,
}: {
  action?: ReactNode;
  subtitle: string;
  title: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-cyan-300">File Operation Engine</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">{title}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
      {text}
    </section>
  );
}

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
