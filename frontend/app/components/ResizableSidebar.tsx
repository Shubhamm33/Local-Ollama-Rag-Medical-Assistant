"use client";

import { KeyboardEvent, PointerEvent, ReactNode, useEffect, useState } from "react";

const STORAGE_KEY = "chat-sidebar-width";
const DEFAULT_WIDTH = 420;
const MIN_WIDTH = 300;
const MIN_MAIN_WIDTH = 320; // always leave this much room for the dashboard on the left
const KEY_STEP = 20; // px per arrow-key press

/** Keep the width between MIN_WIDTH and (window width - MIN_MAIN_WIDTH). */
const clamp = (width: number) => Math.round(Math.min(Math.max(width, MIN_WIDTH), window.innerWidth - MIN_MAIN_WIDTH));

const loadWidth = () => {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    return saved ? clamp(saved) : DEFAULT_WIDTH;
};

/**
 * Right-hand sidebar whose width can be changed by dragging its left edge.
 * - Width is saved in localStorage, so it stays the same after refresh.
 * - Double-click the edge to reset; arrow keys also resize when the edge is focused.
 */
export default function ResizableSidebar({ children }: { children: ReactNode }) {
    const [width, setWidth] = useState(loadWidth);
    const [dragging, setDragging] = useState(false);

    // If the browser window gets smaller, shrink the sidebar so the dashboard stays visible.
    useEffect(() => {
        const onResize = () => setWidth((w) => clamp(w));
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);

    const resizeTo = (newWidth: number) => {
        const w = clamp(newWidth);
        setWidth(w);
        localStorage.setItem(STORAGE_KEY, String(w));
    };

    // --- Mouse / touch dragging ---
    const startDrag = (e: PointerEvent<HTMLDivElement>) => {
        e.preventDefault();
        // Pointer capture: keep getting move events even when the cursor leaves the thin handle.
        e.currentTarget.setPointerCapture(e.pointerId);
        document.body.style.userSelect = "none"; // stop text getting selected while dragging
        setDragging(true);
    };

    const drag = (e: PointerEvent<HTMLDivElement>) => {
        if (!dragging) return;
        // Sidebar is on the right, so its width = distance from cursor to the right edge.
        setWidth(clamp(window.innerWidth - e.clientX));
    };

    const stopDrag = () => {
        if (!dragging) return;
        setDragging(false);
        document.body.style.userSelect = "";
        localStorage.setItem(STORAGE_KEY, String(width));
    };

    // --- Keyboard ---
    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "ArrowLeft") resizeTo(width + KEY_STEP); // edge moves left -> wider
        if (e.key === "ArrowRight") resizeTo(width - KEY_STEP);
    };

    return (
        <aside
            style={{ width }}
            className="relative flex h-full shrink-0 flex-col border-l border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
        >
            {/* Drag handle on the left edge */}
            <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize chat panel"
                aria-valuenow={width}
                aria-valuemin={MIN_WIDTH}
                tabIndex={0}
                title="Drag to resize · double-click to reset"
                onPointerDown={startDrag}
                onPointerMove={drag}
                onPointerUp={stopDrag}
                onPointerCancel={stopDrag}
                onDoubleClick={() => resizeTo(DEFAULT_WIDTH)}
                onKeyDown={onKeyDown}
                className={`absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize touch-none outline-none transition-colors hover:bg-blue-400/60 focus-visible:bg-blue-500/60 ${
                    dragging ? "bg-blue-500/60" : ""
                }`}
            />
            {children}
        </aside>
    );
}
