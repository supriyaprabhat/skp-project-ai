import type { AgentDefinition, AgentState } from "../agents/agentTypes";
import type { ProviderChatMessage } from "../chat/chatTypes";
import { getProjectMemoryContext } from "../memory/memoryService";
import type { PendingApproval } from "../permissions/permissionTypes";
import type { AppSettings } from "../settings/appSettings";
import type {
  AgentQueueItem,
  AgentWorkflowMessage,
  AgentWorkflowRun,
} from "../types/orchestrationTypes";
import type { ToolActivity } from "../types/toolTypes";
import { sendChatCompletion } from "../chat/modelProviderClient";
import { runAgentLoop } from "./agentLoopService";
import { createAgentQueue } from "./agentQueueService";
import { createInitialWorkflowRun, saveAgentRunLog } from "./orchestratorService";
import { getTaskExecutionContext } from "./taskExecutionService";
import { recordTimeline } from "./timelineService";
import { toolInstructions } from "./toolRegistry";

type RunWorkflowInput = {
  agentState: AgentState;
  prompt: string;
  projectPath: string;
  requestApproval: (approval: PendingApproval) => Promise<boolean>;
  settings: AppSettings;
  signal?: AbortSignal;
  useProjectMemory: boolean;
  onRunChange: (run: AgentWorkflowRun) => void;
};

export async function runAgentWorkflow({
  agentState,
  onRunChange,
  projectPath,
  prompt,
  requestApproval,
  settings,
  signal,
  useProjectMemory,
}: RunWorkflowInput) {
  const queue = createAgentQueue(prompt, agentState.agents).slice(
    0,
    settings.orchestration.maxAgentLoops,
  );
  let run = createInitialWorkflowRun(prompt, queue);
  let mergedContext = "";
  const startedAt = Date.now();
  const timeoutMs = settings.orchestration.timeoutSeconds * 1000;

  const emit = (next: AgentWorkflowRun) => {
    run = next;
    onRunChange(run);
  };

  emit({ ...run, status: "Running" });
  await recordTimeline(projectPath, "orchestrator_started", prompt);

  try {
    const contextFiles = await getTaskExecutionContext(projectPath);
    const memoryContext = useProjectMemory
      ? await getProjectMemoryContext(projectPath).catch(() => "")
      : "";

    for (const item of run.queue) {
      if (signal?.aborted) {
        emit({ ...run, status: "Cancelled", completedAt: now() });
        await recordTimeline(projectPath, "workflow_cancelled", prompt);
        break;
      }
      if (Date.now() - startedAt > timeoutMs) {
        throw new Error("Agent workflow timed out.");
      }

      const agent = agentState.agents.find((candidate) => candidate.id === item.agentId);
      if (!agent?.enabled) {
        continue;
      }

      emit(updateQueueItem(run, item.id, { status: "Running", attempts: item.attempts + 1, startedAt: now() }, agent.name));
      await recordTimeline(projectPath, "agent_assigned", `${agent.name}: ${item.instruction}`);

      const result = await runAgentWithRecovery({
        agent,
        contextFiles,
        item,
        memoryContext,
        mergedContext,
        projectPath,
        requestApproval,
        settings,
        signal,
      });

      mergedContext += `\n\n${agent.name}:\n${result.content}`;
      const status = result.failed ? "Failed" : "Completed";
      emit({
        ...updateQueueItem(
          run,
          item.id,
          { status, completedAt: now(), message: result.content },
          null,
        ),
        completedAgents: result.failed
          ? run.completedAgents
          : [...run.completedAgents, agent.name],
        messages: [
          ...run.messages,
          createWorkflowMessage(agent, status, result.content),
        ],
        toolActivities: [...run.toolActivities, ...result.activities],
      });

      await recordTimeline(
        projectPath,
        result.failed ? "agent_failed" : "agent_completed",
        `${agent.name}: ${result.content.slice(0, 180)}`,
      );

      if (result.failed) {
        const debugAgent = agentState.agents.find(
          (candidate) => candidate.id === "debugger-agent" && candidate.enabled,
        );
        if (debugAgent && agent.id !== debugAgent.id) {
          const debugItem = createHandoffItem(debugAgent, result.content);
          emit({ ...run, queue: [...run.queue, debugItem] });
        }
      }
    }

    const finalSummary = [
      `Auto Agent coordinated ${run.completedAgents.length} agent(s).`,
      run.messages.map((message) => `- ${message.agentName}: ${message.content.slice(0, 180)}`).join("\n"),
    ].join("\n\n");
    emit({
      ...run,
      status: run.status === "Cancelled" ? "Cancelled" : "Completed",
      activeAgent: null,
      completedAt: now(),
      finalSummary,
    });
    const logPath = await saveAgentRunLog(projectPath, run);
    emit({ ...run, logPath });
    await recordTimeline(projectPath, "workflow_completed", finalSummary.slice(0, 240));
    return run;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const failedRun = {
      ...run,
      status: "Failed" as const,
      activeAgent: null,
      completedAt: now(),
      finalSummary: message,
    };
    emit(failedRun);
    await saveAgentRunLog(projectPath, failedRun).catch(() => undefined);
    await recordTimeline(projectPath, "agent_failed", message);
    throw error;
  }
}

