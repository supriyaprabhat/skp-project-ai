import { invoke } from "@tauri-apps/api/core";
import type { AppSettings, ProviderType } from "../settings/appSettings";
import type { ProviderChatMessage } from "./chatTypes";

type SendChatInput = {
  messages: ProviderChatMessage[];
  onToken?: (token: string) => void;
  signal?: AbortSignal;
  settings: AppSettings;
};

export type ConnectionTestResult = {
  providerType?: ProviderType;
  baseUrl: string;
  models: string[];
  url: string;
  message: string;
};

type ChatCompletionResult = {
  content: string;
  url: string;
};

export function validateChatSettings(settings: AppSettings) {
  const provider = settings.modelProvider;

  if (!provider.providerType) {
    return "Select a model provider in Settings before chatting.";
  }

  if (!provider.baseUrl.trim()) {
    return "Model provider Base URL is required.";
  }

  if (!provider.defaultModel.trim()) {
    return "Default model is required before sending a chat message.";
  }

  return null;
}

export async function sendChatCompletion({
  messages,
  onToken,
  settings,
}: SendChatInput) {
  const validationError = validateChatSettings(settings);

  if (validationError) {
    throw new Error(validationError);
  }

  const result = await invoke<ChatCompletionResult>("send_model_chat", {
    input: {
      provider: normalizeProviderForBackend(settings),
      messages: toProviderMessages(messages),
    },
  });

  console.debug("[SKP] Chat completion URL:", result.url);
  onToken?.(result.content);
  return result.content;
}

export async function testModelProviderConnection(settings: AppSettings) {
  const baseUrl = settings.modelProvider.baseUrl.trim();

  if (!baseUrl) {
    throw new Error("Invalid base URL. Enter the provider base URL before testing.");
  }

  const result = await invoke<ConnectionTestResult>("test_model_provider", {
    provider: normalizeProviderForBackend(settings),
  });
  console.debug("[SKP] Model test URL:", result.url);
  return result;
}

export async function autoDetectModelProvider() {
  const result = await invoke<ConnectionTestResult>("auto_detect_model_provider");
  console.debug("[SKP] Auto-detected model URL:", result.url);
  return result;
}

export function normalizedBaseUrl(baseUrl: string) {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");

  if (!trimmed) {
    return "";
  }

  if (trimmed.endsWith("/v1") || trimmed.endsWith("/models")) {
    return trimmed;
  }

  return `${trimmed}/v1`;
}

function normalizeProviderForBackend(settings: AppSettings) {
  return {
    ...settings.modelProvider,
    baseUrl: normalizedBaseUrl(settings.modelProvider.baseUrl),
  };
}

function toProviderMessages(messages: ProviderChatMessage[]): ProviderChatMessage[] {
  return messages.map((message) => ({
    role: message.role,
    content: message.content,
  }));
}
