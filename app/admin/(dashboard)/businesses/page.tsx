import { Suspense } from "react";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { BusinessStatus } from "@/lib/types/domain";
import {
  AdminBusinessesManager,
  type AdminBusinessRow,
} from "@/components/admin/businesses-manager";

async function AdminBusinessesContent() {
  await requirePlatformAdmin("/admin/businesses");
  const supabase = await createClient();

  const [{ data: businesses }, { data: products }, { data: orders }] = await Promise.all([
    supabase
      .from("businesses")
      .select(
        "id, name, slug, status, suspended_reason, created_at, owner:profiles(full_name, email)"
      )
      .order("created_at", { ascending: false }),
    supabase.from("products").select("business_id"),
    supabase.from("orders").select("business_id, status, total_cents"),
  ]);

  const prodCounts = new Map<string, number>();
  for (const p of products ?? []) {
    prodCounts.set(p.business_id, (prodCounts.get(p.business_id) ?? 0) + 1);
  }
  const orderCounts = new Map<string, number>();
  const salesTotals = new Map<string, number>();
  for (const o of orders ?? []) {
    orderCounts.set(o.business_id, (orderCounts.get(o.business_id) ?? 0) + 1);
    if (o.status === "completed") {
      salesTotals.set(
        o.business_id,
        (salesTotals.get(o.business_id) ?? 0) + (o.total_cents ?? 0)
      );
    }
  }

  const rows: AdminBusinessRow[] = (businesses ?? []).map((b) => {
    const owner = Array.isArray(b.owner) ? b.owner[0] : b.owner;
    return {
      id: b.id,
      name: b.name,
      slug: b.slug,
      status: b.status as BusinessStatus,
      suspended_reason: b.suspended_reason ?? "",
      created_at: b.created_at,
      ownerName: owner?.full_name || "Owner",
      ownerEmail: owner?.email || "",
      productCount: prodCounts.get(b.id) ?? 0,
      orderCount: orderCounts.get(b.id) ?? 0,
      completedSalesCents: salesTotals.get(b.id) ?? 0,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Business Management
        </h1>
        <p className="text-sm text-muted">
          Monitor registered coffee shops and suspend or reactivate businesses while
          preserving all products, orders, and historical records.
        </p>
      </div>
      <AdminBusinessesManager businesses={rows} />
    </div>
  );
}

export default function AdminBusinessesPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <AdminBusinessesContent />
    </Suspense>
  );
}
