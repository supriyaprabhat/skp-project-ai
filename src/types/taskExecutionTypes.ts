import type { AgentDefinition } from "../agents/agentTypes";
import type { ProjectTask } from "../tasks/taskTypes";
import type { ToolActivity } from "./toolTypes";

export type TaskExecutionStep = {
  id: string;
  title: string;
  description: string;
  status: "pending" | "completed" | "failed" | "blocked";
};

export type TaskExecutionPlan = {
  id: string;
  task: ProjectTask;
  selectedAgent: AgentDefinition | null;
  selectedAgentLabel: string;
  steps: TaskExecutionStep[];
  affectedFiles: string[];
  requiredApprovals: string[];
};

export type TaskExecutionLogEntry = {
  timestamp: string;
  type:
    | "info"
    | "approval"
    | "tool"
    | "file_change"
    | "snapshot"
    | "backup"
    | "success"
    | "error";
  message: string;
};

export type TaskExecutionResult = {
  executionId: string;
  status: "completed" | "failed" | "blocked";
  finalResult: string;
  changedFiles: string[];
  toolActivities: ToolActivity[];
  logEntries: TaskExecutionLogEntry[];
  logPath: string | null;
};

export type TaskExecutionContextFiles = {
  projectSummary: string;
  environmentReport: string;
};
