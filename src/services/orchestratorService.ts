import { invoke } from "@tauri-apps/api/core";
import type { AgentRunSummary, AgentWorkflowRun } from "../types/orchestrationTypes";

export function saveAgentRunLog(projectPath: string, run: AgentWorkflowRun) {
  return invoke<string>("save_project_agent_run_log", {
    input: {
      projectPath,
      runId: run.id,
      content: JSON.stringify(run, null, 2),
    },
  });
}

export function getAgentRunSummary(projectPath: string) {
  return invoke<AgentRunSummary>("get_agent_run_summary", {
    input: { projectPath },
  });
}

export function createInitialWorkflowRun(prompt: string, queue: AgentWorkflowRun["queue"]): AgentWorkflowRun {
  return {
    id: `agent-run-${Date.now()}`,
    prompt,
    status: "Idle",
    activeAgent: null,
    completedAgents: [],
    queue,
    messages: [],
    toolActivities: [],
    finalSummary: "",
    logPath: null,
    startedAt: String(Math.floor(Date.now() / 1000)),
    completedAt: null,
  };
}
