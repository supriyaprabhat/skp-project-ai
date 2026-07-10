import { invoke } from "@tauri-apps/api/core";
import type { AgentRouteResult, AgentState, CustomAgentDraft } from "./agentTypes";

export function getAgentState(projectPath: string) {
  return invoke<AgentState>("get_agent_state", { projectPath });
}

export function saveProjectAgentSettings(
  projectPath: string,
  activeAgentId: string,
  autoAgentEnabled: boolean,
) {
  return invoke<AgentState>("save_project_agent_settings", {
    input: {
      projectPath,
      activeAgentId,
      autoAgentEnabled,
    },
  });
}

export function saveProjectCustomAgent(projectPath: string, draft: CustomAgentDraft) {
  return invoke<AgentState>("save_project_custom_agent", {
    input: {
      projectPath,
      id: draft.id,
      name: draft.name,
      description: draft.description,
      systemPrompt: draft.systemPrompt,
      allowedTools: draft.allowedTools,
      preferredModel: draft.preferredModel,
      accessMode: draft.accessMode,
      enabled: draft.enabled,
    },
  });
}

export function deleteProjectCustomAgent(projectPath: string, agentId: string) {
  return invoke<AgentState>("delete_project_custom_agent", {
    input: {
      projectPath,
      agentId,
    },
  });
}

export function setProjectCustomAgentEnabled(
  projectPath: string,
  agentId: string,
  enabled: boolean,
) {
  return invoke<AgentState>("set_project_custom_agent_enabled", {
    input: {
      projectPath,
      agentId,
      enabled,
    },
  });
}

export function exportProjectCustomAgent(projectPath: string, agentId: string) {
  return invoke<string>("export_project_custom_agent", {
    input: {
      projectPath,
      agentId,
    },
  });
}

export function importProjectCustomAgent(projectPath: string, jsonContent: string) {
  return invoke<AgentState>("import_project_custom_agent", {
    input: {
      projectPath,
      jsonContent,
    },
  });
}

export function routeProjectAgent(projectPath: string, prompt: string) {
  return invoke<AgentRouteResult>("route_project_agent", {
    input: {
      projectPath,
      prompt,
    },
  });
}

export function recordProjectAgentResponse(
  projectPath: string,
  agentId: string,
  summary: string,
) {
  return invoke<void>("record_project_agent_response", {
    input: {
      projectPath,
      agentId,
      summary,
    },
  });
}
