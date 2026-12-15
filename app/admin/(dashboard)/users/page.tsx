import { Suspense } from "react";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  AdminUsersManager,
  type AdminUserRow,
} from "@/components/admin/users-manager";

async function AdminUsersContent() {
  const { user } = await requirePlatformAdmin("/admin/users");
  const supabase = await createClient();

  const [{ data: profiles }, { data: businesses }, { data: memberships }, { data: orders }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, email, full_name, location, phone, is_platform_admin, account_status, suspended_reason, created_at"
        )
        .order("created_at", { ascending: false }),
      supabase.from("businesses").select("owner_id"),
      supabase.from("business_memberships").select("user_id, status"),
      supabase.from("orders").select("customer_id"),
    ]);

  const ownedCounts = new Map<string, number>();
  for (const b of businesses ?? []) {
    ownedCounts.set(b.owner_id, (ownedCounts.get(b.owner_id) ?? 0) + 1);
  }
  const staffCounts = new Map<string, number>();
  for (const m of memberships ?? []) {
    if (m.status === "active") {
      staffCounts.set(m.user_id, (staffCounts.get(m.user_id) ?? 0) + 1);
    }
  }
  const orderCounts = new Map<string, number>();
  for (const o of orders ?? []) {
    orderCounts.set(o.customer_id, (orderCounts.get(o.customer_id) ?? 0) + 1);
  }

  const rows: AdminUserRow[] = (profiles ?? []).map((p) => {
    const ownedCount = ownedCounts.get(p.id) ?? 0;
    const staffCount = staffCounts.get(p.id) ?? 0;
    const roles: string[] = [];
    if (p.is_platform_admin) roles.push("Platform Admin");
    if (ownedCount > 0) roles.push("Business Owner");
    if (staffCount > 0) roles.push("Staff");
    roles.push("Customer");

    return {
      id: p.id,
      email: p.email,
      full_name: p.full_name,
      location: p.location ?? "",
      phone: p.phone ?? "",
      is_platform_admin: Boolean(p.is_platform_admin),
      account_status: (p.account_status as "active" | "suspended") ?? "active",
      suspended_reason: p.suspended_reason ?? "",
      created_at: p.created_at,
      roles,
      ownedCount,
      staffCount,
      orderCount: orderCounts.get(p.id) ?? 0,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          User Management
        </h1>
        <p className="text-sm text-muted">
          Inspect all registered accounts, filter by role or status, and suspend or
          reactivate accounts without deleting historical records.
        </p>
      </div>
      <AdminUsersManager users={rows} currentAdminId={user.id} />
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <AdminUsersContent />
    </Suspense>
  );
}
