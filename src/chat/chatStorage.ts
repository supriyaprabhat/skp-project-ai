import type { ChatMessage, ChatSession, ChatStore } from "./chatTypes";

const storageKey = "skp.chat-store.v1";

export const emptyChatStore: ChatStore = {
  activeChatId: null,
  chats: [],
};

export function loadChatStore(): ChatStore {
  if (typeof window === "undefined") {
    return emptyChatStore;
  }

  const saved = window.localStorage.getItem(storageKey);

  if (!saved) {
    return emptyChatStore;
  }

  try {
    return normalizeChatStore(JSON.parse(saved));
  } catch {
    return emptyChatStore;
  }
}

export function saveChatStore(store: ChatStore) {
  window.localStorage.setItem(storageKey, JSON.stringify(store));
}

export function createChatSession(): ChatSession {
  const now = timestamp();

  return {
    id: crypto.randomUUID(),
    title: "New Chat",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function createChatMessage(role: ChatMessage["role"], content: string): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    createdAt: timestamp(),
  };
}

export function titleFromMessage(content: string) {
  const trimmed = content.trim().replace(/\s+/g, " ");
  return trimmed.length > 36 ? `${trimmed.slice(0, 36)}...` : trimmed || "New Chat";
}

function normalizeChatStore(value: unknown): ChatStore {
  if (!isRecord(value)) {
    return emptyChatStore;
  }

  const chats = Array.isArray(value.chats) ? value.chats.filter(isChatSession) : [];
  const activeChatId =
    typeof value.activeChatId === "string" &&
    chats.some((chat) => chat.id === value.activeChatId)
      ? value.activeChatId
      : chats[0]?.id ?? null;

  return { activeChatId, chats };
}

function isChatSession(value: unknown): value is ChatSession {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string" &&
    Array.isArray(value.messages) &&
    value.messages.every(isChatMessage)
  );
}

function isChatMessage(value: unknown): value is ChatMessage {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (value.role === "user" || value.role === "assistant") &&
    typeof value.content === "string" &&
    typeof value.createdAt === "string"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function timestamp() {
  return String(Math.floor(Date.now() / 1000));
}
