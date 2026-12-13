"use client";

import { SubmitEvent, useEffect, useRef, useState } from "react";
import { makeReq } from "../lib/api";
import { ChatMessage, clearChatHistory, loadChatHistory, saveChatHistory } from "../lib/chatHistory";
import type { ChatResponse, ChatTurn } from "../types/request";

const HISTORY_TO_SEND = 6; // how many earlier messages go to the backend as context

/** Turn saved messages into the `history` the backend expects (skips error bubbles). */
const toHistory = (messages: ChatMessage[]): ChatTurn[] =>
    messages
        .filter((m) => !m.error)
        .slice(-HISTORY_TO_SEND)
        .map((m) => ({ role: m.from === "user" ? "user" : "assistant", content: m.text }));

interface Props {
    username: string;
}

/**
 * Chat panel.
 * - Messages are saved in localStorage per user, so they survive a page refresh.
 * - Each question is sent to POST /api/chat with the last few messages as context.
 */
const ChatBox = ({ username }: Props) => {
    // Load saved messages once, when the panel first appears.
    const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory(username));
    const [input, setInput] = useState("");
    const [sending, setSending] = useState(false);
    const nextId = useRef(messages.reduce((max, m) => Math.max(max, m.id + 1), 0));
    const bottomRef = useRef<HTMLDivElement>(null);

    // Save to localStorage whenever messages change.
    useEffect(() => {
        saveChatHistory(username, messages);
    }, [username, messages]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, sending]);

    const addMessage = (msg: Omit<ChatMessage, "id">) =>
        setMessages((prev) => [...prev, { ...msg, id: nextId.current++ }]);

    const handleSend = async (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        const text = input.trim();
        if (!text || sending) return;

        // Context = messages before this question.
        const history = toHistory(messages);

        addMessage({ from: "user", text });
        setInput("");
        setSending(true);
        try {
            const data = await makeReq<ChatResponse>("chat", {
                method: "POST",
                body: { message: text, history },
            });
            addMessage({ from: "bot", text: data.answer, sources: data.sources });
        } catch (err) {
            addMessage({ from: "bot", text: err instanceof Error ? err.message : "Something went wrong", error: true });
        } finally {
            setSending(false);
        }
    };

    const handleClear = () => {
        clearChatHistory(username);
        setMessages([]);
    };

    return (
        <div className="flex h-full flex-col">
            <div className="flex items-start justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
                <div>
                    <h2 className="font-semibold">Symptom Chat</h2>
                    <p className="text-xs text-zinc-500">Describe your symptoms. Answers come from uploaded medical PDFs.</p>
                </div>
                <button
                    onClick={handleClear}
                    disabled={sending || messages.length === 0}
                    className="shrink-0 rounded-md border border-zinc-300 px-2 py-1 text-xs hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                    Clear chat
                </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.length === 0 && <p className="mt-8 text-center text-sm text-zinc-400">No messages yet.</p>}

                {messages.map((m) => (
                    <div key={m.id} className={m.from === "user" ? "flex justify-end" : "flex justify-start"}>
                        <div
                            className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${
                                m.from === "user"
                                    ? "bg-blue-600 text-white"
                                    : m.error
                                      ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"
                                      : "bg-zinc-100 dark:bg-zinc-800"
                            }`}
                        >
                            {m.text}

                            {/* Which PDF pages the answer came from */}
                            {m.sources && m.sources.length > 0 && (
                                <details className="mt-2 text-xs text-zinc-500">
                                    <summary className="cursor-pointer">Sources ({m.sources.length})</summary>
                                    <ul className="mt-1 space-y-2">
                                        {m.sources.map((s, i) => (
                                            <li key={i} className="border-l-2 border-zinc-300 pl-2">
                                                <div className="font-medium">
                                                    {s.filename} · page {s.page}
                                                </div>
                                                <div className="line-clamp-3">{s.content}</div>
                                            </li>
                                        ))}
                                    </ul>
                                </details>
                            )}
                        </div>
                    </div>
                ))}

                {sending && <p className="text-sm text-zinc-400">Thinking… (local model, may take a while)</p>}
                <div ref={bottomRef} />
            </div>

            <form onSubmit={handleSend} className="flex gap-2 border-t border-zinc-200 p-3 dark:border-zinc-800">
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="e.g. I have fever and a headache"
                    className="flex-1 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-zinc-700"
                />
                <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    className="rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                    Send
                </button>
            </form>
        </div>
    );
};

export default ChatBox;
