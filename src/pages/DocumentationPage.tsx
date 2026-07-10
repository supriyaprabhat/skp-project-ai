import { useEffect, useState } from "react";
import { ApprovalModal } from "../components/permissions/ApprovalModal";
import { DocumentationPanel } from "../components/DocumentationPanel/DocumentationPanel";
import { DocumentationUpdateReview } from "../components/DocumentationUpdateReview/DocumentationUpdateReview";
import {
  applyDocumentationUpdate,
  generateDocumentationUpdate,
  getDocumentationHealth,
} from "../services/documentationService";
import { recordTimeline } from "../services/timelineService";
import type { AccessMode } from "../settings/appSettings";
import type { PendingApproval } from "../permissions/permissionTypes";
import type { DocumentationDraft, DocumentationHealth } from "../types/documentationTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type DocumentationPageProps = {
  accessMode: AccessMode;
  currentProject: ProjectMetadata | null;
  health: DocumentationHealth;
  onHealthChange: (health: DocumentationHealth) => void;
};

export function DocumentationPage({
  accessMode,
  currentProject,
  health,
  onHealthChange,
}: DocumentationPageProps) {
  const [draft, setDraft] = useState<DocumentationDraft | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);

  useEffect(() => {
    if (currentProject) {
      void refreshHealth();
    }
  }, [currentProject?.path]);

  async function refreshHealth() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      onHealthChange(await getDocumentationHealth(currentProject.path));
    } catch (error) {
      setMessage(normalizeError(error));
    } finally {
      setIsBusy(false);
    }
  }

  async function generate(targetPath: string) {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      const nextDraft = await generateDocumentationUpdate(currentProject.path, targetPath);
      setDraft(nextDraft);
    } catch (error) {
      setMessage(normalizeError(error));
    } finally {
      setIsBusy(false);
    }
  }

  async function approveDraft() {
    if (!currentProject || !draft) {
      return;
    }

    const requiresApproval = draft.exists || accessMode !== "Full Control";
    if (requiresApproval) {
      setPendingApproval({
        actionType: "edit_file",
        description: `Apply documentation update to ${draft.targetPath}`,
        riskLevel: draft.exists ? "medium" : "low",
      });
      return;
    }

    await applyDraft();
  }

  async function applyDraft() {
    if (!currentProject || !draft) {
      return;
    }

    setIsBusy(true);
    setMessage(null);
    try {
      await recordTimeline(currentProject.path, "documentation_update_approved", draft.targetPath);
      const nextHealth = await applyDocumentationUpdate(
        currentProject.path,
        draft.targetPath,
        draft.content,
      );
      onHealthChange(nextHealth);
      setDraft(null);
      setMessage(`Updated ${draft.targetPath}.`);
    } catch (error) {
      setMessage(normalizeError(error));
    } finally {
      setIsBusy(false);
    }
  }

  async function rejectApproval() {
    if (currentProject && draft) {
      await recordTimeline(
        currentProject.path,
        "documentation_update_rejected",
        draft.targetPath,
      ).catch(() => undefined);
    }
    setPendingApproval(null);
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to manage documentation.
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div>
        <p className="text-sm font-medium text-cyan-300">Documentation</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
          Documentation Manager
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          Generate and review project documentation updates. VS Code remains the editor and terminal.
        </p>
      </div>
      {message ? (
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-300">
          {message}
        </div>
      ) : null}
      <DocumentationPanel
        health={health}
        isBusy={isBusy}
        onGenerate={(targetPath) => void generate(targetPath)}
        onRescan={() => void refreshHealth()}
      />
      {draft ? (
        <DocumentationUpdateReview
          draft={draft}
          isBusy={isBusy}
          onApprove={() => void approveDraft()}
          onCancel={() => setDraft(null)}
          onContentChange={(content) => setDraft({ ...draft, content })}
        />
      ) : null}
      {pendingApproval ? (
        <ApprovalModal
          approval={pendingApproval}
          isSaving={isBusy}
          onApprove={() => {
            setPendingApproval(null);
            void applyDraft();
          }}
          onReject={() => void rejectApproval()}
        />
      ) : null}
    </section>
  );
}

function normalizeError(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
