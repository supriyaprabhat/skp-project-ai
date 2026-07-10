export type AgentDefinition = {
  id: string;
  name: string;
  description: string;
  systemPrompt: string;
  allowedTools: string[];
  preferredModel: string | null;
  accessMode: string | null;
  enabled: boolean;
  custom: boolean;
};

export type AgentSettings = {
  activeAgentId: string;
  autoAgentEnabled: boolean;
};

export type AgentState = {
  agents: AgentDefinition[];
  builtinAgents: AgentDefinition[];
  customAgents: AgentDefinition[];
  settings: AgentSettings;
};

export type AgentRouteResult = {
  selectedAgentId: string;
  selectedAgentName: string;
  reason: string;
};

export const emptyAgentState: AgentState = {
  agents: [],
  builtinAgents: [],
  customAgents: [],
  settings: {
    activeAgentId: "auto-agent-router",
    autoAgentEnabled: true,
  },
};

export type CustomAgentDraft = {
  id?: string;
  name: string;
  description: string;
  systemPrompt: string;
  allowedTools: string[];
  preferredModel: string;
  accessMode: string;
  enabled: boolean;
};

export function createEmptyCustomAgentDraft(): CustomAgentDraft {
  return {
    name: "",
    description: "",
    systemPrompt: "",
    allowedTools: [],
    preferredModel: "",
    accessMode: "Default Access",
    enabled: true,
  };
}

export function customAgentToDraft(agent: AgentDefinition): CustomAgentDraft {
  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    systemPrompt: agent.systemPrompt,
    allowedTools: agent.allowedTools,
    preferredModel: agent.preferredModel ?? "",
    accessMode: agent.accessMode ?? "Default Access",
    enabled: agent.enabled,
  };
}

export function activeAgentForState(state: AgentState) {
  return (
    state.agents.find((agent) => agent.id === state.settings.activeAgentId) ??
    state.agents.find((agent) => agent.id === "auto-agent-router") ??
    null
  );
}
