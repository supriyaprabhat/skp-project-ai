import { invoke } from "@tauri-apps/api/core";
import type { TaskDraft, TaskState, TaskStatus } from "./taskTypes";

export function getTaskState(projectPath: string) {
  return invoke<TaskState>("get_task_state", { projectPath });
}

export function saveProjectTask(projectPath: string, draft: TaskDraft) {
  return invoke<TaskState>("save_project_task", {
    input: {
      projectPath,
      id: draft.id,
      title: draft.title,
      description: draft.description,
      status: draft.status,
      assignedAgent: draft.assignedAgent,
      relatedChatId: draft.relatedChatId,
      relatedFiles: draft.relatedFiles,
    },
  });
}

export function moveProjectTask(
  projectPath: string,
  taskId: string,
  status: TaskStatus,
) {
  return invoke<TaskState>("move_project_task", {
    input: {
      projectPath,
      taskId,
      status,
    },
  });
}

export function deleteProjectTask(projectPath: string, taskId: string) {
  return invoke<TaskState>("delete_project_task", {
    input: {
      projectPath,
      taskId,
    },
  });
}

