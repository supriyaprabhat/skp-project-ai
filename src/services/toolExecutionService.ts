import {
  createFile,
  createFolder,
  deleteFile,
  editFile,
  listFiles,
  readFile,
  searchFiles,
  writeFile,
} from "./fileOperationService";
import { rescanEnvironment } from "../environment/environmentService";
import { saveProjectMemoryFile } from "../memory/memoryService";
import { saveProjectTask } from "../tasks/taskService";
import { openFileInVsCode, openProjectInVsCode } from "./vscodeService";
import {
  checkProjectPermission,
  recordProjectApprovalDecision,
} from "../permissions/permissionService";
import type { AccessMode } from "../settings/appSettings";
import type { PermissionActionType } from "../permissions/permissionTypes";
import { recordTimeline } from "./timelineService";
import { createPendingReview, createReviewFromSnapshot } from "./codeReviewService";
import { isKnownTool, toolPermissionMap } from "./toolRegistry";
import {
  assertFrameworkReadyForGeneratedPath,
  detectFrameworkProject,
  generateProjectBootstrapRequest,
  runProjectBootstrap,
  verifyProjectBootstrapTools,
} from "./projectBootstrapService";
import { getEnvironmentSetupState } from "./environmentConfigService";
import {
  cancelProjectCommand,
  checkControlledCommandPolicy,
  executeProjectCommand,
  getProjectDependencyState,
  installProjectMissingDependencies,
  rescanProjectToolchains,
  validateProjectWithCommands,
} from "./commandRunnerService";
import type {
  AgentToolName,
  ToolCall,
  ToolExecutionContext,
  ToolExecutionResult,
} from "../types/toolTypes";
import type { BootstrapProjectType } from "../types/projectBootstrapTypes";
import type { TaskStatus } from "../tasks/taskTypes";

export async function executeToolCall(
  context: ToolExecutionContext,
  call: ToolCall,
): Promise<ToolExecutionResult> {
  if (!isKnownTool(call.tool)) {
    return { success: false, tool: call.tool, error: "Unknown tool." };
  }

  await recordTimeline(context.projectPath, "tool_call_requested", summarizeCall(call));

  const permissionAction = toolPermissionMap[call.tool] as PermissionActionType;
  const permission = await checkProjectPermission(
    context.projectPath,
    context.accessMode as AccessMode,
    permissionAction,
    summarizeCall(call),
  );

  if (permission.decision === "denied") {
    await recordTimeline(context.projectPath, "tool_call_failed", permission.message);
    return { success: false, tool: call.tool, error: permission.message };
  }

  if (permission.decision === "requiresApproval") {
    const approved = await context.requestApproval({
      actionType: permissionAction,
      description: summarizeCall(call),
      riskLevel: permission.riskLevel,
    });
    await recordProjectApprovalDecision(
      context.projectPath,
      permissionAction,
      summarizeCall(call),
      approved,
    );
    await recordTimeline(
      context.projectPath,
      approved ? "tool_call_approved" : "tool_call_rejected",
      summarizeCall(call),
    );
    if (!approved) {
      return { success: false, tool: call.tool, error: "Tool call rejected." };
    }
  }

  try {
    const result = await runTool(context, call);
    await maybeCreatePostToolReview(context, call, result);
    await recordTimeline(context.projectPath, "tool_call_executed", summarizeCall(call));
    return { success: true, tool: call.tool, result };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await recordTimeline(context.projectPath, "tool_call_failed", `${call.tool}: ${message}`);
    return { success: false, tool: call.tool, error: message };
  }
}