async function runAgentWithRecovery({
  agent,
  contextFiles,
  item,
  memoryContext,
  mergedContext,
  projectPath,
  requestApproval,
  settings,
  signal,
}: {
  agent: AgentDefinition;
  contextFiles: { projectSummary: string; environmentReport: string };
  item: AgentQueueItem;
  memoryContext: string;
  mergedContext: string;
  projectPath: string;
  requestApproval: (approval: PendingApproval) => Promise<boolean>;
  settings: AppSettings;
  signal?: AbortSignal;
}) {
  try {
    return await runSingleAgent({
      agent,
      contextFiles,
      item,
      memoryContext,
      mergedContext,
      projectPath,
      requestApproval,
      settings,
      signal,
    });
  } catch (firstError) {
    try {
      return await runSingleAgent({
        agent,
        contextFiles,
        item: { ...item, instruction: `${item.instruction}\nRetry after failure. Be conservative.` },
        memoryContext,
        mergedContext,
        projectPath,
        requestApproval,
        settings,
        signal,
      });
    } catch {
      return {
        content: firstError instanceof Error ? firstError.message : String(firstError),
        failed: true,
        activities: [],
      };
    }
  }
}

async function runSingleAgent({
  agent,
  contextFiles,
  item,
  memoryContext,
  mergedContext,
  projectPath,
  requestApproval,
  settings,
  signal,
}: {
  agent: AgentDefinition;
  contextFiles: { projectSummary: string; environmentReport: string };
  item: AgentQueueItem;
  memoryContext: string;
  mergedContext: string;
  projectPath: string;
  requestApproval: (approval: PendingApproval) => Promise<boolean>;
  settings: AppSettings;
  signal?: AbortSignal;
}) {
  const messages: ProviderChatMessage[] = [
    {
      role: "system",
      content: [
        agent.systemPrompt,
        "You are collaborating in a supervised SKP multi-agent workflow.",
        "Do not duplicate work already completed by other agents.",
        "Use tools only when needed and only through SKP structured tool calls.",
        "Before project-specific coding or module development, call check_project_readiness. If readiness is incomplete, stop with status blocked, reason project_not_ready, blockers, and recommendedAction open_environment_setup.",
        "Never read, display, log, summarize, or send secret environment values. Use variable names and redacted readiness status only.",
        "For new framework projects, never manually create app/, src/, routes/, lib/, or config/ as a substitute for Laravel, React/Vite, Node, Flutter, or Tailwind initialization. Use Project Bootstrap tools first when initialization is missing. If dependencies are missing, request structured dependency installation through the Controlled Command Runner, then validate the project and run the environment analyzer before module work.",
        `Available tools:\n${toolInstructions}`,
      ].join("\n\n"),
    },
    {
      role: "system",
      content: `Project summary:\n${contextFiles.projectSummary || "None"}\n\nEnvironment report:\n${contextFiles.environmentReport || "None"}\n\nProject memory:\n${memoryContext || "None"}\n\nPrevious agent results:\n${mergedContext || "None"}`,
    },
    {
      role: "user",
      content: item.instruction,
    },
  ];

  if (agent.id === "coder-agent") {
    const loopResult = await runAgentLoop({
      context: {
        accessMode: settings.accessMode,
        agentId: agent.id,
        chatId: item.id,
        projectPath,
        requestApproval,
      },
      messages,
      onActivitiesChange: () => undefined,
      options: { maxIterations: settings.orchestration.maxToolCalls },
      settings,
      signal,
    });
    const fileChangeCount = loopResult.toolActivities.filter((activity) =>
      ["create_file", "write_file", "edit_file", "create_folder", "delete_file"].includes(activity.tool),
    ).length;
    if (fileChangeCount > settings.orchestration.maxFileChanges) {
      throw new Error("Workflow stopped because file change limit was exceeded.");
    }
    return {
      content: loopResult.finalContent,
      failed: loopResult.toolActivities.some((activity) => activity.status === "failed"),
      activities: loopResult.toolActivities,
    };
  }

  const content = await sendChatCompletion({ messages, settings, signal });
  return { content, failed: false, activities: [] as ToolActivity[] };
}

function updateQueueItem(
  run: AgentWorkflowRun,
  id: string,
  patch: Partial<AgentQueueItem>,
  activeAgent: string | null,
): AgentWorkflowRun {
  return {
    ...run,
    activeAgent,
    status: patch.status === "Waiting Approval" ? "Waiting Approval" : run.status,
    queue: run.queue.map((item) => (item.id === id ? { ...item, ...patch } : item)),
  };
}

function createWorkflowMessage(
  agent: AgentDefinition,
  status: AgentQueueItem["status"],
  content: string,
): AgentWorkflowMessage {
  return {
    id: `${Date.now()}-${agent.id}`,
    agentId: agent.id,
    agentName: agent.name,
    status,
    content,
    timestamp: now(),
  };
}

function createHandoffItem(agent: AgentDefinition, failure: string): AgentQueueItem {
  return {
    id: `${Date.now()}-handoff-${agent.id}`,
    agentId: agent.id,
    agentName: agent.name,
    role: "Failure Recovery",
    instruction: `Another agent failed. Analyze and propose recovery or create a debug task if useful.\n\nFailure:\n${failure}`,
    status: "Pending",
    attempts: 0,
    startedAt: null,
    completedAt: null,
    message: "",
  };
}

function now() {
  return String(Math.floor(Date.now() / 1000));
}
