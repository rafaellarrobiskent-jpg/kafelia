import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";

async function AdminSettingsContent() {
  await requirePlatformAdmin("/admin/settings");
  const supabase = await createClient();

  const { data: admins } = await supabase
    .from("profiles")
    .select("id, full_name, email, account_status, created_at")
    .eq("is_platform_admin", true)
    .order("created_at", { ascending: true });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Platform Admin Settings
        </h1>
        <p className="text-sm text-muted">
          Security posture and active Platform Administrator accounts. Public Admin
          registration is permanently disabled.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-3 p-6">
          <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-accent" />
            Active Platform Administrators ({admins?.length ?? 0})
          </h2>
          <p className="text-xs text-muted">
            Database trigger <code className="font-mono">trg_guard_profile_admin_fields</code>{" "}
            blocks unauthorized self-promotion and prevents removing or suspending the
            last active Platform Admin.
          </p>
          <ul className="divide-y divide-border-warm text-sm">
            {(admins ?? []).map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold text-foreground">
                    {a.full_name || "Admin"}
                  </p>
                  <p className="text-xs text-muted">{a.email}</p>
                </div>
                <span className="rounded-full bg-matcha-soft px-2.5 py-0.5 text-xs font-semibold text-matcha">
                  {a.account_status}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <AdminSettingsContent />
    </Suspense>
  );
}
