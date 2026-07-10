import { invoke } from "@tauri-apps/api/core";
import type { TaskExecutionContextFiles, TaskExecutionLogEntry, TaskExecutionResult } from "../types/taskExecutionTypes";

export function getTaskExecutionContext(projectPath: string) {
  return invoke<TaskExecutionContextFiles>("get_task_execution_context", {
    input: { projectPath },
  });
}

export async function saveTaskExecutionLog(
  projectPath: string,
  taskId: string,
  executionId: string,
  payload: unknown,
) {
  return invoke<string>("save_project_task_execution_log", {
    input: {
      projectPath,
      taskId,
      executionId,
      content: JSON.stringify(payload, null, 2),
    },
  });
}

export function createLogEntry(
  type: TaskExecutionLogEntry["type"],
  message: string,
): TaskExecutionLogEntry {
  return {
    timestamp: String(Math.floor(Date.now() / 1000)),
    type,
    message,
  };
}

export function extractChangedFiles(result: TaskExecutionResult | null) {
  return result?.changedFiles ?? [];
}
