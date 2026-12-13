"use client";

import DashboardShell from "../components/DashboardShell";
import UploadPdf from "./UploadPdf";

export default function AdminPage() {
    return (
        <DashboardShell role="admin" title="Admin Dashboard">
            <UploadPdf />
        </DashboardShell>
    );
}
