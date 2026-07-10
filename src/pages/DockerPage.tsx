import { useEffect, useMemo, useState } from "react";
import { ApprovalModal } from "../components/permissions/ApprovalModal";
import { DockerCommandPreview } from "../components/DockerCommandPreview/DockerCommandPreview";
import { DockerProfileForm } from "../components/DockerProfileForm/DockerProfileForm";
import { DockerStatusCard } from "../components/DockerStatusCard/DockerStatusCard";
import type { EnvironmentReport } from "../environment/environmentTypes";
import {
  checkProjectPermission,
  recordProjectApprovalDecision,
} from "../permissions/permissionService";
import {
  deleteDockerProfile,
  getDockerState,
  recordDockerEvent,
  saveDockerProfile,
  setActiveDockerProfile,
} from "../services/dockerService";
import {
  dockerComposeSuggestion,
  dockerRunCommand,
} from "../services/dockerCommandGenerator";
import { defaultDockerProfiles } from "../services/dockerProfileService";
import type { PendingApproval } from "../permissions/permissionTypes";
import type { AccessMode } from "../settings/appSettings";
import type { DockerProfile, DockerState } from "../types/dockerTypes";
import { emptyDockerState } from "../types/dockerTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type DockerPageProps = {
  accessMode: AccessMode;
  currentProject: ProjectMetadata | null;
  dockerState: DockerState;
  environmentReport: EnvironmentReport | null;
  onDockerStateChange: (state: DockerState) => void;
};

type PendingAction = {
  action: () => Promise<void>;
  description: string;
  type: "docker_action" | "modify_settings" | "create_file";
};

