"use client";

import { SubmitEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { makeReq } from "../lib/api";
import { saveSession, useSession } from "../lib/auth";
import type { LoginResponse } from "../types/request";

export default function LoginPage() {
    const router = useRouter();
    const session = useSession();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    // Already logged in -> go straight to dashboard.
    useEffect(() => {
        if (session) router.replace(`/${session.role}`);
    }, [session, router]);

    const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            const data = await makeReq<LoginResponse>("auth/login", {
                method: "POST",
                body: { username, password },
            });
            setUsername("");
            setPassword("");
            saveSession({ token: data.access_token, username: data.username, role: data.role });
            router.replace(`/${data.role}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Login failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-1 items-center justify-center bg-zinc-50 p-6 dark:bg-zinc-950">
            <form
                onSubmit={handleSubmit}
                className="w-full max-w-sm space-y-4 rounded-xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
            >
                <div>
                    <h1 className="text-xl font-semibold">Medical RAG Chatbot</h1>
                    <p className="text-sm text-zinc-500">Sign in as admin or client</p>
                </div>

                <label className="block space-y-1">
                    <span className="text-sm font-medium">Username</span>
                    <input
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        autoComplete="username"
                        required
                        className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-blue-500 dark:border-zinc-700"
                    />
                </label>

                <label className="block space-y-1">
                    <span className="text-sm font-medium">Password</span>
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                        className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-blue-500 dark:border-zinc-700"
                    />
                </label>

                {error && <p className="text-sm text-red-600">{error}</p>}

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-md bg-blue-600 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                    {loading ? "Signing in…" : "Sign in"}
                </button>
            </form>
        </div>
    );
}
