import { Suspense } from "react";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  AdminEventsManager,
  type AdminEventRow,
} from "@/components/admin/events-manager";

async function AdminEventsContent() {
  await requirePlatformAdmin("/admin/events");
  const supabase = await createClient();

  const [{ data: events }, { data: borders }, { data: participations }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, name, description, starts_at, ends_at, is_active, participation_requirement, reward_border_id"
      )
      .eq("scope", "platform")
      .order("created_at", { ascending: false }),
    supabase
      .from("profile_borders")
      .select("id, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase.from("event_participations").select("event_id"),
  ]);

  const borderNameMap = new Map((borders ?? []).map((b) => [b.id, b.name]));
  const partCounts = new Map<string, number>();
  for (const p of participations ?? []) {
    partCounts.set(p.event_id, (partCounts.get(p.event_id) ?? 0) + 1);
  }

  const rows: AdminEventRow[] = (events ?? []).map((ev) => {
    const req = (ev.participation_requirement ?? {}) as { min_completed_orders?: number };
    return {
      id: ev.id,
      name: ev.name,
      description: ev.description ?? "",
      starts_at: ev.starts_at,
      ends_at: ev.ends_at,
      is_active: Boolean(ev.is_active),
      reward_border_id: ev.reward_border_id,
      rewardBorderName: ev.reward_border_id
        ? borderNameMap.get(ev.reward_border_id) ?? null
        : null,
      minOrders: req.min_completed_orders ?? 1,
      participantCount: partCounts.get(ev.id) ?? 0,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Platform-Wide Events Management
        </h1>
        <p className="text-sm text-muted">
          Create and manage platform-wide customer events separate from individual
          coffee shop promotions.
        </p>
      </div>
      <AdminEventsManager events={rows} borders={borders ?? []} />
    </div>
  );
}

export default function AdminEventsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}>
      <AdminEventsContent />
    </Suspense>
  );
}
