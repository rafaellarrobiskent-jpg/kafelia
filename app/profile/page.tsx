import { Suspense } from "react";
import Link from "next/link";
import { LogOut, MapPin, Phone, Store, Sparkles } from "lucide-react";
import { requireVerifiedUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { logoutAction } from "@/lib/actions/auth";
import { STARTER_BORDER_SLUG } from "@/lib/types/domain";
import { Card, CardContent } from "@/components/ui/card";
import { AvatarWithBorder, type BorderVisualStyle } from "@/components/ui/avatar-with-border";
import { ProfileForm } from "@/components/profile/profile-form";
import { BorderVault, type OwnedBorder } from "@/components/profile/border-vault";
import { DeleteAccountCard } from "@/components/profile/delete-account-card";
import { Button } from "@/components/ui/button";

async function ProfileContent() {
  const user = await requireVerifiedUser("/profile");
  const supabase = await createClient();

  // Guarantee starter border ownership without overwriting already equipped border
  await supabase.rpc("ensure_starter_border");

  const [{ data: profile }, { data: rawOwnedBorders }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, email, full_name, location, phone, avatar_url, equipped_border_id, equipped_border:profile_borders(id, slug, name, css_config)"
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_borders")
      .select(
        "acquired_at, source_type, border:profile_borders!inner(id, slug, name, description, css_config)"
      )
      .eq("user_id", user.id)
      .order("acquired_at", { ascending: true }),
  ]);

  const equippedBorder = Array.isArray(profile?.equipped_border)
    ? profile.equipped_border[0]
    : profile?.equipped_border;

  const ownedBorders: OwnedBorder[] = (rawOwnedBorders ?? [])
    .map((ub): OwnedBorder | null => {
      const b = Array.isArray(ub.border) ? ub.border[0] : ub.border;
      if (!b) return null;
      const cssConfig: BorderVisualStyle | null =
        (b.css_config as BorderVisualStyle | null) ?? null;
      const slug = String(b.slug);
      return {
        borderId: String(b.id),
        slug,
        name:
          slug === STARTER_BORDER_SLUG
            ? "Kafélia Starter Border"
            : String(b.name),
        description: String(b.description ?? ""),
        cssConfig,
        sourceType: String(ub.source_type),
        acquiredAt: String(ub.acquired_at),
      };
    })
    .filter((x): x is OwnedBorder => Boolean(x));

  const displayName = profile?.full_name || user.email?.split("@")[0] || "Member";

  return (
    <div className="space-y-8">
      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardContent className="flex flex-col items-center space-y-5 p-6 text-center">
            <AvatarWithBorder
              name={displayName}
              avatarUrl={profile?.avatar_url}
              borderSlug={equippedBorder?.slug ?? null}
              borderStyle={(equippedBorder?.css_config as BorderVisualStyle) ?? null}
              size="xl"
            />
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-foreground">
                {displayName}
              </h2>
              <p className="text-xs text-muted">{profile?.email ?? user.email}</p>
              <p className="inline-flex items-center justify-center gap-1 text-xs text-muted">
                <MapPin className="h-3.5 w-3.5 text-accent" />
                {profile?.location ? profile.location : "Location not set yet"}
              </p>
              <p className="inline-flex items-center justify-center gap-1 text-xs text-muted">
                <Phone className="h-3.5 w-3.5 text-accent" />
                {profile?.phone ? profile.phone : "Phone number not set yet"}
              </p>
              <p className="text-xs font-medium text-accent">
                {equippedBorder
                  ? `Active Border: ${
                      equippedBorder.slug === STARTER_BORDER_SLUG
                        ? "Kafélia Starter Border"
                        : equippedBorder.name
                    }`
                  : "No border equipped"}
              </p>
            </div>

            <div className="flex w-full flex-wrap justify-center gap-2 border-t border-border-warm pt-4">
              <Link
                href="/business"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-warm bg-background px-3.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                <Store className="h-3.5 w-3.5 text-accent" />
                Business Hub
              </Link>
              <Link
                href="/events"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-warm bg-background px-3.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                Browse Events
              </Link>
              <form action={logoutAction}>
                <Button type="submit" variant="ghost" size="sm">
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="font-display text-xl font-bold text-foreground">
              Account Details
            </h2>
            <ProfileForm
              fullName={profile?.full_name ?? ""}
              email={profile?.email ?? user.email ?? ""}
              location={profile?.location ?? ""}
              phone={profile?.phone ?? ""}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-6">
          <BorderVault
            userName={displayName}
            avatarUrl={profile?.avatar_url ?? null}
            equippedBorderId={profile?.equipped_border_id ?? null}
            ownedBorders={ownedBorders}
          />
        </CardContent>
      </Card>

      <DeleteAccountCard />
    </div>
  );
}

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Customer Profile
        </p>
        <h1 className="font-display text-3xl font-bold text-foreground">
          Profile &amp; Border Vault
        </h1>
      </div>

      <Suspense
        fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}
      >
        <ProfileContent />
      </Suspense>
    </div>
  );
}
