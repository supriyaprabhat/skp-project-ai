import { saveProjectTask } from "../tasks/taskService";
import type { StructuredPlan } from "../types/planTypes";
import { recordTimeline } from "./timelineService";

const convertedPlansKey = "skp.converted-chat-plans.v1";

export async function convertChatPlanToTasks(
  projectPath: string,
  planId: string,
  chatId: string,
  plan: StructuredPlan,
) {
  if (isPlanConverted(projectPath, planId)) {
    throw new Error("This plan was already converted to tasks.");
  }

  const selectedTasks = plan.tasks.filter((task) => task.selected);
  for (const task of selectedTasks) {
    await saveProjectTask(projectPath, {
      title: task.title,
      description: [
        task.description,
        `Priority: ${task.priority}`,
        `Phase: ${task.phase}`,
        task.dependencies.length > 0
          ? `Dependencies: ${task.dependencies.join(", ")}`
          : "",
        `Plan: ${planId}`,
      ]
        .filter(Boolean)
        .join("\n"),
      status: "Todo",
      assignedAgent: task.assignedAgent,
      relatedChatId: chatId,
      relatedFiles: task.relatedFiles,
    });
    await recordTimeline(projectPath, "task_created_from_chat_plan", task.title);
  }

  markPlanConverted(projectPath, planId);
  await recordTimeline(projectPath, "plan_converted_to_tasks", planId);
  return selectedTasks.length;
}

export function isPlanConverted(projectPath: string, planId: string) {
  return loadConvertedPlanIds(projectPath).includes(planId);
}

function markPlanConverted(projectPath: string, planId: string) {
  const ids = loadConvertedPlanIds(projectPath);
  if (!ids.includes(planId)) {
    window.localStorage.setItem(
      storageKey(projectPath),
      JSON.stringify([...ids, planId]),
    );
  }
}

function loadConvertedPlanIds(projectPath: string) {
  try {
    const raw = window.localStorage.getItem(storageKey(projectPath));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function storageKey(projectPath: string) {
  return `${convertedPlansKey}.${projectPath}`;
}
