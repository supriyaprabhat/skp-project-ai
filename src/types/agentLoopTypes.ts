import type { ProviderChatMessage } from "../chat/chatTypes";
import type { ToolActivity } from "./toolTypes";

export type AgentLoopResult = {
  finalContent: string;
  messages: ProviderChatMessage[];
  toolActivities: ToolActivity[];
};

export type AgentLoopOptions = {
  maxIterations: number;
};

