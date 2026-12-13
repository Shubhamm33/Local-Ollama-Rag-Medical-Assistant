"use client";

import { SubmitEvent, useCallback, useEffect, useRef, useState } from "react";
import { makeReq } from "../lib/api";
import type { DocumentInfo } from "../types/request";

/** Admin: upload a PDF (POST /api/documents/upload) and list uploaded PDFs (GET /api/documents). */
export default function UploadPdf() {
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
    const [documents, setDocuments] = useState<DocumentInfo[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const loadDocuments = useCallback(async () => {
        try {
            setDocuments(await makeReq<DocumentInfo[]>("documents"));
        } catch (err) {
            setStatus({ ok: false, text: err instanceof Error ? err.message : "Could not load documents" });
        }
    }, []);

    // Load the list once when the page opens.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- fetching from the backend on mount
        loadDocuments();
    }, [loadDocuments]);

    const handleUpload = async (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!file) return;

        // Files are sent as multipart form data, field name "file" (matches the FastAPI parameter).
        const form = new FormData();
        form.append("file", file);

        setUploading(true);
        setStatus(null);
        try {
            const doc = await makeReq<DocumentInfo>("documents/upload", { method: "POST", body: form });
            setStatus({ ok: true, text: `Saved "${doc.filename}" as ${doc.chunk_count} chunks.` });
            setFile(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
            await loadDocuments();
        } catch (err) {
            setStatus({ ok: false, text: err instanceof Error ? err.message : "Upload failed" });
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="max-w-2xl space-y-6">
            <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <h2 className="mb-1 font-semibold">Upload symptoms PDF</h2>
                <p className="mb-4 text-sm text-zinc-500">
                    The PDF is split into chunks, embedded with nomic-embed-text, and stored in pgvector.
                </p>
                <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-3">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-2 dark:file:bg-zinc-800"
                    />
                    <button
                        type="submit"
                        disabled={!file || uploading}
                        className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        {uploading ? "Uploading…" : "Upload"}
                    </button>
                </form>
                {status && (
                    <p className={`mt-3 text-sm ${status.ok ? "text-green-600" : "text-red-600"}`}>{status.text}</p>
                )}
            </section>

            <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <h2 className="mb-3 font-semibold">Uploaded documents</h2>
                {documents.length === 0 ? (
                    <p className="text-sm text-zinc-500">None yet.</p>
                ) : (
                    <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                        {documents.map((d) => (
                            <li key={d.id} className="flex justify-between py-2">
                                <span>{d.filename}</span>
                                <span className="text-zinc-500">
                                    {d.chunk_count} chunks · {new Date(d.created_at).toLocaleString()}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}
