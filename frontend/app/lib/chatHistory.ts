import type { ChatSource } from "../types/request";

/** One message shown in the chat panel (also what we save in localStorage). */
export interface ChatMessage {
    id: number;
    from: "user" | "bot";
    text: string;
    sources?: ChatSource[];
    error?: boolean;
}

const MAX_SAVED = 50; // keep localStorage small

// One key per user, so admin and client on the same browser don't mix chats.
const keyFor = (username: string) => `chat-history-${username}`;

export const loadChatHistory = (username: string): ChatMessage[] => {
    try {
        const raw = localStorage.getItem(keyFor(username));
        return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
    } catch {
        return [];
    }
};

export const saveChatHistory = (username: string, messages: ChatMessage[]) => {
    localStorage.setItem(keyFor(username), JSON.stringify(messages.slice(-MAX_SAVED)));
};

export const clearChatHistory = (username: string) => {
    localStorage.removeItem(keyFor(username));
};
