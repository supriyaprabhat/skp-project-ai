import type { AgentDefinition } from "../agents/agentTypes";
import type { DebugAnalysis, DebugProposedFileChange, DebugRiskLevel } from "../types/debugTypes";

export function debugPrompt(errorText: string) {
  return `Analyze this debugging request. Locate likely related files with SKP tools when useful, explain the cause, and prepare a safe fix proposal. Do not run commands. Do not write files until SKP asks the user for approval.\n\nDebug input:\n${errorText}\n\nReturn a readable debug report and include one fenced JSON block with this exact shape:\n\n\`\`\`json\n{\n  "errorText": "...",\n  "summary": "...",\n  "likelyCause": "...",\n  "relatedFiles": ["src/example.ts"],\n  "proposedFix": "...",\n  "proposedFixSteps": ["..."],\n  "proposedFileChanges": [\n    {\n      "path": "src/example.ts",\n      "actionType": "edit_file",\n      "beforeContent": "",\n      "afterContent": "",\n      "explanation": "..."\n    }\n  ],\n  "riskLevel": "Low",\n  "confidence": 0.75,\n  "needsMoreInfo": false\n}\n\`\`\``;
}

export function debuggerInstructions(agent: AgentDefinition) {
  if (!isDebugger(agent)) {
    return "";
  }

  return "Debugger behavior: detect pasted errors, stack traces, failed builds, crashes, and failing tests; summarize the error; identify likely cause; search/read related workspace files when useful; ask for missing info only when needed; prepare a fix plan; and return both a readable analysis and a fenced machine-readable JSON block with errorText, summary, likelyCause, relatedFiles, proposedFix, proposedFixSteps, proposedFileChanges, riskLevel, confidence, and needsMoreInfo. Use SKP tools only through structured tool calls. Never run shell commands. In Auto Review mode, prepare proposed changes only.";
}

export function isDebugger(agent: AgentDefinition | null) {
  return agent?.id === "debugger-agent" || agent?.name.toLowerCase().includes("debugger");
}

export function parseDebugAnalysis(content: string, fallbackErrorText: string): DebugAnalysis | null {
  for (const candidate of extractJsonCandidates(content)) {
    try {
      const parsed = JSON.parse(candidate) as Partial<DebugAnalysis>;
      const normalized = normalizeAnalysis(parsed, fallbackErrorText);
      if (normalized) {
        return normalized;
      }
    } catch {
      continue;
    }
  }

  return null;
}

function extractJsonCandidates(content: string) {
  const candidates: string[] = [];
  const fenced = [...content.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  candidates.push(...fenced.map((match) => match[1].trim()));

  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start >= 0 && end > start) {
    candidates.push(content.slice(start, end + 1));
  }

  return candidates;
}

function normalizeAnalysis(
  parsed: Partial<DebugAnalysis>,
  fallbackErrorText: string,
): DebugAnalysis | null {
  if (!parsed.summary || !parsed.likelyCause) {
    return null;
  }

  const riskLevel = normalizeRisk(parsed.riskLevel);
  const proposedFileChanges = Array.isArray(parsed.proposedFileChanges)
    ? parsed.proposedFileChanges.map(normalizeChange).filter(Boolean)
    : [];

  return {
    errorText: String(parsed.errorText || fallbackErrorText),
    summary: String(parsed.summary),
    likelyCause: String(parsed.likelyCause),
    relatedFiles: Array.isArray(parsed.relatedFiles)
      ? parsed.relatedFiles.map(String).filter(Boolean)
      : [],
    proposedFix: String(parsed.proposedFix || ""),
    proposedFixSteps: Array.isArray(parsed.proposedFixSteps)
      ? parsed.proposedFixSteps.map(String).filter(Boolean)
      : [],
    proposedFileChanges: proposedFileChanges as DebugProposedFileChange[],
    riskLevel,
    confidence: clampNumber(parsed.confidence, 0, 1, 0),
    needsMoreInfo: Boolean(parsed.needsMoreInfo),
  };
}

function normalizeChange(change: unknown): DebugProposedFileChange | null {
  if (!change || typeof change !== "object") {
    return null;
  }

  const source = change as Partial<DebugProposedFileChange>;
  if (!source.path) {
    return null;
  }

  const rawAction = String(source.actionType);
  const actionType = (
    ["create_file", "write_file", "edit_file", "delete_file"].includes(rawAction)
      ? rawAction
      : "edit_file"
  ) as DebugProposedFileChange["actionType"];

  return {
    path: String(source.path),
    actionType,
    beforeContent: source.beforeContent ? String(source.beforeContent) : "",
    afterContent: source.afterContent ? String(source.afterContent) : "",
    explanation: String(source.explanation || "Proposed debugger fix."),
  };
}

function normalizeRisk(value: unknown): DebugRiskLevel {
  if (value === "High" || value === "Medium" || value === "Low") {
    return value;
  }
  return "Medium";
}

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}
