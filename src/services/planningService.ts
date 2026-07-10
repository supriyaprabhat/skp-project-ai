import { saveProjectTask } from "../tasks/taskService";
import type { StructuredPlan } from "../types/planTypes";
import { recordTimeline } from "./timelineService";
import { convertChatPlanToTasks } from "./chatPlanTaskService";

export async function convertPlanToTasks(
  projectPath: string,
  planId: string,
  plan: StructuredPlan,
) {
  const selectedTasks = plan.tasks.filter((task) => task.selected);

  for (const task of selectedTasks) {
    await saveProjectTask(projectPath, {
      title: task.title,
      description: [
        task.description,
        `Priority: ${task.priority}`,
        task.dependencies.length > 0
          ? `Dependencies: ${task.dependencies.join(", ")}`
          : "",
        `Plan: ${planId}`,
      ]
        .filter(Boolean)
        .join("\n"),
      status: "Todo",
      assignedAgent: task.assignedAgent,
      relatedChatId: "",
      relatedFiles: task.relatedFiles,
    });
    await recordTimeline(projectPath, "task_created_from_plan", task.title);
  }

  await recordTimeline(projectPath, "plan_converted_to_tasks", planId);
  return selectedTasks.length;
}

export async function convertPlanToChatTasks(
  projectPath: string,
  planId: string,
  chatId: string,
  plan: StructuredPlan,
) {
  return convertChatPlanToTasks(projectPath, planId, chatId, plan);
}
