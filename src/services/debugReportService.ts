import { invoke } from "@tauri-apps/api/core";
import type { DebugAnalysis, DebugReport, DebugReportState } from "../types/debugTypes";

export function getDebugReportState(projectPath: string) {
  return invoke<DebugReportState>("get_debug_report_state", {
    input: { projectPath },
  });
}

export function saveDebugReport(
  projectPath: string,
  analysis: DebugAnalysis,
  chatId: string | null,
  agentId: string,
) {
  return invoke<DebugReport>("save_project_debug_report", {
    input: { projectPath, analysis, chatId, agentId },
  });
}

export function updateDebugReportStatus(
  projectPath: string,
  reportId: string,
  status: string,
  taskId: string | null = null,
) {
  return invoke<DebugReport>("update_project_debug_report_status", {
    input: { projectPath, reportId, status, taskId },
  });
}
