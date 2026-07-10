import { useMemo, useState } from "react";
import type { AgentState } from "../../agents/agentTypes";
import { activeAgentForState } from "../../agents/agentTypes";
import { moveProjectTask } from "../../tasks/taskService";
import type { ProjectTask } from "../../tasks/taskTypes";
import type { AppSettings } from "../../settings/appSettings";
import type { ProjectMetadata } from "../../workspace/projectTypes";
import type { PendingApproval } from "../../permissions/permissionTypes";
import type { ToolActivity } from "../../types/toolTypes";
import type { TaskExecutionLogEntry, TaskExecutionResult } from "../../types/taskExecutionTypes";
import { ExecutionPlanPanel } from "../ExecutionPlanPanel/ExecutionPlanPanel";
import { TaskExecutionLogPanel } from "../TaskExecutionLogPanel/TaskExecutionLogPanel";
import { ToolApprovalModal } from "../ToolApprovalModal/ToolApprovalModal";
import { createExecutionPlan } from "../../services/executionPlanService";
import { runTaskAgent } from "../../services/taskAgentRunner";
import { createLogEntry } from "../../services/taskExecutionService";
import {
  applyDocumentationUpdate,
  generateDocumentationUpdate,
} from "../../services/documentationService";
import { recordTimeline } from "../../services/timelineService";
import { openFileInVsCode } from "../../services/vscodeService";

type TaskExecutionModalProps = {
  agentState: AgentState;
  currentProject: ProjectMetadata;
  gitEnabled: boolean;
  isTaskRunning: boolean;
  onClose: () => void;
  onDocumentationChanged: () => void;
  onOpenGit: () => void;
  onOpenSnapshots: () => void;
  onReviewsChanged: () => void;
  onTaskStateChanged: () => void;
  settings: AppSettings;
  task: ProjectTask;
  useProjectMemory: boolean;
};

