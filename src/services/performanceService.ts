import { invoke } from "@tauri-apps/api/core";
import type { CleanupResult, PerformanceMetrics } from "../types/performanceTypes";

export function getPerformanceMetrics(projectPath: string) {
  return invoke<PerformanceMetrics>("get_performance_metrics", {
    input: { projectPath },
  });
}

export function cleanupOldBackups(projectPath: string, retentionDays: number) {
  return invoke<CleanupResult>("cleanup_project_backups", {
    input: { projectPath, retentionDays },
  });
}