export function DockerPage({
  accessMode,
  currentProject,
  dockerState,
  environmentReport,
  onDockerStateChange,
}: DockerPageProps) {
  const [draft, setDraft] = useState<DockerProfile | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const suggestions = useMemo(
    () => defaultDockerProfiles(environmentReport),
    [environmentReport],
  );
  const selectedProfile =
    dockerState.profiles.find((profile) => profile.id === selectedProfileId) ??
    dockerState.profiles.find((profile) => profile.id === dockerState.activeProfileId) ??
    dockerState.profiles[0] ??
    suggestions[0];
  const command = selectedProfile ? dockerRunCommand(selectedProfile) : "";
  const compose = selectedProfile ? dockerComposeSuggestion(selectedProfile) : "";

  useEffect(() => {
    if (!currentProject) {
      onDockerStateChange(emptyDockerState);
      return;
    }
    void refresh();
  }, [currentProject?.path]);

  async function refresh() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    try {
      onDockerStateChange(await getDockerState(currentProject.path));
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function runProtected(
    type: PendingAction["type"],
    description: string,
    action: () => Promise<void>,
  ) {
    if (!currentProject) {
      return;
    }
    try {
      const result = await checkProjectPermission(
        currentProject.path,
        accessMode,
        type,
        description,
      );
      if (result.decision === "denied") {
        setMessage({ type: "error", text: result.message });
        return;
      }
      if (result.decision === "requiresApproval") {
        setPendingApproval({
          actionType: type,
          description,
          riskLevel: result.riskLevel,
        });
        setPendingAction({ action, description, type });
        return;
      }
      await execute(action);
    } catch (error) {
      showError(error);
    }
  }

  async function execute(action: () => Promise<void>) {
    setIsBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      showError(error);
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
    setPendingAction(null);
    setPendingApproval(null);
    if (!approved) {
      setMessage({ type: "error", text: "Docker action rejected." });
      return;
    }
    await execute(action);
  }

  async function saveDraft() {
    if (!currentProject || !draft) {
      return;
    }
    const state = await saveDockerProfile(currentProject.path, draft);
    onDockerStateChange(state);
    setDraft(null);
    setSelectedProfileId(draft.id);
    setMessage({ type: "success", text: "Docker profile saved." });
  }

  async function deleteProfile(profile: DockerProfile) {
    if (!currentProject) {
      return;
    }
    const state = await deleteDockerProfile(currentProject.path, profile.id);
    onDockerStateChange(state);
    setMessage({ type: "success", text: "Docker profile deleted." });
  }

  async function setActive(profile: DockerProfile) {
    if (!currentProject) {
      return;
    }
    const state = await setActiveDockerProfile(currentProject.path, profile.id);
    onDockerStateChange(state);
    setSelectedProfileId(profile.id);
    setMessage({ type: "success", text: "Active Docker profile updated." });
  }

  async function copyCommand() {
    if (!currentProject || !selectedProfile) {
      return;
    }
    await navigator.clipboard.writeText(command);
    await recordDockerEvent(
      currentProject.path,
      selectedProfile.id,
      "docker_command_generated",
    );
    setMessage({ type: "success", text: "Docker run command copied." });
  }

  async function suggestCompose() {
    if (!currentProject || !selectedProfile) {
      return;
    }
    await navigator.clipboard.writeText(compose);
    await recordDockerEvent(
      currentProject.path,
      selectedProfile.id,
      "docker_compose_suggested",
    );
    setMessage({ type: "success", text: "docker-compose.yml suggestion copied." });
  }

  function showError(error: unknown) {
    setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) });
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to use Docker Sandbox Manager.
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Docker Sandbox</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Optional Safe Execution Profiles
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Generate reviewed Docker commands for VS Code terminal use. SKP does not
            run containers automatically.
          </p>
        </div>
        <button className="btn-secondary" disabled={isBusy} type="button" onClick={() => void refresh()}>
          Refresh Docker Status
        </button>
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

      <DockerStatusCard status={dockerState.status} />

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-white">Docker Profiles</h3>
          <button
            className="btn-primary"
            type="button"
            onClick={() => setDraft(suggestions[0])}
          >
            Create Profile
          </button>
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {[...dockerState.profiles, ...suggestions].map((profile) => {
            const saved = dockerState.profiles.some((item) => item.id === profile.id);
            const active = dockerState.activeProfileId === profile.id;
            return (
              <article className="rounded-lg border border-slate-800 bg-slate-950/60 p-4" key={profile.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-white">{profile.name}</h4>
                    <p className="mt-1 text-sm text-slate-400">{profile.projectType} / {profile.image}</p>
                  </div>
                  <span className="rounded-full border border-slate-700 px-2 py-1 text-xs text-slate-400">
                    {active ? "Active" : saved ? "Saved" : "Suggested"}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="btn-secondary" type="button" onClick={() => setDraft(profile)}>
                    {saved ? "Edit" : "Use Suggestion"}
                  </button>
                  {saved ? (
                    <>
                      <button className="btn-secondary" type="button" onClick={() => setSelectedProfileId(profile.id)}>
                        Preview Command
                      </button>
                      <button className="btn-secondary" type="button" onClick={() => void runProtected("modify_settings", `Set active Docker profile ${profile.name}`, () => setActive(profile))}>
                        Set Active
                      </button>
                      <button className="btn-secondary" type="button" onClick={() => void runProtected("docker_action", `Delete Docker profile ${profile.name}`, () => deleteProfile(profile))}>
                        Delete
                      </button>
                    </>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {draft ? (
        <DockerProfileForm
          draft={draft}
          onCancel={() => setDraft(null)}
          onChange={setDraft}
          onSave={() => void runProtected("docker_action", `Save Docker profile ${draft.name}`, saveDraft)}
        />
      ) : null}

      <DockerCommandPreview
        command={command}
        compose={compose}
        onCopyCommand={() => void runProtected("docker_action", "Generate Docker run command", copyCommand)}
        onSuggestCompose={() => void runProtected("create_file", "Generate docker-compose.yml suggestion", suggestCompose)}
      />

      {pendingApproval ? (
        <ApprovalModal
          approval={pendingApproval}
          isSaving={isBusy}
          onApprove={() => void resolveApproval(true)}
          onReject={() => void resolveApproval(false)}
        />
      ) : null}
    </section>
  );
}
