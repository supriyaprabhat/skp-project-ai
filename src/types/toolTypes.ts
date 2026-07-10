import type { PendingApproval } from "../permissions/permissionTypes";

export const agentToolNames = [
  "read_file",
  "list_files",
  "search_files",
  "create_file",
  "write_file",
  "edit_file",
  "create_folder",
  "delete_file",
  "create_task",
  "update_task",
  "update_memory",
  "generate_environment_report",
  "check_project_readiness",
  "detect_project_initialization",
  "generate_project_bootstrap_request",
  "verify_bootstrap_tools",
  "run_project_bootstrap",
  "detect_toolchain",
  "request_command",
  "cancel_command",
  "get_command_status",
  "install_dependencies",
  "validate_project",
  "repair_project",
  "open_project_in_vscode",
  "open_file_in_vscode",
] as const;

export type AgentToolName = (typeof agentToolNames)[number];

export type ToolCall = {
  tool: AgentToolName;
  arguments: Record<string, unknown>;
};

export type ToolExecutionResult = {
  success: boolean;
  tool: AgentToolName;
  result?: unknown;
  error?: string;
};

export type ToolActivity = {
  id: string;
  tool: AgentToolName;
  status: "requested" | "approved" | "rejected" | "executing" | "completed" | "failed";
  inputSummary: string;
  resultSummary?: string;
  error?: string;
};

export type ToolExecutionContext = {
  accessMode: string;
  agentId?: string | null;
  chatId: string;
  projectPath: string;
  requestApproval: (approval: PendingApproval) => Promise<boolean>;
  taskId?: string | null;
};
