export type PlanPriority = "High" | "Medium" | "Low";
export type PlanStatus = "pending" | "approved" | "rejected" | "converted";

export type PlanTask = {
  title: string;
  description: string;
  priority: PlanPriority;
  status: "Todo";
  assignedAgent: string;
  relatedFiles: string[];
  phase: string;
  dependencies: string[];
  selected: boolean;
};

export type StructuredPlan = {
  projectSummary: string;
  summary: string;
  assumptions: string[];
  techStack: string[];
  modules: string[];
  phases: string[];
  tasks: PlanTask[];
};

export type PlanRecord = {
  id: string;
  timestamp: string;
  status: PlanStatus;
  summary: string;
  markdownPath: string;
  jsonPath: string;
};

export type PlanSummary = {
  latestPlan: PlanRecord | null;
  approvedCount: number;
  pendingCount: number;
};

export const emptyPlanSummary: PlanSummary = {
  latestPlan: null,
  approvedCount: 0,
  pendingCount: 0,
};
