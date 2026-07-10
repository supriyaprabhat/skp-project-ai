import { invoke } from "@tauri-apps/api/core";
import type { AccessMode } from "../settings/appSettings";
import {
  checkProjectPermission,
  recordProjectApprovalDecision,
} from "../permissions/permissionService";
import type { PermissionActionType } from "../permissions/permissionTypes";
import type {
  FileListResult,
  FileOperationContext,
  FileSearchMatch,
  FileTextResult,
} from "../types/fileOperationTypes";
import type {
  BackupMetadata,
  FileOperationSummary,
  SnapshotMetadata,
} from "../types/snapshotTypes";

async function ensurePermission(
  context: FileOperationContext,
  actionType: PermissionActionType,
  description: string,
) {
  const result = await checkProjectPermission(
    context.projectPath,
    context.accessMode as AccessMode,
    actionType,
    description,
  );

  if (result.decision === "denied") {
    throw new Error(result.message);
  }

  if (result.decision === "requiresApproval") {
    const approved = context.requestApproval
      ? await context.requestApproval({
          actionType,
          description,
          riskLevel: result.riskLevel,
        })
      : false;
    await recordProjectApprovalDecision(
      context.projectPath,
      actionType,
      description,
      approved,
    );
    if (!approved) {
      throw new Error(`${actionType} was rejected.`);
    }
  }
}

export async function readFile(context: FileOperationContext, targetPath: string) {
  await ensurePermission(context, "read_file", `Read ${targetPath}`);
  return invoke<FileTextResult>("file_read", {
    input: { projectPath: context.projectPath, targetPath },
  });
}

export async function writeFile(
  context: FileOperationContext,
  targetPath: string,
  content: string,
) {
  await ensurePermission(context, "edit_file", `Write ${targetPath}`);
  return invoke<SnapshotMetadata>("file_write", {
    input: { projectPath: context.projectPath, targetPath, content },
  });
}

export async function editFile(
  context: FileOperationContext,
  targetPath: string,
  findText: string,
  replaceText: string,
) {
  await ensurePermission(context, "edit_file", `Edit ${targetPath}`);
  return invoke<SnapshotMetadata>("file_edit", {
    input: { projectPath: context.projectPath, targetPath, findText, replaceText },
  });
}

export async function createFile(
  context: FileOperationContext,
  targetPath: string,
  content: string,
) {
  await ensurePermission(context, "create_file", `Create ${targetPath}`);
  return invoke<SnapshotMetadata>("file_create", {
    input: { projectPath: context.projectPath, targetPath, content },
  });
}

export async function createFolder(context: FileOperationContext, targetPath: string) {
  await ensurePermission(context, "create_folder", `Create folder ${targetPath}`);
  return invoke<SnapshotMetadata>("folder_create", {
    input: { projectPath: context.projectPath, targetPath },
  });
}

export async function deleteFile(context: FileOperationContext, targetPath: string) {
  await ensurePermission(context, "delete_file", `Delete ${targetPath}`);
  return invoke<SnapshotMetadata>("file_delete", {
    input: { projectPath: context.projectPath, targetPath },
  });
}

export function listFiles(projectPath: string) {
  return invoke<FileListResult>("files_list", { projectPath });
}

export function searchFiles(projectPath: string, query: string) {
  return invoke<FileSearchMatch[]>("files_search", {
    input: { projectPath, query },
  });
}

export async function restoreSnapshot(context: FileOperationContext, snapshotId: string) {
  await ensurePermission(context, "edit_file", `Restore snapshot ${snapshotId}`);
  return invoke<SnapshotMetadata>("restore_project_snapshot", {
    input: { projectPath: context.projectPath, snapshotId },
  });
}

export function getFileOperationSummary(projectPath: string) {
  return invoke<FileOperationSummary>("get_file_operation_summary", { projectPath });
}

export function listSnapshots(projectPath: string) {
  return invoke<SnapshotMetadata[]>("list_snapshots", { projectPath });
}

export function getSnapshotFile(projectPath: string, snapshotId: string) {
  return invoke<FileTextResult>("get_snapshot_file", {
    input: { projectPath, snapshotId },
  });
}

export function listBackups(projectPath: string) {
  return invoke<BackupMetadata[]>("list_backups", { projectPath });
}

export async function restoreBackup(context: FileOperationContext, backupId: string) {
  await ensurePermission(context, "edit_file", `Restore backup ${backupId}`);
  return invoke<BackupMetadata>("restore_project_backup", {
    input: { projectPath: context.projectPath, backupId },
  });
}

export function deleteBackup(projectPath: string, backupId: string) {
  return invoke<BackupMetadata[]>("delete_project_backup", {
    input: { projectPath, backupId },
  });
}

