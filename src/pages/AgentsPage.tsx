import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Download, Loader2, Plus, Upload } from "lucide-react";
import { AgentDetailsPanel } from "../components/agents/AgentDetailsPanel";
import { AgentList } from "../components/agents/AgentList";
import { CustomAgentForm } from "../components/agents/CustomAgentForm";
import { ApprovalModal } from "../components/permissions/ApprovalModal";
import {
  activeAgentForState,
  createEmptyCustomAgentDraft,
  customAgentToDraft,
  emptyAgentState,
  type AgentDefinition,
  type AgentState,
  type CustomAgentDraft,
} from "../agents/agentTypes";
import {
  deleteProjectCustomAgent,
  exportProjectCustomAgent,
  getAgentState,
  importProjectCustomAgent,
  saveProjectAgentSettings,
  saveProjectCustomAgent,
  setProjectCustomAgentEnabled,
} from "../agents/agentService";
import { downloadAgentJson, fileToText } from "../agents/agentImportExport";
import {
  validateCustomAgentDraft,
  validateImportedAgentJson,
} from "../agents/customAgentValidation";
import type { AccessMode } from "../settings/appSettings";
import {
  describeAccessMode,
  permissionActionTypes,
  type PendingApproval,
  type PermissionActionType,
  type PermissionCheckResult,
} from "../permissions/permissionTypes";
import {
  checkProjectPermission,
  recordProjectApprovalDecision,
} from "../permissions/permissionService";
import type { ProjectMetadata } from "../workspace/projectTypes";

type AgentsPageProps = {
  accessMode: AccessMode;
  agentState: AgentState;
  currentProject: ProjectMetadata | null;
  onAgentStateChange: (state: AgentState) => void;
  onOpenHelp: () => void;
};

