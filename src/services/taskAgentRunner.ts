import type { AgentDefinition } from "../agents/agentTypes";
import type { ProviderChatMessage } from "../chat/chatTypes";
import { getProjectMemoryContext } from "../memory/memoryService";
import type { AppSettings } from "../settings/appSettings";
import type { ProjectTask } from "../tasks/taskTypes";
import type { TaskExecutionLogEntry, TaskExecutionResult } from "../types/taskExecutionTypes";
import type { PendingApproval } from "../permissions/permissionTypes";
import type { ToolActivity } from "../types/toolTypes";
import { runAgentLoop } from "./agentLoopService";
import { getTaskExecutionContext, saveTaskExecutionLog, createLogEntry } from "./taskExecutionService";
import { recordTimeline } from "./timelineService";
import { toolInstructions } from "./toolRegistry";

type RunTaskAgentInput = {
  accessMode: string;
  agent: AgentDefinition | null;
  agentLabel: string;
  projectPath: string;
  requestApproval: (approval: PendingApproval) => Promise<boolean>;
  settings: AppSettings;
  task: ProjectTask;
  useProjectMemory: boolean;
  onActivitiesChange: (activities: ToolActivity[]) => void;
  onLog: (entry: TaskExecutionLogEntry) => void;
};

export async function runTaskAgent({
  accessMode,
  agent,
  agentLabel,
  onActivitiesChange,
  onLog,
  projectPath,
  requestApproval,
  settings,
  task,
  useProjectMemory,
}: RunTaskAgentInput): Promise<TaskExecutionResult> {
  const executionId = `exec-${Date.now()}`;
  const logEntries: TaskExecutionLogEntry[] = [];
  const appendLog = (entry: TaskExecutionLogEntry) => {
    logEntries.push(entry);
    onLog(entry);
  };

  appendLog(createLogEntry("info", `Execution started with ${agentLabel}.`));
  const contextFiles = await getTaskExecutionContext(projectPath);
  const memoryContext = useProjectMemory
    ? await getProjectMemoryContext(projectPath).catch(() => "")
    : "";

  const messages: ProviderChatMessage[] = [
    {
      role: "system",
      content: [
        agent?.systemPrompt ?? "You are an SKP task execution agent.",
        "Execute only the approved task using SKP tools. Do not run shell commands. Do not claim work is complete unless tool calls have completed or the task required no file changes.",
        "If information is missing, say BLOCKED and explain what is needed. If coding is required, use file operation tools only; the file engine creates backups and snapshots.",
        "Before project-specific coding, call check_project_readiness. If readiness is incomplete, stop with status blocked, reason project_not_ready, the blocker list, and recommendedAction open_environment_setup.",
        "Never read, display, log, summarize, or send secret environment values. Use redacted readiness metadata only.",
        "For new Laravel, Node.js, React/Vite, Flutter, Tailwind, or template projects, never create app/, src/, routes/, lib/, or config/ manually. Detect initialization first, then use Project Bootstrap tools, install dependencies through the Controlled Command Runner, validate the project, and run the environment analyzer before creating project modules.",
        `Available tools:\n${toolInstructions}`,
      ].join("\n\n"),
    },
    {
      role: "system",
      content: `Project summary:\n${contextFiles.projectSummary || "No project summary found."}\n\nEnvironment report:\n${contextFiles.environmentReport || "No environment report found."}\n\nProject memory:\n${memoryContext || "Project memory not enabled or empty."}`,
    },
    {
      role: "user",
      content: [
        "Execute this approved Task Board item step-by-step.",
        `Task ID: ${task.id}`,
        `Title: ${task.title}`,
        `Description:\n${task.description || "No description."}`,
        `Related files: ${task.relatedFiles.join(", ") || "None"}`,
        "",
        "Start by planning the minimum safe tool calls. Use JSON tool calls when action is needed. Finish with a concise final result.",
      ].join("\n"),
    },
  ];

  let approvalRejected = false;
  const loopResult = await runAgentLoop({
    context: {
      accessMode,
      agentId: agent?.id ?? null,
      chatId: task.relatedChatId || `task-${task.id}`,
      projectPath,
      requestApproval: async (approval) => {
        appendLog(createLogEntry("approval", `${approval.actionType}: ${approval.description}`));
        const approved = await requestApproval(approval);
        if (!approved) {
          approvalRejected = true;
        }
        return approved;
      },
      taskId: task.id,
    },
    messages,
    onActivitiesChange: (activities) => {
      onActivitiesChange(activities);
      for (const activity of activities) {
        if (activity.status === "completed" || activity.status === "failed") {
          appendLog(createLogEntry("tool", `${activity.tool}: ${activity.status}`));
        }
      }
    },
    options: { maxIterations: 5 },
    settings,
  });

  const changedFiles = changedFilesFromActivities(loopResult.toolActivities);
  const status = approvalRejected
    ? "blocked"
    : isBlocked(loopResult.finalContent)
      ? "blocked"
      : loopResult.toolActivities.some((activity) => activity.status === "failed")
        ? "failed"
        : "completed";

  for (const file of changedFiles) {
    appendLog(createLogEntry("file_change", file));
  }
  if (changedFiles.length > 0) {
    appendLog(createLogEntry("snapshot", "Snapshots created by file operation service."));
    appendLog(createLogEntry("backup", "Backups created by file operation service."));
  }
  appendLog(
    createLogEntry(
      status === "completed" ? "success" : status === "blocked" ? "approval" : "error",
      loopResult.finalContent,
    ),
  );

  const result: TaskExecutionResult = {
    executionId,
    status,
    finalResult: loopResult.finalContent,
    changedFiles,
    toolActivities: loopResult.toolActivities,
    logEntries,
    logPath: null,
  };
  const logPath = await saveTaskExecutionLog(projectPath, task.id, executionId, result);
  await recordTimeline(projectPath, `task_execution_${status}`, task.title);
  return { ...result, logPath };
}

function isBlocked(content: string) {
  return /\b(blocked|missing information|need clarification|approval rejected)\b/i.test(content);
}

function changedFilesFromActivities(activities: ToolActivity[]) {
  const files = new Set<string>();
  for (const activity of activities) {
    if (!["create_file", "write_file", "edit_file", "create_folder", "delete_file"].includes(activity.tool)) {
      continue;
    }
    const text = `${activity.inputSummary} ${activity.resultSummary ?? ""}`;
    for (const match of text.matchAll(/(?:filePath|relativePath|path)["':\s]+([A-Za-z0-9_./\\-]+)/g)) {
      files.add(match[1].replace(/\\/g, "/"));
    }
    const pathMatch = activity.inputSummary.match(/\s([^ ]+)$/);
    if (pathMatch?.[1]) {
      files.add(pathMatch[1].replace(/\\/g, "/"));
    }
  }
  return [...files];
}