async function runTool(context: ToolExecutionContext, call: ToolCall) {
  const args = call.arguments;

  switch (call.tool) {
    case "read_file":
      return readSafeAgentFile(context, safeWorkspacePath(args, "path", true));
    case "list_files":
      return listFiles(context.projectPath);
    case "search_files":
      return searchFiles(context.projectPath, requireString(args, "query"))
        .then((matches) => matches.filter((match) => !isProtectedAgentPath(match.path)));
    case "create_file":
      await assertFrameworkReadyForGeneratedPath(
        context.projectPath,
        safeWorkspacePath(args, "path", false),
      );
      if (context.accessMode === "Auto Review") {
        await createAutoReviewProposal(context, call.tool, args);
        return { reviewStatus: "pending", message: "Change prepared for review." };
      }
      return createFile(
        toFileContext(context),
        safeWorkspacePath(args, "path", false),
        requireString(args, "content"),
      );
    case "write_file":
      await assertFrameworkReadyForGeneratedPath(
        context.projectPath,
        safeWorkspacePath(args, "path", false),
      );
      if (context.accessMode === "Auto Review") {
        await createAutoReviewProposal(context, call.tool, args);
        return { reviewStatus: "pending", message: "Change prepared for review." };
      }
      return writeFile(
        toFileContext(context),
        safeWorkspacePath(args, "path", false),
        requireString(args, "content"),
      );
    case "edit_file":
      await assertFrameworkReadyForGeneratedPath(
        context.projectPath,
        safeWorkspacePath(args, "path", true),
      );
      if (context.accessMode === "Auto Review") {
        const before = await readFile(toFileContext(context), safeWorkspacePath(args, "path", true))
          .then((result) => result.content)
          .catch(() => "");
        await createPendingReview(toFileContext(context), {
          actionType: call.tool,
          afterContent: before.replace(requireString(args, "findText"), requireString(args, "replaceText")),
          agentId: context.agentId,
          chatId: context.chatId,
          filePath: safeWorkspacePath(args, "path", true),
          taskId: context.taskId,
        });
        return { reviewStatus: "pending", message: "Change prepared for review." };
      }
      return editFile(
        toFileContext(context),
        safeWorkspacePath(args, "path", false),
        requireString(args, "findText"),
        requireString(args, "replaceText"),
      );
    case "create_folder":
      await assertFrameworkReadyForGeneratedPath(
        context.projectPath,
        safeWorkspacePath(args, "path", false),
      );
      return createFolder(toFileContext(context), safeWorkspacePath(args, "path", false));
    case "delete_file":
      if (context.accessMode === "Auto Review") {
        await createAutoReviewProposal(context, call.tool, {
          ...args,
          content: "",
        });
        return { reviewStatus: "pending", message: "Delete prepared for review." };
      }
      return deleteFile(toFileContext(context), safeWorkspacePath(args, "path", false));
    case "create_task":
      return saveProjectTask(context.projectPath, {
        title: requireString(args, "title"),
        description: optionalString(args, "description"),
        status: "Todo",
        assignedAgent: optionalString(args, "assignedAgent"),
        relatedChatId: context.chatId,
        relatedFiles: [],
      });
    case "update_task":
      return saveProjectTask(context.projectPath, {
        id: requireString(args, "id"),
        title: requireString(args, "title"),
        description: optionalString(args, "description"),
        status: (optionalString(args, "status") || "Todo") as TaskStatus,
        assignedAgent: optionalString(args, "assignedAgent"),
        relatedChatId: context.chatId,
        relatedFiles: [],
      });
    case "update_memory":
      return saveProjectMemoryFile(
        context.projectPath,
        requireString(args, "fileName"),
        requireString(args, "content"),
      );
    case "generate_environment_report":
      return rescanEnvironment(context.projectPath);
    case "check_project_readiness":
      return getEnvironmentSetupState(context.projectPath).then((state) => ({
        readiness: state.readiness,
        envFiles: state.envFiles,
        variables: state.variables.map((variable) => ({
          key: variable.key,
          required: variable.required,
          sensitive: variable.sensitive,
          category: variable.category,
          status: variable.status,
          source: variable.source,
        })),
        database: state.database,
      }));
    case "detect_project_initialization":
      return detectFrameworkProject(context.projectPath);
    case "generate_project_bootstrap_request":
      return generateProjectBootstrapRequest(
        context.projectPath,
        requireProjectType(args),
        optionalString(args, "projectName"),
      );
    case "verify_bootstrap_tools":
      return verifyProjectBootstrapTools(
        context.projectPath,
        requireProjectType(args),
        optionalString(args, "projectName"),
      );
    case "run_project_bootstrap":
      return runProjectBootstrap(
        context.projectPath,
        requireProjectType(args),
        optionalString(args, "projectName"),
        optionalBoolean(args, "installDependencies", true),
      );
    case "detect_toolchain":
      return rescanProjectToolchains();
    case "request_command":
      return executeStructuredCommandTool(context, args);
    case "cancel_command":
      await cancelProjectCommand(requireString(args, "commandId"));
      return { status: "cancel_requested" };
    case "get_command_status":
      return {
        status: "Command status is available in command logs after execution.",
        commandId: requireString(args, "commandId"),
      };
    case "install_dependencies":
      await requestExplicitCommandApproval(
        context,
        "install_package",
        "Install missing project dependencies through the Controlled Command Runner.",
        "medium",
      );
      return installProjectMissingDependencies(context.projectPath);
    case "validate_project":
      await recordTimeline(
        context.projectPath,
        "project_validation_command_started",
        "Project validation requested by agent.",
      );
      return validateProjectWithCommands(context.projectPath);
    case "repair_project": {
      await requestExplicitCommandApproval(
        context,
        "run_command",
        "Run project repair through structured Controlled Command Runner workflows.",
        "high",
      );
      const dependencyState = await getProjectDependencyState(context.projectPath);
      const installResults = await installProjectMissingDependencies(context.projectPath);
      const validation = await validateProjectWithCommands(context.projectPath);
      return { dependencyState, installResults, validation };
    }
    case "open_project_in_vscode":
      return openProjectInVsCode(context.projectPath);
    case "open_file_in_vscode":
      return openFileInVsCode(context.projectPath, safeWorkspacePath(args, "path", true));
    default:
      throw new Error(`Unsupported tool: ${(call as { tool: AgentToolName }).tool}`);
  }
}

