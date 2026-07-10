import type { ToolActivity } from "./toolTypes";

export type AgentQueueStatus =
  | "Pending"
  | "Running"
  | "Waiting Approval"
  | "Completed"
  | "Failed";

export type AgentQueueItem = {
  id: string;
  agentId: string;
  agentName: string;
  role: string;
  instruction: string;
  status: AgentQueueStatus;
  attempts: number;
  startedAt: string | null;
  completedAt: string | null;
  message: string;
};

export type AgentWorkflowMessage = {
  id: string;
  agentId: string;
  agentName: string;
  status: AgentQueueStatus;
  content: string;
  timestamp: string;
};

export type AgentWorkflowRun = {
  id: string;
  prompt: string;
  status: "Idle" | "Running" | "Waiting Approval" | "Completed" | "Failed" | "Cancelled";
  activeAgent: string | null;
  completedAgents: string[];
  queue: AgentQueueItem[];
  messages: AgentWorkflowMessage[];
  toolActivities: ToolActivity[];
  finalSummary: string;
  logPath: string | null;
  startedAt: string;
  completedAt: string | null;
};

export type AgentRunSummary = {
  completedRuns: number;
  latestRunPath: string | null;
};

export const emptyAgentRunSummary: AgentRunSummary = {
  completedRuns: 0,
  latestRunPath: null,
};
