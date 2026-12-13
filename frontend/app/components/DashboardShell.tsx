"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import ChatBox from "../chat/ChatBox";
import ResizableSidebar from "./ResizableSidebar";
import { clearSession, useSession } from "../lib/auth";
import { clearChatHistory } from "../lib/chatHistory";
import type { Role } from "../types/request";

interface Props {
    role: Role;
    title: string;
    children?: ReactNode;
}

/** Role-guarded layout: main content on the left, chat panel always open on the right. */
export default function DashboardShell({ role, title, children }: Props) {
    const router = useRouter();
    const session = useSession();

    // Not logged in -> /login. Wrong role -> own dashboard.
    useEffect(() => {
        if (session === undefined) return;
        if (!session) router.replace("/login");
        else if (session.role !== role) router.replace(`/${session.role}`);
    }, [session, role, router]);

    if (!session || session.role !== role) {
        return <div className="flex flex-1 items-center justify-center text-zinc-500">Loading…</div>;
    }

    const logout = () => {
        // Remove this user's saved chat too, so the next person on this browser can't read it.
        clearChatHistory(session.username);
        clearSession();
        router.replace("/login");
    };

    return (
        // key: fresh dashboard + chat state per login
        <div key={session.token} className="flex h-screen w-full overflow-hidden">
            <div className="flex min-w-0 flex-1 flex-col bg-zinc-50 dark:bg-zinc-950">
                <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3 dark:border-zinc-800 dark:bg-zinc-900">
                    <h1 className="text-lg font-semibold">{title}</h1>
                    <div className="flex items-center gap-3 text-sm">
                        <button
                            onClick={logout}
                            className="rounded-md border border-zinc-300 px-3 py-1 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800
                            bg-red-500
                            hover:cursor-pointer"
                        >
                            Logout
                        </button>
                    </div>
                </header>
                <main className="flex-1 overflow-y-auto p-6">{children}</main>
            </div>

            <ResizableSidebar>
                <ChatBox username={session.username} />
            </ResizableSidebar>
        </div>
    );
}
