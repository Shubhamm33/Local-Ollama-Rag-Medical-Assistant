export type Role = "admin" | "client";

export interface LoginResponse {
    access_token: string;
    token_type: string;
    username: string;
    role: Role;
}

/** A PDF chunk the answer was built from */
export interface ChatSource {
    filename: string;
    page: number;
    content: string;
}

/** An earlier message sent back to the backend as conversation context */
export interface ChatTurn {
    role: "user" | "assistant";
    content: string;
}

export interface ChatResponse {
    answer: string;
    sources: ChatSource[];
}

export interface DocumentInfo {
    id: number;
    filename: string;
    chunk_count: number;
    created_at: string;
}
