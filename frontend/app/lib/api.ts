import { clearSession, getSession } from "./auth";

type Method = "GET" | "POST" | "PUT" | "DELETE";

interface ReqOptions {
    method?: Method;
    /** JSON body (object) or FormData for file uploads */
    body?: unknown;
}

export class ApiError extends Error {
    constructor(message: string, public status: number) {
        super(message);
    }
}

/**
 * Single entry point for backend calls. `/api/*` is proxied to FastAPI by next.config.ts.
 * Adds the JWT from the saved session and parses JSON. Throws ApiError on non-2xx.
 */
export const makeReq = async <T = unknown>(route: string, options: ReqOptions = {}): Promise<T> => {
    const { method = options.body === undefined ? "GET" : "POST", body } = options;

    const headers: Record<string, string> = {};
    const token = getSession()?.token;
    if (token) headers["Authorization"] = `Bearer ${token}`;

    let payload: BodyInit | undefined;
    if (body instanceof FormData) {
        payload = body; // browser sets multipart boundary header itself
    } else if (body !== undefined) {
        headers["Content-Type"] = "application/json";
        payload = JSON.stringify(body);
    }

    const res = await fetch(`/api/${route}`, { method, headers, body: payload });

    if (!res.ok) {
        if (res.status === 401 && token) clearSession();
        let message = `Request failed with status ${res.status}`;
        try {
            const data = await res.json();
            if (typeof data?.detail === "string") message = data.detail;
            else if (Array.isArray(data?.detail)) message = data.detail.map((d: { msg: string }) => d.msg).join(", ");
        } catch {
            /* non-JSON error body */
        }
        throw new ApiError(message, res.status);
    }

    return (await res.json()) as T;
};