async function readSafeAgentFile(context: ToolExecutionContext, targetPath: string) {
  if (isEnvFilePath(targetPath)) {
    throw new Error(
      "Environment files may contain secrets and cannot be read by AI tools. Use check_project_readiness for redacted variable names and status.",
    );
  }
  if (isProtectedAgentPath(targetPath)) {
    await recordTimeline(context.projectPath, "protected_file_access_rejected", targetPath);
    throw new Error(
      "Protected files cannot be read by AI tools. Use dedicated SKP workflows that return redacted metadata instead of secret values.",
    );
  }
  return readFile(toFileContext(context), targetPath);
}

function isEnvFilePath(path: string) {
  const fileName = path.replace(/\\/g, "/").split("/").pop() ?? "";
  return fileName === ".env" || fileName.startsWith(".env.");
}

function isProtectedAgentPath(path: string) {
  const normalized = path.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
  const fileName = normalized.split("/").pop() ?? "";
  return (
    normalized === ".git" ||
    normalized.startsWith(".git/") ||
    normalized === ".skp/backups" ||
    normalized.startsWith(".skp/backups/") ||
    normalized === ".skp/snapshots" ||
    normalized.startsWith(".skp/snapshots/") ||
    isEnvFilePath(normalized) ||
    fileName.endsWith(".pem") ||
    fileName.endsWith(".key") ||
    fileName.endsWith(".p12") ||
    fileName.endsWith(".pfx") ||
    fileName.endsWith(".keystore") ||
    fileName === "id_rsa" ||
    fileName === "id_ed25519" ||
    fileName === "credentials.json" ||
    (fileName.startsWith("service-account") && fileName.endsWith(".json"))
  );
}

