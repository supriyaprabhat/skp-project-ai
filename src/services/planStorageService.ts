import { invoke } from "@tauri-apps/api/core";
import type { PlanRecord, PlanStatus, PlanSummary, StructuredPlan } from "../types/planTypes";

export function saveProjectPlan(projectPath: string, plan: StructuredPlan) {
  return invoke<PlanRecord>("save_project_plan", {
    input: {
      projectPath,
      plan,
    },
  });
}

export function updateProjectPlanStatus(
  projectPath: string,
  planId: string,
  status: PlanStatus,
) {
  return invoke<PlanRecord>("update_project_plan_status", {
    input: {
      projectPath,
      planId,
      status,
    },
  });
}

export function listProjectPlans(projectPath: string) {
  return invoke<PlanRecord[]>("list_project_plans", { projectPath });
}

export function getPlanSummary(projectPath: string) {
  return invoke<PlanSummary>("get_plan_summary", { projectPath });
}