export function TaskExecutionModal({
  agentState,
  currentProject,
  gitEnabled,
  isTaskRunning,
  onClose,
  onDocumentationChanged,
  onOpenGit,
  onOpenSnapshots,
  onReviewsChanged,
  onTaskStateChanged,
  settings,
  task,
  useProjectMemory,
}: TaskExecutionModalProps) {
  const [selectedAgentId, setSelectedAgentId] = useState("auto-agent-router");
  const [isRunning, setIsRunning] = useState(false);
  const [activities, setActivities] = useState<ToolActivity[]>([]);
  const [entries, setEntries] = useState<TaskExecutionLogEntry[]>([]);
  const [result, setResult] = useState<TaskExecutionResult | null>(null);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [approvalResolver, setApprovalResolver] =
    useState<((approved: boolean) => void) | null>(null);

  const selectedAgent =
    selectedAgentId === "auto-agent-router"
      ? activeAgentForState(agentState)
      : agentState.agents.find((agent) => agent.id === selectedAgentId) ?? null;
  const selectedAgentLabel =
    selectedAgentId === "auto-agent-router"
      ? `Auto Agent (${selectedAgent?.name ?? "Router"})`
      : selectedAgent?.name ?? "Unknown Agent";
  const plan = useMemo(
    () => createExecutionPlan(task, selectedAgent, selectedAgentLabel),
    [task, selectedAgent, selectedAgentLabel],
  );

  async function startExecution() {
    if (isRunning || isTaskRunning) {
      return;
    }
    setIsRunning(true);
    setResult(null);
    setActivities([]);
    setEntries([createLogEntry("info", "Execution confirmation approved.")]);

    try {
      await recordTimeline(currentProject.path, "task_execution_approved", task.title);
      await recordTimeline(currentProject.path, "task_execution_started", task.title);
      await moveProjectTask(currentProject.path, task.id, "In Progress");
      onTaskStateChanged();
      const executionResult = await runTaskAgent({
        accessMode: settings.accessMode,
        agent: selectedAgent,
        agentLabel: selectedAgentLabel,
        projectPath: currentProject.path,
        requestApproval,
        settings,
        task,
        useProjectMemory,
        onActivitiesChange: setActivities,
        onLog: (entry) => {
          setEntries((current) => [...current, entry]);
          if (entry.type === "tool") {
            void recordTimeline(currentProject.path, "task_execution_step_completed", entry.message);
          }
        },
      });
      setResult(executionResult);
      onReviewsChanged();
      if (executionResult.status === "completed") {
        await handleDocumentationSuggestion();
      }
      await moveProjectTask(
        currentProject.path,
        task.id,
        executionResult.status === "completed"
          ? "Done"
          : executionResult.status === "blocked"
            ? "Blocked"
            : "Failed",
      );
      onTaskStateChanged();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setEntries((current) => [...current, createLogEntry("error", message)]);
      await moveProjectTask(currentProject.path, task.id, "Failed").catch(() => undefined);
      await recordTimeline(currentProject.path, "task_execution_failed", message);
      onTaskStateChanged();
    } finally {
      setIsRunning(false);
    }
  }

  async function handleDocumentationSuggestion() {
    await recordTimeline(
      currentProject.path,
      "documentation_update_suggested",
      `Task completed: ${task.title}`,
    ).catch(() => undefined);
    if (
      settings.accessMode === "Full Control" &&
      settings.automation.autoUpdateDocumentationAfterSuccessfulTask
    ) {
      const draft = await generateDocumentationUpdate(
        currentProject.path,
        ".skp/project-summary.md",
      );
      await applyDocumentationUpdate(currentProject.path, draft.targetPath, draft.content);
      setEntries((current) => [
        ...current,
        createLogEntry("info", "Project summary documentation updated after task completion."),
      ]);
      onDocumentationChanged();
      return;
    }

    setEntries((current) => [
      ...current,
      createLogEntry("info", "Documentation update suggested after successful task."),
    ]);
    onDocumentationChanged();
  }

  function requestApproval(approval: PendingApproval) {
    setPendingApproval(approval);
    return new Promise<boolean>((resolve) => setApprovalResolver(() => resolve));
  }

  function resolveApproval(approved: boolean) {
    approvalResolver?.(approved);
    setApprovalResolver(null);
    setPendingApproval(null);
    if (!approved) {
      setEntries((current) => [...current, createLogEntry("approval", "Approval rejected.")]);
      void recordTimeline(currentProject.path, "task_execution_blocked", task.title);
    }
  }

  async function openChangedFiles() {
    for (const file of result?.changedFiles ?? []) {
      await openFileInVsCode(currentProject.path, file).catch(() => undefined);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <section className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-slate-800 bg-slate-950 shadow-2xl">
        <div className="shrink-0 border-b border-slate-800 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-cyan-300">Run Task with Agent</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">{task.title}</h2>
            <p className="mt-2 text-sm text-slate-400">
              Execution will only start after confirmation. Shell command execution is not available.
            </p>
          </div>
          <button className="btn-secondary" disabled={isRunning} type="button" onClick={onClose}>
            Close
          </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="space-y-4 lg:sticky lg:top-0 lg:self-start">
            <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-slate-500">
                  Agent
                </span>
                <select
                  className="field mt-2"
                  disabled={isRunning}
                  value={selectedAgentId}
                  onChange={(event) => setSelectedAgentId(event.target.value)}
                >
                  <option value="auto-agent-router">Auto Agent</option>
                  {agentState.agents
                    .filter((agent) => agent.enabled)
                    .map((agent) => (
                      <option key={agent.id} value={agent.id}>
                        {agent.name}
                      </option>
                    ))}
                </select>
              </label>
              <div className="mt-4 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
                Confirm execution before SKP changes task status or runs tools.
              </div>
              <button
                className="btn-primary mt-4 w-full"
                disabled={isRunning || isTaskRunning}
                type="button"
                onClick={() => void startExecution()}
              >
                {isRunning ? "Executing..." : isTaskRunning ? "Task already running" : "Start Execution"}
              </button>
            </section>

            {result ? (
              <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
                <p className="text-sm font-semibold text-white">After Execution</p>
                <div className="mt-3 flex flex-col gap-2">
                  <button className="btn-secondary" disabled={result.changedFiles.length === 0} type="button" onClick={() => void openChangedFiles()}>
                    Open Changed Files in VS Code
                  </button>
                  <button className="btn-secondary" type="button" onClick={onOpenSnapshots}>
                    View Snapshots
                  </button>
                  {gitEnabled ? (
                    <button className="btn-secondary" type="button" onClick={onOpenGit}>
                      Commit with Git
                    </button>
                  ) : null}
                </div>
              </section>
            ) : null}
          </aside>

          <div className="space-y-4">
            <ExecutionPlanPanel plan={plan} />
            <TaskExecutionLogPanel activities={activities} entries={entries} result={result} />
          </div>
        </div>
        </div>
      </section>
      {pendingApproval ? (
        <ToolApprovalModal
          approval={pendingApproval}
          isSaving={false}
          onApprove={() => resolveApproval(true)}
          onReject={() => resolveApproval(false)}
        />
      ) : null}
    </div>
  );
}