export function AgentsPage({
  accessMode,
  agentState,
  currentProject,
  onAgentStateChange,
  onOpenHelp,
}: AgentsPageProps) {
  const [message, setMessage] = useState<MessageState | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState<CustomAgentDraft | null>(null);
  const [previewAction, setPreviewAction] =
    useState<PermissionActionType>("read_file");
  const [permissionResult, setPermissionResult] =
    useState<PermissionCheckResult | null>(null);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!currentProject) {
      onAgentStateChange(emptyAgentState);
      return;
    }

    setIsLoading(true);
    setMessage(null);
    getAgentState(currentProject.path)
      .then(onAgentStateChange)
      .catch((error) =>
        setMessage({
          type: "error",
          text: error instanceof Error ? error.message : String(error),
        }),
      )
      .finally(() => setIsLoading(false));
  }, [currentProject?.path]);

  const activeAgent = useMemo(() => activeAgentForState(agentState), [agentState]);
  const selectedCustomAgent = activeAgent?.custom ? activeAgent : null;

  async function updateSettings(activeAgentId: string, autoAgentEnabled: boolean) {
    if (!currentProject) {
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const nextState = await saveProjectAgentSettings(
        currentProject.path,
        activeAgentId,
        autoAgentEnabled,
      );
      onAgentStateChange(nextState);
      setMessage({ type: "success", text: "Agent settings saved." });
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveCustomAgent() {
    if (!currentProject || !draft) {
      return;
    }

    const validationError = validateCustomAgentDraft(draft);
    if (validationError) {
      setMessage({ type: "error", text: validationError });
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const nextState = await saveProjectCustomAgent(currentProject.path, draft);
      onAgentStateChange(nextState);
      setDraft(null);
      setMessage({ type: "success", text: "Custom agent saved." });
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteCustomAgent() {
    if (!currentProject || !draft?.id) {
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const nextState = await deleteProjectCustomAgent(currentProject.path, draft.id);
      onAgentStateChange(nextState);
      setDraft(null);
      setMessage({ type: "success", text: "Custom agent deleted." });
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleCustomAgent(agent: AgentDefinition) {
    if (!currentProject) {
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const nextState = await setProjectCustomAgentEnabled(
        currentProject.path,
        agent.id,
        !agent.enabled,
      );
      onAgentStateChange(nextState);
      setMessage({
        type: "success",
        text: `${agent.name} ${agent.enabled ? "disabled" : "enabled"}.`,
      });
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleExportSelectedAgent() {
    if (!currentProject || !selectedCustomAgent) {
      setMessage({ type: "error", text: "Select a custom agent to export." });
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const jsonContent = await exportProjectCustomAgent(
        currentProject.path,
        selectedCustomAgent.id,
      );
      downloadAgentJson(`${selectedCustomAgent.id}.json`, jsonContent);
      setMessage({ type: "success", text: "Custom agent exported." });
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleImportFile(file: File | undefined) {
    if (!currentProject || !file) {
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const jsonContent = await fileToText(file);
      const validationError = validateImportedAgentJson(jsonContent);
      if (validationError) {
        setMessage({ type: "error", text: validationError });
        return;
      }
      const nextState = await importProjectCustomAgent(currentProject.path, jsonContent);
      onAgentStateChange(nextState);
      setMessage({ type: "success", text: "Custom agent imported." });
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handlePermissionPreview() {
    if (!currentProject) {
      return;
    }

    setIsSaving(true);
    setMessage(null);
    setPermissionResult(null);
    setPendingApproval(null);

    const description = `Preview ${previewAction} under ${accessMode}`;
    try {
      const result = await checkProjectPermission(
        currentProject.path,
        accessMode,
        previewAction,
        description,
      );
      setPermissionResult(result);
      if (result.decision === "requiresApproval") {
        setPendingApproval({
          actionType: previewAction,
          description,
          riskLevel: result.riskLevel,
        });
      } else {
        setMessage({ type: "success", text: result.message });
      }
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleApprovalDecision(approved: boolean) {
    if (!currentProject || !pendingApproval) {
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      await recordProjectApprovalDecision(
        currentProject.path,
        pendingApproval.actionType,
        pendingApproval.description,
        approved,
      );
      setMessage({
        type: approved ? "success" : "error",
        text: approved ? "Preview action approved." : "Preview action rejected.",
      });
      setPendingApproval(null);
    } catch (error) {
      showError(error);
    } finally {
      setIsSaving(false);
    }
  }

  function showError(error: unknown) {
    setMessage({
      type: "error",
      text: error instanceof Error ? error.message : String(error),
    });
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl">
        <EmptyState text="Open a project to configure agents." />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Agents</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Agent Builder
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Configure built-in agents and create custom conversational agents.
            Agents still cannot run tools, edit files, or execute commands.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" type="button" onClick={onOpenHelp}>
            [?] Choosing an Agent
          </button>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm text-slate-300">
            Active: <span className="font-semibold text-white">{activeAgent?.name ?? "None"}</span>
          </div>
        </div>
      </div>

      {message ? <Message message={message} /> : null}

      <section className="grid gap-5 lg:grid-cols-[22rem_1fr]">
        <aside className="space-y-5">
          <section className="space-y-4 rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
              <p className="text-xs uppercase tracking-wide text-slate-500">
                Access Mode
              </p>
              <p className="mt-1 text-sm font-semibold text-white">{accessMode}</p>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                {describeAccessMode(accessMode)}
              </p>
            </div>
            <AgentControls
              activeAgentId={agentState.settings.activeAgentId}
              agents={agentState.agents.filter((agent) => agent.enabled)}
              autoAgentEnabled={agentState.settings.autoAgentEnabled}
              isBusy={isLoading || isSaving}
              onSelect={(agentId) =>
                void updateSettings(agentId, agentId === "auto-agent-router")
              }
              onToggleAuto={(enabled) =>
                void updateSettings(
                  enabled
                    ? "auto-agent-router"
                    : agentState.settings.activeAgentId === "auto-agent-router"
                      ? "planner-agent"
                      : agentState.settings.activeAgentId,
                  enabled,
                )
              }
            />
          </section>

          <section className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <SectionHeader title="Permission Preview" />
            <label className="block">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Action type
              </span>
              <select
                className="field mt-2"
                value={previewAction}
                onChange={(event) =>
                  setPreviewAction(event.target.value as PermissionActionType)
                }
              >
                {permissionActionTypes.map((actionType) => (
                  <option key={actionType} value={actionType}>
                    {actionType}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="focus-ring w-full rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isSaving}
              type="button"
              onClick={() => void handlePermissionPreview()}
            >
              Check Permission
            </button>
            {permissionResult ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm">
                <p className="font-semibold text-white">{permissionResult.decision}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Risk: {permissionResult.riskLevel}
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  {permissionResult.message}
                </p>
              </div>
            ) : null}
          </section>

          <section className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <SectionHeader title="Built-in Agents" />
            <AgentList
              activeAgentId={agentState.settings.activeAgentId}
              agents={agentState.builtinAgents}
              onSelect={(agentId) =>
                void updateSettings(agentId, agentId === "auto-agent-router")
              }
            />
          </section>

          <section className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between gap-3">
              <SectionHeader title="Custom Agents" />
              <button
                className="focus-ring inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-300"
                type="button"
                onClick={() => setDraft(createEmptyCustomAgentDraft())}
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                New
              </button>
            </div>

            {agentState.customAgents.length > 0 ? (
              <div className="space-y-2">
                {agentState.customAgents.map((agent) => (
                  <CustomAgentRow
                    active={agent.id === agentState.settings.activeAgentId}
                    agent={agent}
                    key={agent.id}
                    onEdit={() => setDraft(customAgentToDraft(agent))}
                    onSelect={() => void updateSettings(agent.id, false)}
                    onToggle={() => void handleToggleCustomAgent(agent)}
                  />
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-sm text-slate-500">
                No custom agents yet.
              </p>
            )}

            <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-3">
              <button
                className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isSaving || !selectedCustomAgent}
                type="button"
                onClick={() => void handleExportSelectedAgent()}
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                Export Agent
              </button>
              <button
                className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isSaving}
                type="button"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload aria-hidden="true" className="h-4 w-4" />
                Import Agent
              </button>
              <input
                accept="application/json,.json"
                className="hidden"
                ref={fileInputRef}
                type="file"
                onChange={(event) => void handleImportFile(event.target.files?.[0])}
              />
            </div>
          </section>
        </aside>

        <AgentDetailsPanel agent={activeAgent} />
      </section>

      {draft ? (
        <CustomAgentForm
          draft={draft}
          isSaving={isSaving}
          onChange={setDraft}
          onClose={() => setDraft(null)}
          onDelete={handleDeleteCustomAgent}
          onSave={handleSaveCustomAgent}
        />
      ) : null}
      {pendingApproval ? (
        <ApprovalModal
          approval={pendingApproval}
          isSaving={isSaving}
          onApprove={() => void handleApprovalDecision(true)}
          onReject={() => void handleApprovalDecision(false)}
        />
      ) : null}
    </section>
  );
}

function AgentControls({
  activeAgentId,
  agents,
  autoAgentEnabled,
  isBusy,
  onSelect,
  onToggleAuto,
}: {
  activeAgentId: string;
  agents: AgentDefinition[];
  autoAgentEnabled: boolean;
  isBusy: boolean;
  onSelect: (agentId: string) => void;
  onToggleAuto: (enabled: boolean) => void;
}) {
  return (
    <>
      <label className="block">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Active Agent
        </span>
        <select
          className="field mt-2"
          disabled={isBusy}
          value={activeAgentId}
          onChange={(event) => onSelect(event.target.value)}
        >
          {agents.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-4 flex items-center gap-2 text-sm text-slate-300">
        <input
          checked={autoAgentEnabled}
          className="h-4 w-4 accent-cyan-400"
          disabled={isBusy}
          type="checkbox"
          onChange={(event) => onToggleAuto(event.target.checked)}
        />
        Auto Agent
      </label>
      <div className="mt-4 flex items-center gap-2 border-t border-slate-800 pt-4 text-sm text-slate-500">
        {isBusy ? (
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        ) : (
          <Bot aria-hidden="true" className="h-4 w-4" />
        )}
        {isBusy ? "Working..." : "Agent selection"}
      </div>
    </>
  );
}

function CustomAgentRow({
  active,
  agent,
  onEdit,
  onSelect,
  onToggle,
}: {
  active: boolean;
  agent: AgentDefinition;
  onEdit: () => void;
  onSelect: () => void;
  onToggle: () => void;
}) {
  return (
    <article
      className={`rounded-lg border p-3 ${
        active
          ? "border-cyan-400/40 bg-cyan-400/10"
          : "border-slate-800 bg-slate-950/50"
      }`}
    >
      <button
        className="focus-ring block w-full text-left"
        disabled={!agent.enabled}
        type="button"
        onClick={onSelect}
      >
        <span className="block text-sm font-semibold text-white">{agent.name}</span>
        <span className="mt-1 line-clamp-2 block text-xs leading-5 text-slate-500">
          {agent.description}
        </span>
      </button>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          className="focus-ring rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-800"
          type="button"
          onClick={onEdit}
        >
          Edit
        </button>
        <button
          className="focus-ring rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-800"
          type="button"
          onClick={onToggle}
        >
          {agent.enabled ? "Disable" : "Enable"}
        </button>
      </div>
    </article>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <h3 className="text-sm font-semibold text-white">{title}</h3>;
}

type MessageState = {
  type: "success" | "error";
  text: string;
};

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
      {text}
    </div>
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
