import type { CustomAgentDraft } from "./agentTypes";

export function validateCustomAgentDraft(draft: CustomAgentDraft) {
  if (!draft.name.trim()) {
    return "Agent name is required.";
  }

  if (!draft.description.trim()) {
    return "Agent description is required.";
  }

  if (!draft.systemPrompt.trim()) {
    return "Agent system prompt is required.";
  }

  if (!draft.accessMode.trim()) {
    return "Agent access mode is required.";
  }

  return null;
}

export function validateImportedAgentJson(jsonContent: string) {
  try {
    const parsed = JSON.parse(jsonContent) as Record<string, unknown>;
    const required = ["id", "name", "description", "systemPrompt", "accessMode"];
    const missing = required.find(
      (field) => typeof parsed[field] !== "string" || !String(parsed[field]).trim(),
    );

    if (missing) {
      return `Imported agent is missing required field: ${missing}.`;
    }

    if (parsed.allowedTools && !Array.isArray(parsed.allowedTools)) {
      return "Imported agent allowedTools must be an array.";
    }

    if (!Array.isArray(parsed.allowedTools)) {
      return "Imported agent is missing required field: allowedTools.";
    }

    if (typeof parsed.enabled !== "boolean") {
      return "Imported agent is missing required field: enabled.";
    }

    return null;
  } catch {
    return "Invalid JSON. Import a valid custom agent JSON object.";
  }
}
