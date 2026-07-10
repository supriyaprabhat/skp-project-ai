import { invoke } from "@tauri-apps/api/core";
import type { VsCodeIntegrationState, VsCodeStatus } from "../types/vscodeTypes";
import { loadSettings } from "../settings/settingsStorage";

function savedCliPath() {
  return loadSettings().vscodeCliPath || null;
}

export function getVsCodeStatus() {
  return invoke<VsCodeStatus>("get_vscode_status", {
    input: { vscodeCliPath: savedCliPath() },
  });
}

export function getVsCodeIntegration(projectPath: string) {
  return invoke<VsCodeIntegrationState>("get_vscode_integration", {
    projectPath,
    vscodeCliPath: savedCliPath(),
  });
}

export function selectVsCodeCli() {
  return invoke<string | null>("select_vscode_cli", {
    title: "Select VS Code CLI (code.cmd)",
  });
}

export function testVsCodeCli(vscodeCliPath: string) {
  return invoke<VsCodeStatus>("test_vscode_cli", {
    input: { vscodeCliPath },
  });
}

export function openProjectInVsCode(projectPath: string) {
  return invoke<void>("open_project_vscode", {
    input: { projectPath, vscodeCliPath: savedCliPath() },
  });
}

export function openFileInVsCode(projectPath: string, targetPath: string) {
  return invoke<void>("open_file_vscode", {
    input: { projectPath, targetPath, vscodeCliPath: savedCliPath() },
  });
}

export function openFileAtLineInVsCode(
  projectPath: string,
  targetPath: string,
  lineNumber: number,
) {
  return invoke<void>("open_file_line_vscode", {
    input: { projectPath, targetPath, lineNumber, vscodeCliPath: savedCliPath() },
  });
}

export function openVsCodeTerminal(projectPath: string) {
  return invoke<void>("open_vscode_terminal", {
    input: { projectPath, vscodeCliPath: savedCliPath() },
  });
}

export function revealInWindowsExplorer(projectPath: string, targetPath: string) {
  return invoke<void>("reveal_in_windows_explorer", {
    input: { projectPath, targetPath },
  });
}

export function recordCopiedFilePath(projectPath: string, targetPath: string) {
  return invoke<void>("record_copied_file_path", {
    input: { projectPath, targetPath },
  });
}
