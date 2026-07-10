export type CommandCategory =
  | "bootstrap"
  | "dependency_install"
  | "validation"
  | "git"
  | "repair";

export type CommandStatus =
  | "queued"
  | "waiting_approval"
  | "running"
  | "success"
  | "failed"
  | "cancelled"
  | "timed_out";

export type CommandRiskLevel = "low" | "medium" | "high";

export type ControlledCommandRequest = {
  id?: string;
  category: CommandCategory;
  executable: string;
  arguments: string[];
  workingDirectory: string;
  environment?: Record<string, string>;
  timeoutSeconds?: number;
  riskLevel: CommandRiskLevel;
  requiresApproval: boolean;
  relatedProjectId?: string | null;
  relatedTaskId?: string | null;
  relatedChatId?: string | null;
};

export type ControlledCommandResult = {
  id: string;
  status: CommandStatus;
  startedAt: string | null;
  completedAt: string | null;
  exitCode: number | null;
  stdout: string[];
  stderr: string[];
  errorMessage: string | null;
  logPath: string | null;
};

export type CommandPolicyResult = {
  allowed: boolean;
  executablePath: string | null;
  message: string;
  riskLevel: CommandRiskLevel;
  blockedPatterns: string[];
};

export type ResolvedExecutable = {
  executable: string;
  path: string | null;
  found: boolean;
  source: string;
  version: string | null;
};

export type DependencyState = {
  status: string;
  projectType: string;
  packageManager: string;
  missingDependencies: string[];
  warnings: string[];
};

export type ProjectValidationResult = {
  commands: ControlledCommandResult[];
  status: string;
};
