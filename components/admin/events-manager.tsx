"use client";

import { useActionState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import {
  adminUpsertPlatformEventAction,
  type AdminActionState,
} from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";

const initialState: AdminActionState = {};

export type AdminEventRow = {
  id: string;
  name: string;
  description: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  reward_border_id: string | null;
  rewardBorderName: string | null;
  minOrders: number;
  participantCount: number;
};

export function AdminEventsManager({
  events,
  borders,
}: {
  events: AdminEventRow[];
  borders: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(
    adminUpsertPlatformEventAction,
    initialState
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
            <Plus className="h-4 w-4 text-accent" />
            Create Platform-Wide Event
          </h2>
          <p className="text-xs text-muted">
            Platform-wide events are managed by Platform Admins and remain separate from
            business-specific promotions.
          </p>

          <form action={action} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Event Name *</label>
                <Input name="name" required placeholder="e.g., Kafélia Holiday Coffee Quest" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Min. Completed Orders</label>
                <Input name="minOrders" type="number" min={1} max={100} defaultValue={1} />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Description</label>
              <Textarea
                name="description"
                placeholder="Describe participation rules and rewards..."
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Starts At *</label>
                <Input name="startsAt" type="datetime-local" required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Ends At *</label>
                <Input name="endsAt" type="datetime-local" required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Reward Profile Border</label>
                <select
                  name="rewardBorderId"
                  className="h-10 w-full rounded-xl border border-border-warm bg-surface px-3 text-xs text-foreground"
                >
                  <option value="">None (No border reward)</option>
                  {borders.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
              <input type="checkbox" name="isActive" defaultChecked className="rounded" />
              Publish immediately (Active)
            </label>

            {state.error ? (
              <p className="text-xs text-danger">{state.error}</p>
            ) : null}
            {state.success ? (
              <p className="text-xs text-matcha">{state.success}</p>
            ) : null}

            <div>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving event..." : "Create Platform Event"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h3 className="font-display text-lg font-bold text-foreground">
          Existing Platform-Wide Events ({events.length})
        </h3>
        {events.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted">
              No platform-wide events created yet.
            </CardContent>
          </Card>
        ) : (
          events.map((ev) => (
            <Card key={ev.id}>
              <CardContent className="space-y-2 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-accent" />
                    <p className="font-semibold text-foreground">{ev.name}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      ev.is_active
                        ? "bg-matcha-soft text-matcha"
                        : "bg-surface-muted text-muted"
                    }`}
                  >
                    {ev.is_active ? "Published" : "Unpublished"}
                  </span>
                </div>
                {ev.description ? (
                  <p className="text-xs text-muted">{ev.description}</p>
                ) : null}
                <p className="text-xs text-muted">
                  Schedule: {new Date(ev.starts_at).toLocaleString()} →{" "}
                  {new Date(ev.ends_at).toLocaleString()} • Requirement:{" "}
                  <strong className="text-foreground">{ev.minOrders} order(s)</strong> •
                  Participants: <strong className="text-foreground">{ev.participantCount}</strong>
                  {ev.rewardBorderName ? ` • Reward: ${ev.rewardBorderName}` : ""}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
