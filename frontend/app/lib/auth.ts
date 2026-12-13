"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Role } from "../types/request";

export interface Session {
    token: string;
    username: string;
    role: Role;
}

const KEY = "local-rag-session";
const CHANGE_EVENT = "local-rag-session-change";

const parse = (raw: string | null): Session | null => {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as Session;
    } catch {
        return null;
    }
};

export const saveSession = (session: Session) => {
    localStorage.setItem(KEY, JSON.stringify(session));
    window.dispatchEvent(new Event(CHANGE_EVENT));
};

export const clearSession = () => {
    localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(CHANGE_EVENT));
};

export const getSession = (): Session | null => {
    if (typeof window === "undefined") return null;
    return parse(localStorage.getItem(KEY));
};

const subscribe = (onChange: () => void) => {
    window.addEventListener("storage", onChange); // other tabs
    window.addEventListener(CHANGE_EVENT, onChange); // this tab
    return () => {
        window.removeEventListener("storage", onChange);
        window.removeEventListener(CHANGE_EVENT, onChange);
    };
};

/**
 * React hook for the saved session.
 * Returns `undefined` while not yet known (server render / hydration), then Session | null.
 */
export const useSession = (): Session | null | undefined => {
    const raw = useSyncExternalStore<string | null | undefined>(
        subscribe,
        () => localStorage.getItem(KEY),
        () => undefined,
    );
    return useMemo(() => (raw === undefined ? undefined : parse(raw)), [raw]);
};
