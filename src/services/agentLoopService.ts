import type { AppSettings } from "../settings/appSettings";
import type { ProviderChatMessage } from "../chat/chatTypes";
import { sendChatCompletion } from "../chat/modelProviderClient";
import { executeToolCall, summarizeCall, summarizeResult } from "./toolExecutionService";
import { recordTimeline } from "./timelineService";
import { isKnownTool } from "./toolRegistry";
import type { AgentLoopOptions, AgentLoopResult } from "../types/agentLoopTypes";
import type {
  ToolActivity,
  ToolCall,
  ToolExecutionContext,
} from "../types/toolTypes";

type RunAgentLoopInput = {
  context: ToolExecutionContext;
  messages: ProviderChatMessage[];
  onActivitiesChange: (activities: ToolActivity[]) => void;
  onToken?: (token: string) => void;
  options?: Partial<AgentLoopOptions>;
  settings: AppSettings;
  signal?: AbortSignal;
};

export async function runAgentLoop({
  context,
  messages,
  onActivitiesChange,
  onToken,
  options,
  settings,
  signal,
}: RunAgentLoopInput): Promise<AgentLoopResult> {
  const maxIterations = options?.maxIterations ?? 5;
  const activities: ToolActivity[] = [];
  let loopMessages = messages;
  let finalContent = "";

  await recordTimeline(context.projectPath, "agent_loop_started", context.chatId);

  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
    let streamedContent = "";
    const content = await sendChatCompletion({
      messages: loopMessages,
      settings,
      signal,
      onToken: iteration === 0 ? (token) => {
        streamedContent += token;
        onToken?.(streamedContent);
      } : undefined,
    });
    finalContent = content || streamedContent;
    const calls = parseToolCalls(finalContent);

    if (calls.length === 0) {
      await recordTimeline(context.projectPath, "agent_loop_completed", context.chatId);
      return { finalContent, messages: loopMessages, toolActivities: activities };
    }

    for (const call of calls) {
      const activity: ToolActivity = {
        id: `${Date.now()}-${activities.length}`,
        tool: call.tool,
        status: "requested",
        inputSummary: summarizeCall(call),
      };
      activities.push(activity);
      onActivitiesChange([...activities]);

      const result = await executeToolCall(context, call);
      activity.status = result.success ? "completed" : "failed";
      activity.resultSummary = summarizeResult(result);
      activity.error = result.error;
      onActivitiesChange([...activities]);

      if (!result.success) {
        await recordTimeline(context.projectPath, "agent_loop_stopped", result.error ?? call.tool);
        return {
          finalContent: result.error ?? "Tool execution stopped.",
          messages: loopMessages,
          toolActivities: activities,
        };
      }

      loopMessages = [
        ...loopMessages,
        {
          role: "assistant",
          content: finalContent,
        },
        {
          role: "system",
          content: `Tool result for ${call.tool}:\n${JSON.stringify(result)}`,
        },
      ];
    }
  }

  await recordTimeline(context.projectPath, "agent_loop_stopped", "max iterations reached");
  return {
    finalContent: "Agent loop stopped after reaching the maximum tool iteration limit.",
    messages: loopMessages,
    toolActivities: activities,
  };
}

export function parseToolCalls(content: string): ToolCall[] {
  const trimmed = content.trim();
  const jsonText = extractJson(trimmed);
  if (!jsonText) {
    return [];
  }

  try {
    const parsed = JSON.parse(jsonText) as unknown;
    const calls = Array.isArray(parsed) ? parsed : [parsed];
    return calls
      .filter(isToolCallLike)
      .map((call) => ({
        tool: call.tool,
        arguments: call.arguments,
      }));
  } catch {
    return [];
  }
}

function extractJson(content: string) {
  if (content.startsWith("{") || content.startsWith("[")) {
    return content;
  }

  const fenceMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenceMatch?.[1]?.trim() ?? null;
}

function isToolCallLike(value: unknown): value is ToolCall {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.tool === "string" &&
    isKnownTool(record.tool) &&
    typeof record.arguments === "object" &&
    record.arguments !== null
  );
}