async function executeStructuredCommandTool(
  context: ToolExecutionContext,
  args: Record<string, unknown>,
) {
  const request = {
        id: `agent-command-${Date.now()}`,
        category: requireCommandCategory(args),
        executable: requireString(args, "executable"),
        arguments: requireStringArray(args, "arguments"),
        workingDirectory: resolveCommandWorkingDirectory(context.projectPath, args),
        environment: {},
        timeoutSeconds: optionalNumber(args, "timeoutSeconds", 900),
        riskLevel: requireRiskLevel(args),
        requiresApproval: true,
        relatedProjectId: context.projectPath,
        relatedTaskId: context.taskId ?? null,
        relatedChatId: context.chatId,
      };

  await recordTimeline(context.projectPath, "command_requested", summarizeCommandRequest(request));
  const policy = await checkControlledCommandPolicy(request);
  await recordTimeline(context.projectPath, "command_policy_checked", policy.message);
  if (!policy.allowed) {
    throw new Error(policy.message);
  }
  if (request.category === "dependency_install" || request.category === "repair") {
    await requestExplicitCommandApproval(
      context,
      request.category === "dependency_install" ? "install_package" : "run_command",
      summarizeCommandRequest(request),
      request.riskLevel,
    );
  }
  await recordTimeline(context.projectPath, "command_started", summarizeCommandRequest(request));
  const result = await executeProjectCommand(request);
  await recordTimeline(
    context.projectPath,
    result.status === "success" ? "command_completed" : `command_${result.status}`,
    summarizeCommandRequest(request),
  );
  return result;
}

async function requestExplicitCommandApproval(
  context: ToolExecutionContext,
  actionType: PermissionActionType,
  description: string,
  riskLevel: "low" | "medium" | "high",
) {
  await recordTimeline(context.projectPath, "command_approval_requested", description);
  const approved = await context.requestApproval({
    actionType,
    description,
    riskLevel,
  });
  await recordProjectApprovalDecision(context.projectPath, actionType, description, approved);
  await recordTimeline(
    context.projectPath,
    approved ? "command_approved" : "command_rejected",
    description,
  );
  if (!approved) {
    throw new Error("Command rejected.");
  }
}

function summarizeCommandRequest(request: {
  executable: string;
  arguments: string[];
  category: string;
}) {
  return `${request.category}: ${[request.executable, ...request.arguments].join(" ")}`;
}

async function createAutoReviewProposal(
  context: ToolExecutionContext,
  actionType: AgentToolName,
  args: Record<string, unknown>,
) {
  await createPendingReview(toFileContext(context), {
    actionType,
    afterContent: optionalString(args, "content"),
    agentId: context.agentId,
    chatId: context.chatId,
    filePath: safeWorkspacePath(args, "path", actionType === "delete_file"),
    taskId: context.taskId,
  });
  await recordTimeline(context.projectPath, "code_review_created", summarizeTool(actionType, args));
}

async function maybeCreatePostToolReview(
  context: ToolExecutionContext,
  call: ToolCall,
  result: unknown,
) {
  if (!["create_file", "write_file", "edit_file", "delete_file"].includes(call.tool)) {
    return;
  }
  if (
    typeof result === "object" &&
    result !== null &&
    "id" in result &&
    "filePath" in result
  ) {
    await createReviewFromSnapshot(
      toFileContext(context),
      result as never,
      context.agentId,
      context.taskId,
      context.chatId,
    )
      .catch(() => undefined);
  }
}

function summarizeTool(tool: AgentToolName, args: Record<string, unknown>) {
  return `${tool} ${typeof args.path === "string" ? args.path : ""}`.trim();
}

function toFileContext(context: ToolExecutionContext) {
  return {
    accessMode: context.accessMode,
    projectPath: context.projectPath,
    requestApproval: context.requestApproval,
  };
}

