import { Suspense } from "react";
import { ClipboardList } from "lucide-react";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";

async function AdminLogsContent() {
  await requirePlatformAdmin("/admin/logs");
  const supabase = await createClient();

  const { data: logs } = await supabase
    .from("admin_activity_logs")
    .select(
      "id, action, entity_type, entity_id, details, created_at, admin:profiles(full_name, email)"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Admin Activity Logs
        </h1>
        <p className="text-sm text-muted">
          Immutable audit trail of Platform Admin actions. No passwords, tokens, or
          secrets are ever recorded.
        </p>
      </div>

      {!logs || logs.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted">
            No administrative actions have been logged yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {logs.map((log) => {
            const admin = Array.isArray(log.admin) ? log.admin[0] : log.admin;
            return (
              <Card key={log.id}>
                <CardContent className="flex flex-col gap-1.5 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="h-4 w-4 text-accent" />
                      <span className="font-mono text-xs font-bold text-foreground">
                        {log.action}
                      </span>
                      <span className="rounded-full border border-border-warm bg-background px-2 py-0.5 text-[11px] text-muted">
                        {log.entity_type}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      Admin:{" "}
                      <strong className="text-foreground">
                        {admin?.full_name || admin?.email || "Platform Admin"}
                      </strong>{" "}
                      • Target ID: <span className="font-mono">{log.entity_id || "—"}</span>
                    </p>
                  </div>
                  <span className="text-xs text-muted shrink-0">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminLogsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <AdminLogsContent />
    </Suspense>
  );
}
