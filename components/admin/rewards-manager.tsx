"use client";

import { useActionState } from "react";
import { Award, Plus } from "lucide-react";
import {
  adminUpsertProfileBorderAction,
  type AdminActionState,
} from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const initialState: AdminActionState = {};

export type AdminBorderRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  is_default: boolean;
  is_active: boolean;
  ownersCount: number;
};

export function AdminRewardsManager({ borders }: { borders: AdminBorderRow[] }) {
  const [state, action, pending] = useActionState(
    adminUpsertProfileBorderAction,
    initialState
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 p-6">
          <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
            <Plus className="h-4 w-4 text-accent" />
            Create Collectible Profile Border
          </h2>
          <p className="text-xs text-muted">
            Create new collectible frames that can be assigned as platform event rewards.
            Existing customer-owned borders are always preserved permanently.
          </p>

          <form action={action} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Border Name *</label>
                <Input name="name" required placeholder="e.g., Golden Espresso Frame" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Unique Slug *</label>
                <Input name="slug" required placeholder="e.g., golden-espresso" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Description / Unlock Condition</label>
              <Input
                name="description"
                placeholder="e.g., Unlocked by completing the Holiday Coffee Quest event."
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Primary Ring Color</label>
                <Input name="ringColor" type="color" defaultValue="#B45E2A" className="h-10" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Accent Glow Color</label>
                <Input name="accentColor" type="color" defaultValue="#E8B878" className="h-10" />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
              <input type="checkbox" name="isActive" defaultChecked className="rounded" />
              Active (available for event reward assignment)
            </label>

            {state.error ? <p className="text-xs text-danger">{state.error}</p> : null}
            {state.success ? <p className="text-xs text-matcha">{state.success}</p> : null}

            <div>
              <Button type="submit" disabled={pending}>
                {pending ? "Creating border..." : "Create Profile Border"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h3 className="font-display text-lg font-bold text-foreground">
          Profile Borders &amp; Distribution ({borders.length})
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {borders.map((b) => (
            <Card key={b.id}>
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-accent" />
                    <p className="font-semibold text-foreground">{b.name}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      b.is_active
                        ? "bg-matcha-soft text-matcha"
                        : "bg-surface-muted text-muted"
                    }`}
                  >
                    {b.is_default ? "Default Starter" : b.is_active ? "Active" : "Inactive"}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-muted">slug: {b.slug}</p>
                {b.description ? (
                  <p className="text-xs text-muted">{b.description}</p>
                ) : null}
                <p className="text-xs font-medium text-foreground">
                  Owned by {b.ownersCount} {b.ownersCount === 1 ? "customer" : "customers"}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
