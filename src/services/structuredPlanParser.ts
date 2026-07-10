import type { PlanPriority, PlanTask, StructuredPlan } from "../types/planTypes";

const allowedAgents = [
  "Planner Agent",
  "Coder Agent",
  "Debugger Agent",
  "Reviewer Agent",
  "DevOps Agent",
];

export function parseStructuredPlan(content: string): StructuredPlan | null {
  const jsonText = extractPlanJson(content);
  if (!jsonText) {
    return null;
  }

  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const projectSummary =
      stringValue(parsed.projectSummary) || stringValue(parsed.summary);
    if (!projectSummary || !Array.isArray(parsed.tasks)) {
      return null;
    }

    const tasks = parsed.tasks.map(normalizeTask).filter(Boolean) as PlanTask[];
    if (tasks.length === 0) {
      return null;
    }

    return {
      projectSummary,
      summary: projectSummary,
      assumptions: stringArray(parsed.assumptions),
      techStack: stringArray(parsed.techStack),
      modules: stringArray(parsed.modules),
      phases: stringArray(parsed.phases),
      tasks,
    };
  } catch {
    return null;
  }
}

export function parseManualPlanJson(content: string) {
  const plan = parseStructuredPlan(content);
  return {
    plan,
    error: plan ? null : "Could not parse a valid structured plan JSON object.",
  };
}

export function planPrompt(requirement: string) {
  return `Create a project plan for this request. Do not begin implementation or coding.\n\nRequest:\n${requirement}\n\nReturn a concise readable plan first. Then include one machine-readable JSON block fenced as \`\`\`json with this exact shape:\n{\n  "projectSummary": "...",\n  "assumptions": ["..."],\n  "techStack": ["..."],\n  "modules": ["..."],\n  "phases": ["Phase 1", "Phase 2"],\n  "tasks": [\n    {\n      "title": "...",\n      "description": "...",\n      "status": "Todo",\n      "priority": "High",\n      "assignedAgent": "Coder Agent",\n      "relatedFiles": [],\n      "phase": "Phase 1",\n      "dependencies": []\n    }\n  ]\n}\n\nAllowed priority values: High, Medium, Low.\nAllowed assignedAgent values: Planner Agent, Coder Agent, Debugger Agent, Reviewer Agent, DevOps Agent.`;
}

function extractPlanJson(content: string) {
  const trimmed = content.trim();
  if (trimmed.startsWith("{")) {
    return balancedObject(trimmed);
  }

  const fencedBlocks = [...trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  for (const block of fencedBlocks) {
    const candidate = block[1]?.trim();
    if (candidate?.startsWith("{")) {
      return balancedObject(candidate);
    }
  }

  const firstBrace = trimmed.indexOf("{");
  if (firstBrace >= 0) {
    return balancedObject(trimmed.slice(firstBrace));
  }

  return null;
}

function balancedObject(value: string) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (character === "\"") {
      inString = !inString;
      continue;
    }
    if (inString) {
      continue;
    }
    if (character === "{") {
      depth += 1;
    }
    if (character === "}") {
      depth -= 1;
      if (depth === 0) {
        return value.slice(0, index + 1);
      }
    }
  }
  return value;
}

function normalizeTask(value: unknown): PlanTask | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const title = stringValue(record.title);
  if (!title) {
    return null;
  }

  return {
    title,
    description: stringValue(record.description),
    priority: normalizePriority(record.priority),
    status: "Todo",
    assignedAgent: normalizeAgent(record.assignedAgent),
    relatedFiles: stringArray(record.relatedFiles),
    phase: stringValue(record.phase) || "Phase 1",
    dependencies: stringArray(record.dependencies),
    selected: true,
  };
}

function normalizePriority(value: unknown): PlanPriority {
  const text = stringValue(value).toLowerCase();
  if (text === "high") {
    return "High";
  }
  if (text === "low") {
    return "Low";
  }
  return "Medium";
}

function normalizeAgent(value: unknown) {
  const text = stringValue(value);
  return allowedAgents.includes(text) ? text : "Coder Agent";
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.map(stringValue).filter(Boolean)
    : [];
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
