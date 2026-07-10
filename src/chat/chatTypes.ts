export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
};

export type ChatSession = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
};

export type ChatStore = {
  activeChatId: string | null;
  chats: ChatSession[];
};

export type ProviderChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};
