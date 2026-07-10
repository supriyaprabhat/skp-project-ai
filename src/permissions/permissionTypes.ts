import type { AccessMode } from "../settings/appSettings";

export const permissionActionTypes = [
  "read_file",
  "create_file",
  "edit_file",
  "delete_file",
  "create_folder",
  "run_command",
  "install_package",
  "git_action",
  "docker_action",
  "update_memory",
  "create_task",
  "modify_settings",
] as const;

export type PermissionActionType = (typeof permissionActionTypes)[number];
export type PermissionDecision = "allowed" | "requiresApproval" | "denied";
export type RiskLevel = "low" | "medium" | "high";

export type PermissionCheckResult = {
  actionType: PermissionActionType;
  decision: PermissionDecision;
  riskLevel: RiskLevel;
  message: string;
};

export type PendingApproval = {
  actionType: PermissionActionType;
  description: string;
  riskLevel: RiskLevel;
};

export type PermissionRule = Record<PermissionActionType, PermissionDecision>;

const defaultAccessAllowed = new Set<PermissionActionType>([
  "read_file",
  "create_file",
  "edit_file",
  "create_folder",
  "update_memory",
  "create_task",
]);

export function getLocalPermissionDecision(
  accessMode: AccessMode,
  actionType: PermissionActionType,
): PermissionDecision {
  if (accessMode === "Full Control") {
    return "allowed";
  }

  if (accessMode === "Auto Review") {
    return actionType === "read_file" ? "allowed" : "requiresApproval";
  }

  return defaultAccessAllowed.has(actionType) ? "allowed" : "requiresApproval";
}

export function describeAccessMode(accessMode: AccessMode) {
  if (accessMode === "Full Control") {
    return "Allows all future actions without approval.";
  }

  if (accessMode === "Auto Review") {
    return "Allows read-only access and requires approval for every future change.";
  }

  return "Allows common project reads and safe writes, but asks before destructive, command, Git, Docker, package, or settings actions.";
}

