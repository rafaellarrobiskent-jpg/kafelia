import { Suspense } from "react";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  AdminRewardsManager,
  type AdminBorderRow,
} from "@/components/admin/rewards-manager";

async function AdminRewardsContent() {
  await requirePlatformAdmin("/admin/rewards");
  const supabase = await createClient();

  const [{ data: borders }, { data: userBorders }] = await Promise.all([
    supabase
      .from("profile_borders")
      .select("id, slug, name, description, is_default, is_active")
      .order("created_at", { ascending: true }),
    supabase.from("user_borders").select("border_id"),
  ]);

  const ownerCounts = new Map<string, number>();
  for (const ub of userBorders ?? []) {
    ownerCounts.set(ub.border_id, (ownerCounts.get(ub.border_id) ?? 0) + 1);
  }

  const rows: AdminBorderRow[] = (borders ?? []).map((b) => ({
    id: b.id,
    slug: b.slug,
    name: b.name,
    description: b.description ?? "",
    is_default: Boolean(b.is_default),
    is_active: Boolean(b.is_active),
    ownersCount: ownerCounts.get(b.id) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Rewards &amp; Profile Border Management
        </h1>
        <p className="text-sm text-muted">
          Create collectible profile borders and monitor permanent customer ownership
          across the platform.
        </p>
      </div>
      <AdminRewardsManager borders={rows} />
    </div>
  );
}

export default function AdminRewardsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <AdminRewardsContent />
    </Suspense>
  );
}