function requireString(args: Record<string, unknown>, key: string) {
  const value = args[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Tool argument "${key}" is required.`);
  }
  return value;
}

function safeWorkspacePath(
  args: Record<string, unknown>,
  key: string,
  allowReadSkp: boolean,
) {
  const value = requireString(args, key).replace(/\\/g, "/");
  if (value.startsWith("/") || /^[a-zA-Z]:\//.test(value)) {
    throw new Error("Tool paths must be project-relative.");
  }
  if (value.split("/").includes("..")) {
    throw new Error("Tool paths cannot use parent directory traversal.");
  }
  if (isProtectedAgentPath(value)) {
    throw new Error(
      "Protected files and folders cannot be accessed by agent tools. Use Project Setup, Memory, Tasks, Reports, or a review workflow that returns redacted metadata.",
    );
  }
  if (!allowReadSkp && (value === ".skp" || value.startsWith(".skp/"))) {
    throw new Error(
      "Tools cannot edit .skp internals directly. Use memory, task, or report tools.",
    );
  }
  return value;
}

function optionalString(args: Record<string, unknown>, key: string) {
  const value = args[key];
  return typeof value === "string" ? value : "";
}

function optionalBoolean(
  args: Record<string, unknown>,
  key: string,
  fallback: boolean,
) {
  const value = args[key];
  return typeof value === "boolean" ? value : fallback;
}

function optionalNumber(
  args: Record<string, unknown>,
  key: string,
  fallback: number,
) {
  const value = args[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function requireStringArray(args: Record<string, unknown>, key: string) {
  const value = args[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`Tool argument "${key}" must be a string array.`);
  }
  return value as string[];
}

function requireCommandCategory(args: Record<string, unknown>) {
  const value = optionalString(args, "category") || "validation";
  const allowed = ["bootstrap", "dependency_install", "validation", "git", "repair"];
  if (!allowed.includes(value)) {
    throw new Error(`Unsupported command category: ${value}`);
  }
  return value as "bootstrap" | "dependency_install" | "validation" | "git" | "repair";
}

function requireRiskLevel(args: Record<string, unknown>) {
  const value = optionalString(args, "riskLevel") || "medium";
  const allowed = ["low", "medium", "high"];
  if (!allowed.includes(value)) {
    throw new Error(`Unsupported risk level: ${value}`);
  }
  return value as "low" | "medium" | "high";
}

function resolveCommandWorkingDirectory(
  projectPath: string,
  args: Record<string, unknown>,
) {
  const value = optionalString(args, "workingDirectory") || ".";
  const normalized = value.replace(/\\/g, "/");
  if (normalized === ".") {
    return projectPath;
  }
  if (normalized.startsWith("/") || /^[a-zA-Z]:\//.test(normalized)) {
    throw new Error("Command workingDirectory must be project-relative.");
  }
  if (normalized.split("/").includes("..")) {
    throw new Error("Command workingDirectory cannot use parent traversal.");
  }
  return `${projectPath}\\${normalized.replace(/\//g, "\\")}`;
}

function requireProjectType(args: Record<string, unknown>) {
  const value = requireString(args, "projectType");
  const allowed: BootstrapProjectType[] = [
    "laravel",
    "node",
    "react-vite",
    "flutter",
    "html",
    "tailwind",
    "laravel-saas",
    "react-dashboard",
    "crm",
    "portfolio",
  ];
  if (!allowed.includes(value as BootstrapProjectType)) {
    throw new Error(`Unsupported projectType: ${value}`);
  }
  return value as BootstrapProjectType;
}

export function summarizeCall(call: ToolCall) {
  const path =
    typeof call.arguments.path === "string"
      ? ` ${call.arguments.path}`
      : typeof call.arguments.title === "string"
        ? ` ${call.arguments.title}`
        : "";
  return `${call.tool}${path}`;
}

export function summarizeResult(result: ToolExecutionResult) {
  if (!result.success) {
    return result.error ?? "Tool failed.";
  }
  const text = JSON.stringify(result.result);
  return text.length > 240 ? `${text.slice(0, 240)}...` : text;
}
