export type ChatPlanPriority = "High" | "Medium" | "Low";

export type ChatPlanTask = {
  title: string;
  description: string;
  status: "Todo";
  priority: ChatPlanPriority;
  assignedAgent:
    | "Planner Agent"
    | "Coder Agent"
    | "Debugger Agent"
    | "Reviewer Agent"
    | "DevOps Agent";
  relatedFiles: string[];
  phase: string;
  dependencies: string[];
  selected: boolean;
};

export type StructuredChatPlan = {
  projectSummary: string;
  summary: string;
  assumptions: string[];
  techStack: string[];
  modules: string[];
  phases: string[];
  tasks: ChatPlanTask[];
};

export type ManualPlanParseResult = {
  plan: StructuredChatPlan | null;
  error: string | null;
};
