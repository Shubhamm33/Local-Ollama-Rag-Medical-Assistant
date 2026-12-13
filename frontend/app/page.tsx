"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "./lib/auth";

/** Entry point: send user to login or to their role's dashboard. */
export default function Home() {
    const router = useRouter();
    const session = useSession();

    useEffect(() => {
        if (session === undefined) return;
        router.replace(session ? `/${session.role}` : "/login");
    }, [session, router]);

    return <div className="flex flex-1 items-center justify-center text-zinc-500">Loading…</div>;
}
