import { Suspense } from "react";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  AdminReportsManager,
  type AdminReportRow,
} from "@/components/admin/reports-manager";

async function AdminReportsContent() {
  await requirePlatformAdmin("/admin/reports");
  const supabase = await createClient();

  const { data: reports } = await supabase
    .from("platform_reports")
    .select(
      "id, target_type, reason, details, status, resolution_note, created_at, reporter:profiles!platform_reports_reporter_id_fkey(full_name, email), target_user:profiles!platform_reports_target_user_id_fkey(full_name, email), target_business:businesses(name)"
    )
    .order("created_at", { ascending: false });

  const rows: AdminReportRow[] = (reports ?? []).map((r) => {
    const rep = Array.isArray(r.reporter) ? r.reporter[0] : r.reporter;
    const tUser = Array.isArray(r.target_user) ? r.target_user[0] : r.target_user;
    const tBiz = Array.isArray(r.target_business)
      ? r.target_business[0]
      : r.target_business;

    return {
      id: r.id,
      target_type: r.target_type as "bug" | "user" | "business",
      targetLabel:
        r.target_type === "bug"
          ? "Bug / Technical Issue"
          : r.target_type === "business"
            ? tBiz?.name || "Business"
            : tUser?.full_name || tUser?.email || "User",
      reporterLabel: rep?.full_name || rep?.email || "Anonymous",
      reason: r.reason,
      details: r.details ?? "",
      status: r.status as "open" | "reviewed" | "resolved" | "dismissed",
      resolution_note: r.resolution_note ?? "",
      created_at: r.created_at,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Reports &amp; Platform Monitoring
        </h1>
        <p className="text-sm text-muted">
          Review reported user accounts and coffee shops, and record resolution outcomes.
        </p>
      </div>
      <AdminReportsManager reports={rows} />
    </div>
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <AdminReportsContent />
    </Suspense>
  );
}
