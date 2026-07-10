import { invoke } from "@tauri-apps/api/core";
import type { FileExplorerState, FileNode, VsCodeStatus } from "./fileExplorerTypes";
import { loadSettings } from "../settings/settingsStorage";

function savedCliPath() {
  return loadSettings().vscodeCliPath || null;
}

export function getProjectFileTree(projectPath: string) {
  return invoke<FileExplorerState>("get_project_file_tree", { projectPath });
}

export function getProjectFolderNode(projectPath: string, targetPath: string) {
  return invoke<FileNode>("get_project_folder_node", {
    input: { projectPath, targetPath },
  });
}

export function getVsCodeStatus() {
  return invoke<VsCodeStatus>("get_vscode_status", {
    input: { vscodeCliPath: savedCliPath() },
  });
}

export function openProjectInVsCode(projectPath: string) {
  return invoke<void>("open_project_vscode", {
    input: { projectPath, vscodeCliPath: savedCliPath() },
  });
}

export function openFileInVsCode(projectPath: string, targetPath: string) {
  return invoke<void>("open_file_vscode", {
    input: {
      projectPath,
      targetPath,
      vscodeCliPath: savedCliPath(),
    },
  });
}

export function openFileAtLineInVsCode(
  projectPath: string,
  targetPath: string,
  lineNumber: number,
) {
  return invoke<void>("open_file_line_vscode", {
    input: {
      projectPath,
      targetPath,
      lineNumber,
      vscodeCliPath: savedCliPath(),
    },
  });
}

export function revealInWindowsExplorer(projectPath: string, targetPath: string) {
  return invoke<void>("reveal_in_windows_explorer", {
    input: {
      projectPath,
      targetPath,
    },
  });
}

export function recordExplorerAction(
  projectPath: string,
  targetPath: string,
  action: string,
) {
  return invoke<void>("record_explorer_action", {
    input: {
      action,
      projectPath,
      targetPath,
    },
  });
}

export function recordCopiedFilePath(projectPath: string, targetPath: string) {
  return invoke<void>("record_copied_file_path", {
    input: {
      projectPath,
      targetPath,
    },
  });
}
