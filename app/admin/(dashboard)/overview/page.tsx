import { Suspense } from "react";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatCurrencyCents } from "@/lib/validators/common";
import { Card, CardContent } from "@/components/ui/card";

async function AdminOverviewContent() {
  await requirePlatformAdmin("/admin/overview");
  const supabase = await createClient();

  const [
    { data: profiles },
    { data: businesses },
    { data: memberships },
    { data: orders },
    { data: orderItems },
    { data: logs },
  ] = await Promise.all([
    supabase.from("profiles").select("id, is_platform_admin, account_status"),
    supabase.from("businesses").select("id, name, owner_id, status"),
    supabase.from("business_memberships").select("user_id, status"),
    supabase
      .from("orders")
      .select("id, business_id, status, total_cents, created_at, order_number"),
    supabase.from("order_items").select("product_name_snapshot, quantity, order_id"),
    supabase
      .from("admin_activity_logs")
      .select("id, action, entity_type, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const totalUsers = profiles?.length ?? 0;
  const ownerIds = new Set((businesses ?? []).map((b) => b.owner_id));
  const staffIds = new Set(
    (memberships ?? []).filter((m) => m.status === "active").map((m) => m.user_id)
  );
  const customerCount = (profiles ?? []).filter(
    (p) => !p.is_platform_admin && !ownerIds.has(p.id) && !staffIds.has(p.id)
  ).length;

  const totalBusinesses = businesses?.length ?? 0;
  const totalOrders = orders?.length ?? 0;
  const completedOrders = (orders ?? []).filter((o) => o.status === "completed");
  const completedSalesCents = completedOrders.reduce(
    (sum, o) => sum + (o.total_cents ?? 0),
    0
  );

  // Most popular businesses by order count
  const bizOrderCounts = new Map<string, number>();
  for (const o of orders ?? []) {
    if (o.status === "cancelled") continue;
    bizOrderCounts.set(o.business_id, (bizOrderCounts.get(o.business_id) ?? 0) + 1);
  }
  const bizNameMap = new Map((businesses ?? []).map((b) => [b.id, b.name]));
  const popularBusinesses = Array.from(bizOrderCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, count]) => ({ id, name: bizNameMap.get(id) ?? "Shop", count }));

  // Most popular products by quantity ordered (non-cancelled)
  const cancelledOrderIds = new Set(
    (orders ?? []).filter((o) => o.status === "cancelled").map((o) => o.id)
  );
  const prodCounts = new Map<string, number>();
  for (const item of orderItems ?? []) {
    if (cancelledOrderIds.has(item.order_id)) continue;
    prodCounts.set(
      item.product_name_snapshot,
      (prodCounts.get(item.product_name_snapshot) ?? 0) + (item.quantity ?? 1)
    );
  }
  const popularProducts = Array.from(prodCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const kpis = [
    { label: "Total Registered Users", value: String(totalUsers) },
    { label: "Customers", value: String(customerCount) },
    { label: "Business Owners", value: String(ownerIds.size) },
    { label: "Active Staff Members", value: String(staffIds.size) },
    { label: "Registered Businesses", value: String(totalBusinesses) },
    { label: "Total Orders", value: String(totalOrders) },
    { label: "Completed Sales", value: formatCurrencyCents(completedSalesCents) },
    { label: "Completed Orders", value: String(completedOrders.length) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Platform Overview
        </h1>
        <p className="text-sm text-muted">
          Real-time platform-wide metrics across all Kafélia users, coffee shops, and orders.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-muted">{kpi.label}</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-foreground">
                {kpi.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="font-display text-lg font-bold text-foreground">
              Most Popular Businesses
            </h2>
            {popularBusinesses.length === 0 ? (
              <p className="text-xs text-muted">No non-cancelled orders recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border-warm text-sm">
                {popularBusinesses.map((b) => (
                  <li key={b.id} className="flex items-center justify-between py-2">
                    <span className="font-medium text-foreground">{b.name}</span>
                    <span className="font-mono text-xs text-accent">
                      {b.count} {b.count === 1 ? "order" : "orders"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="font-display text-lg font-bold text-foreground">
              Most Popular Products
            </h2>
            {popularProducts.length === 0 ? (
              <p className="text-xs text-muted">No product orders recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border-warm text-sm">
                {popularProducts.map(([name, qty]) => (
                  <li key={name} className="flex items-center justify-between py-2">
                    <span className="font-medium text-foreground">{name}</span>
                    <span className="font-mono text-xs text-accent">{qty} sold</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3 p-5">
          <h2 className="font-display text-lg font-bold text-foreground">
            Recent Administrative Activities
          </h2>
          {!logs || logs.length === 0 ? (
            <p className="text-xs text-muted">
              No administrative actions have been logged yet.
            </p>
          ) : (
            <ul className="divide-y divide-border-warm text-xs">
              {logs.map((log) => (
                <li key={log.id} className="flex items-center justify-between py-2">
                  <span className="font-medium text-foreground">
                    {log.action} ({log.entity_type})
                  </span>
                  <span className="text-muted">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <AdminOverviewContent />
    </Suspense>
  );
}
