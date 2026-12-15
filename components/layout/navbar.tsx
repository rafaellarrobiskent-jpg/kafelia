import { Suspense } from "react";
import Link from "next/link";
import { ShieldCheck, ShoppingBag, Store, Sparkles, UserCheck } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { AvatarWithBorder, type BorderVisualStyle } from "@/components/ui/avatar-with-border";
import { BusinessOrderNotifier } from "@/components/layout/business-order-notifier";
import { CustomerOrderNotifier } from "@/components/layout/customer-order-notifier";
import { LocationOnboardingModal } from "@/components/layout/location-onboarding-modal";
import { MobileNavMenu } from "@/components/layout/mobile-nav-menu";

async function NavAuthSection() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Link
          href="/login"
          className="whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium text-muted hover:bg-surface-muted hover:text-foreground transition-colors sm:px-3.5 sm:text-sm"
        >
          Sign in
        </Link>
        <Link
          href="/register"
          className="whitespace-nowrap rounded-xl bg-accent px-3 py-2 text-xs font-medium text-white shadow-sm hover:bg-accent-hover transition-colors sm:px-4 sm:text-sm"
        >
          Join <span className="hidden sm:inline">Kafélia</span>
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Link
          href="/login"
          className="whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium text-muted hover:bg-surface-muted hover:text-foreground transition-colors sm:px-3.5 sm:text-sm"
        >
          Sign in
        </Link>
        <Link
          href="/register"
          className="whitespace-nowrap rounded-xl bg-accent px-3 py-2 text-xs font-medium text-white shadow-sm hover:bg-accent-hover transition-colors sm:px-4 sm:text-sm"
        >
          Join <span className="hidden sm:inline">Kafélia</span>
        </Link>
      </div>
    );
  }

  const [{ data: profile }, { data: cart }, { data: ownedBiz }, { data: staffBiz }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "full_name, location, phone, avatar_url, is_platform_admin, account_status, equipped_border:profile_borders(slug, css_config)"
        )
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("carts")
        .select("id, cart_items(quantity)")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("businesses")
        .select("id")
        .eq("owner_id", userId)
        .neq("status", "closed"),
      supabase
        .from("business_memberships")
        .select("business_id")
        .eq("user_id", userId)
        .eq("status", "active"),
    ]);

  const managedBusinessIds = Array.from(
    new Set([
      ...(ownedBiz ?? []).map((b) => b.id),
      ...(staffBiz ?? []).map((m) => m.business_id),
    ])
  );

  let initialPendingCount = 0;
  if (managedBusinessIds.length > 0) {
    const { count } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("business_id", managedBusinessIds)
      .eq("status", "pending");
    initialPendingCount = count ?? 0;
  }

  const cartCount = Array.isArray(cart?.cart_items)
    ? cart.cart_items.reduce(
        (sum: number, item: { quantity?: number }) => sum + (item.quantity ?? 0),
        0
      )
    : 0;

  const equippedBorder = Array.isArray(profile?.equipped_border)
    ? profile?.equipped_border[0]
    : profile?.equipped_border;

  const needsContactInfo = !profile?.location?.trim() || !profile?.phone?.trim();
  const isPlatformAdmin = Boolean(
    profile?.is_platform_admin && profile?.account_status === "active"
  );

  return (
    <div className="flex items-center gap-2 sm:gap-3">
      {needsContactInfo ? (
        <LocationOnboardingModal
          userName={profile?.full_name || "Friend"}
          initialLocation={profile?.location || ""}
          initialPhone={profile?.phone || ""}
        />
      ) : null}

      <CustomerOrderNotifier />

      {isPlatformAdmin ? (
        <Link
          href="/admin/overview"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-soft px-3 text-xs font-semibold text-accent hover:bg-accent/15 transition-colors sm:text-sm"
        >
          <ShieldCheck className="h-4 w-4" />
          <span className="hidden sm:inline">Admin</span>
        </Link>
      ) : null}

      {managedBusinessIds.length > 0 ? (
        <BusinessOrderNotifier initialPendingCount={initialPendingCount} />
      ) : null}

      <Link
        href="/cart"
        className="relative flex h-10 items-center gap-2 rounded-xl border border-border-warm bg-surface px-3 text-sm font-medium text-foreground hover:bg-surface-muted transition-colors"
        aria-label="Pickup cart"
      >
        <ShoppingBag className="h-4 w-4 text-accent" />
        <span className="hidden sm:inline">Cart</span>
        {cartCount > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-white">
            {cartCount}
          </span>
        ) : null}
      </Link>

      <Link
        href="/orders"
        className="hidden md:inline-flex h-10 items-center rounded-xl px-3 text-sm font-medium text-muted hover:bg-surface-muted hover:text-foreground transition-colors"
      >
        Orders
      </Link>

      <Link
        href="/profile"
        className="flex items-center gap-2.5 rounded-full border border-border-warm bg-surface py-1 pl-1 pr-3 hover:bg-surface-muted transition-colors"
      >
        <AvatarWithBorder
          name={profile?.full_name || "Member"}
          avatarUrl={profile?.avatar_url}
          borderSlug={equippedBorder?.slug ?? null}
          borderStyle={(equippedBorder?.css_config as BorderVisualStyle) ?? null}
          size="sm"
        />
        <span className="hidden sm:inline max-w-[120px] truncate text-sm font-medium text-foreground">
          {profile?.full_name || "Profile"}
        </span>
      </Link>
    </div>
  );
}

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border-warm/80 bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/kafelia-logo.png"
              alt="Kafélia"
              className="h-9 w-auto rounded-xl object-contain shadow-sm transition-transform group-hover:scale-[1.02] sm:h-10"
            />
          </Link>

          <nav className="hidden lg:flex items-center gap-1 text-sm font-medium text-muted">
            <Link
              href="/shops"
              className="flex items-center gap-1.5 rounded-xl px-3 py-2 hover:bg-surface-muted hover:text-foreground transition-colors"
            >
              <Store className="h-4 w-4 text-accent" />
              Coffee Shops
            </Link>
            <Link
              href="/events"
              className="flex items-center gap-1.5 rounded-xl px-3 py-2 hover:bg-surface-muted hover:text-foreground transition-colors"
            >
              <Sparkles className="h-4 w-4 text-accent" />
              Events &amp; Rewards
            </Link>
            <Link
              href="/business"
              className="flex items-center gap-1.5 rounded-xl px-3 py-2 hover:bg-surface-muted hover:text-foreground transition-colors"
            >
              <UserCheck className="h-4 w-4 text-matcha" />
              Business Hub
            </Link>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Suspense
            fallback={
              <div className="h-10 w-28 animate-pulse rounded-xl bg-surface-muted" />
            }
          >
            <NavAuthSection />
          </Suspense>
          <MobileNavMenu />
        </div>
      </div>
    </header>
  );
}
