import type { AgentDefinition } from "../agents/agentTypes";
import type { AgentQueueItem } from "../types/orchestrationTypes";

const roleAgents = [
  "planner-agent",
  "coder-agent",
  "reviewer-agent",
  "debugger-agent",
  "memory-agent",
] as const;

export function createAgentQueue(prompt: string, agents: AgentDefinition[]) {
  const enabled = agents.filter((agent) => agent.enabled);
  const queue = roleAgents
    .map((agentId) => enabled.find((agent) => agent.id === agentId))
    .filter((agent): agent is AgentDefinition => Boolean(agent))
    .map((agent, index): AgentQueueItem => ({
      id: `${Date.now()}-${index}-${agent.id}`,
      agentId: agent.id,
      agentName: agent.name,
      role: agent.name,
      instruction: instructionForAgent(agent.id, prompt),
      status: "Pending",
      attempts: 0,
      startedAt: null,
      completedAt: null,
      message: "",
    }));

  const customAgents = enabled
    .filter((agent) => agent.custom)
    .slice(0, 2)
    .map((agent, index): AgentQueueItem => ({
      id: `${Date.now()}-custom-${index}-${agent.id}`,
      agentId: agent.id,
      agentName: agent.name,
      role: "Custom Agent",
      instruction: `Contribute your specialized review to this request: ${prompt}`,
      status: "Pending",
      attempts: 0,
      startedAt: null,
      completedAt: null,
      message: "",
    }));

  return [...queue, ...customAgents];
}

function instructionForAgent(agentId: string, prompt: string) {
  if (agentId === "planner-agent") {
    return `Create a concise implementation plan for: ${prompt}`;
  }
  if (agentId === "coder-agent") {
    return `Prepare or execute safe file changes for this approved plan: ${prompt}`;
  }
  if (agentId === "reviewer-agent") {
    return `Review the plan and any tool results for correctness and risk: ${prompt}`;
  }
  if (agentId === "debugger-agent") {
    return `Check likely failure points and propose debugging follow-up for: ${prompt}`;
  }
  if (agentId === "memory-agent") {
    return `Summarize useful project memory updates from this workflow: ${prompt}`;
  }
  return prompt;
}
