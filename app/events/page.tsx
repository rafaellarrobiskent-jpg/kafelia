import { Suspense } from "react";
import Link from "next/link";
import { Calendar, Sparkles, Store } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getAuthIdentity } from "@/lib/auth/session";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AvatarWithBorder, type BorderVisualStyle } from "@/components/ui/avatar-with-border";
import { JoinEventButton } from "@/components/events/join-event-button";

async function EventsContent() {
  if (!isSupabaseConfigured()) {
    return (
      <EmptyState
        icon={<Sparkles className="h-6 w-6" />}
        title="No active coffee shop events yet"
        description="When registered coffee shops launch pickup challenges and collectible border events, they will appear here."
      />
    );
  }

  const supabase = await createClient();
  const identity = await getAuthIdentity();

  const [{ data: rawEvents }, { data: participations }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, business_id, scope, name, description, image_url, starts_at, ends_at, requirement_type, requirement_value, business:businesses(id, name, slug, status), reward_border:profile_borders(id, name, slug, css_config)"
      )
      .eq("is_active", true)
      .order("starts_at", { ascending: false }),
    identity
      ? supabase
          .from("event_participations")
          .select("event_id, progress_value, reward_granted")
          .eq("user_id", identity.id)
      : Promise.resolve({ data: [] }),
  ]);

  const participationMap = new Map(
    (participations ?? []).map((p) => [p.event_id, p])
  );

  const visibleEvents = (rawEvents ?? []).filter((ev) => {
    if (ev.scope === "platform" || !ev.business_id) return true;
    const biz = Array.isArray(ev.business) ? ev.business[0] : ev.business;
    return biz && (biz.status === "active" || biz.status === "paused");
  });

  if (visibleEvents.length === 0) {
    return (
      <EmptyState
        icon={<Sparkles className="h-6 w-6" />}
        title="No active events right now"
        description="Local coffee shops haven't launched an event yet. Explore registered cafes or create an event from your Business Hub."
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/shops"
              className="inline-flex h-10 items-center rounded-xl border border-border-warm bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              Browse Shops
            </Link>
            <Link
              href="/business"
              className="inline-flex h-10 items-center rounded-xl bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              Manage Business Events
            </Link>
          </div>
        }
      />
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {visibleEvents.map((ev) => {
        const biz = Array.isArray(ev.business) ? ev.business[0] : ev.business;
        const border = Array.isArray(ev.reward_border)
          ? ev.reward_border[0]
          : ev.reward_border;
        const part = participationMap.get(ev.id);

        return (
          <Card key={ev.id} className="flex flex-col overflow-hidden">
            {ev.image_url ? (
              <div className="aspect-[16/9] w-full overflow-hidden bg-surface-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ev.image_url}
                  alt={ev.name}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : null}

            <CardContent className="flex flex-1 flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <Link
                    href={biz ? `/shops/${biz.slug}` : "/shops"}
                    className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
                  >
                    <Store className="h-3.5 w-3.5" />
                    {biz?.name || "Kafélia Platform Event"}
                  </Link>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    Ends {new Date(ev.ends_at).toLocaleDateString()}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {ev.name}
                  </h2>
                  {ev.description ? (
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {ev.description}
                    </p>
                  ) : null}
                </div>

                <div className="rounded-xl border border-border-warm bg-background p-3 text-xs">
                  <span className="font-semibold text-foreground">Goal: </span>
                  <span className="text-muted">
                    {ev.requirement_type === "spend_amount"
                      ? `Spend ₱${ev.requirement_value} across completed pickup orders`
                      : `Complete ${ev.requirement_value} pickup order${
                          ev.requirement_value > 1 ? "s" : ""
                        }`}
                  </span>
                </div>

                {border ? (
                  <div className="flex items-center gap-3 rounded-xl border border-accent/25 bg-accent-soft/45 p-3">
                    <AvatarWithBorder
                      name={border.name}
                      borderSlug={border.slug}
                      borderStyle={(border.css_config as BorderVisualStyle) ?? null}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                        Border Reward
                      </p>
                      <p className="text-xs font-semibold text-foreground truncate">
                        {border.name}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border-warm pt-4">
                <Link
                  href={biz ? `/shops/${biz.slug}` : "/shops"}
                  className="text-xs font-medium text-muted hover:text-foreground"
                >
                  Open Shop →
                </Link>
                <JoinEventButton
                  eventId={ev.id}
                  businessId={ev.business_id}
                  isAuthenticated={Boolean(identity)}
                  joined={Boolean(part)}
                  rewardGranted={Boolean(part?.reward_granted)}
                  progress={part?.progress_value ?? 0}
                  target={ev.requirement_value}
                />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export default function EventsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            Events &amp; Collectible Rewards
          </p>
          <h1 className="font-display text-3xl font-bold text-foreground">
            Coffee Shop Events
          </h1>
          <p className="text-sm text-muted">
            Join business-hosted pickup events to unlock permanent, exclusive profile borders.
          </p>
        </div>
        <Link
          href="/profile#border-vault"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-warm bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-muted transition-colors"
        >
          <Sparkles className="h-4 w-4 text-accent" />
          Open My Border Vault
        </Link>
      </div>

      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-muted" />}
      >
        <EventsContent />
      </Suspense>
    </div>
  );
}
