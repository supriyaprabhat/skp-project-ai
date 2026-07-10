import { invoke } from "@tauri-apps/api/core";
import type { AccessMode } from "../settings/appSettings";
import type {
  PermissionActionType,
  PermissionCheckResult,
} from "./permissionTypes";

export function checkProjectPermission(
  projectPath: string,
  accessMode: AccessMode,
  actionType: PermissionActionType,
  description: string,
) {
  return invoke<PermissionCheckResult>("check_project_permission", {
    input: {
      projectPath,
      accessMode,
      actionType,
      description,
    },
  });
}

export function recordProjectApprovalDecision(
  projectPath: string,
  actionType: PermissionActionType,
  description: string,
  approved: boolean,
) {
  return invoke<void>("record_project_approval_decision", {
    input: {
      projectPath,
      actionType,
      description,
      approved,
    },
  });
}

