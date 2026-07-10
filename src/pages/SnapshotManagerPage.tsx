import { useEffect, useState } from "react";
import { ApprovalModal } from "../components/permissions/ApprovalModal";
import { SnapshotManager } from "../components/SnapshotManager/SnapshotManager";
import {
  getSnapshotFile,
  listSnapshots,
  restoreSnapshot,
} from "../services/fileOperationService";
import type { AccessMode } from "../settings/appSettings";
import type { PendingApproval } from "../permissions/permissionTypes";
import type { SnapshotMetadata } from "../types/snapshotTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type SnapshotManagerPageProps = {
  accessMode: AccessMode;
  currentProject: ProjectMetadata | null;
  onChanged: () => void;
};

export function SnapshotManagerPage({
  accessMode,
  currentProject,
  onChanged,
}: SnapshotManagerPageProps) {
  const [snapshots, setSnapshots] = useState<SnapshotMetadata[]>([]);
  const [filter, setFilter] = useState("");
  const [content, setContent] = useState("");
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string | null>(null);
  const [message, setMessage] = useState<MessageState | null>(null);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [approvalResolver, setApprovalResolver] =
    useState<((approved: boolean) => void) | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (!currentProject) {
      setSnapshots([]);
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
      setSnapshots(await listSnapshots(currentProject.path));
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleView(snapshotId: string) {
    if (!currentProject) {
      return;
    }
    setSelectedSnapshotId(snapshotId);
    try {
      const result = await getSnapshotFile(currentProject.path, snapshotId);
      setContent(result.content);
    } catch (error) {
      showError(error);
    }
  }

  async function handleRestore(snapshotId: string) {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      await restoreSnapshot(
        {
          accessMode,
          projectPath: currentProject.path,
          requestApproval: requestApproval,
        },
        snapshotId,
      );
      setMessage({ type: "success", text: "Snapshot restored." });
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
    return <EmptyState text="Open a project to use Snapshot Manager." />;
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <Header title="Snapshot Manager" subtitle="View and restore saved file snapshots." />
      {message ? <Message message={message} /> : null}
      <SnapshotManager
        content={content}
        filter={filter}
        isBusy={isBusy}
        selectedSnapshotId={selectedSnapshotId}
        snapshots={snapshots}
        onFilterChange={setFilter}
        onRestore={(snapshotId) => void handleRestore(snapshotId)}
        onView={(snapshotId) => void handleView(snapshotId)}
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

function Header({ subtitle, title }: { subtitle: string; title: string }) {
  return (
    <div>
      <p className="text-sm font-medium text-cyan-300">File Operation Engine</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{subtitle}</p>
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

