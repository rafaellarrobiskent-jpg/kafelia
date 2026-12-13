import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  Clock,
  Coffee,
  MapPin,
  Phone,
  Sparkles,
  Star,
  Tag,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getAuthIdentity } from "@/lib/auth/session";
import { BusinessStatusBadge } from "@/components/ui/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  StorefrontProductCard,
  type StorefrontProduct,
} from "@/components/shop/product-customizer";
import { JoinEventButton } from "@/components/events/join-event-button";
import { ShopReviews, type ShopReviewItem } from "@/components/shop/shop-reviews";
import { formatCurrencyCents } from "@/lib/validators/common";
import { type BusinessStatus } from "@/lib/types/domain";

async function ShopStorefrontContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!isSupabaseConfigured()) {
    notFound();
  }

  const { slug } = await params;
  const supabase = await createClient();
  const identity = await getAuthIdentity();

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (!business) {
    notFound();
  }

  const [
    { data: rawProducts },
    { data: sizes },
    { data: addons },
    { data: addonLinks },
    { data: customRules },
    { data: promotions },
    { data: events },
    { data: participations },
    { data: rawReviews },
  ] = await Promise.all([
    supabase
      .from("products")
      .select("*, category:product_categories(id, name, slug, menu_group, sort_order)")
      .eq("business_id", business.id)
      .eq("is_archived", false)
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("product_sizes")
      .select("id, product_id, name, price_delta_cents, is_available, sort_order")
      .eq("business_id", business.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("product_addons")
      .select("id, name, price_cents, is_available")
      .eq("business_id", business.id)
      .order("name", { ascending: true }),
    supabase
      .from("product_addon_links")
      .select("product_id, addon_id")
      .eq("business_id", business.id),
    supabase
      .from("product_customization_rules")
      .select("product_id, allow_sugar_level, sugar_levels, allow_ice_level, ice_levels")
      .eq("business_id", business.id),
    supabase
      .from("promotions")
      .select("id, title, description, code, discount_type, discount_value, min_order_cents")
      .eq("business_id", business.id)
      .eq("is_active", true),
    supabase
      .from("events")
      .select(
        "id, name, description, image_url, starts_at, ends_at, requirement_type, requirement_value, reward_border:profile_borders(id, name, slug)"
      )
      .eq("business_id", business.id)
      .eq("is_active", true)
      .order("starts_at", { ascending: true }),
    identity
      ? supabase
          .from("event_participations")
          .select("event_id, progress_value, reward_granted")
          .eq("business_id", business.id)
          .eq("user_id", identity.id)
      : Promise.resolve({ data: [] }),
    supabase
      .from("business_reviews")
      .select("id, user_id, rating, comment, updated_at, author:profiles(full_name)")
      .eq("business_id", business.id)
      .order("updated_at", { ascending: false })
      .limit(30),
  ]);

  const shopReviews: ShopReviewItem[] = (rawReviews ?? []).map((r) => {
    const author = Array.isArray(r.author) ? r.author[0] : r.author;
    return {
      id: r.id,
      userId: r.user_id,
      authorName: author?.full_name || "Customer",
      rating: r.rating,
      comment: r.comment ?? "",
      updatedAt: r.updated_at,
    };
  });

  const avgRating =
    shopReviews.length > 0
      ? shopReviews.reduce((sum, r) => sum + r.rating, 0) / shopReviews.length
      : null;

  const addonById = new Map((addons ?? []).map((a) => [a.id, a]));
  const participationMap = new Map(
    (participations ?? []).map((p) => [p.event_id, p])
  );

  type GroupedCategory = {
    id: string;
    name: string;
    slug: string;
    menuGroup: "drinks" | "food";
    sortOrder: number;
    items: StorefrontProduct[];
  };

  const categoryMetaMap = new Map<string, Omit<GroupedCategory, "items">>();

  const products: StorefrontProduct[] = (rawProducts ?? []).map((prod) => {
    const cat = Array.isArray(prod.category) ? prod.category[0] : prod.category;
    const catId = cat?.id ?? "uncategorized";
    const catName = cat?.name ?? "Menu";
    const catSlug = cat?.slug ?? "menu";
    const menuGroup = cat?.menu_group === "food" ? "food" : "drinks";
    const sortOrder = typeof cat?.sort_order === "number" ? cat.sort_order : 999;

    if (!categoryMetaMap.has(catId)) {
      categoryMetaMap.set(catId, {
        id: catId,
        name: catName,
        slug: catSlug,
        menuGroup,
        sortOrder,
      });
    }

    const prodSizes = (sizes ?? []).filter((s) => s.product_id === prod.id);
    const linkedAddonIds = (addonLinks ?? [])
      .filter((l) => l.product_id === prod.id)
      .map((l) => l.addon_id);
    const prodAddons = linkedAddonIds
      .map((id) => addonById.get(id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
    const rule = (customRules ?? []).find((r) => r.product_id === prod.id);

    return {
      id: prod.id,
      business_id: prod.business_id,
      name: prod.name,
      price_cents: prod.price_cents,
      image_url: prod.image_url,
      is_available: prod.is_available,
      is_featured: prod.is_featured,
      allow_customization: prod.allow_customization,
      categoryName: catName,
      categorySlug: catSlug,
      sizes: prodSizes,
      addons: prodAddons,
      allowSugarLevel: rule?.allow_sugar_level ?? true,
      sugarLevels: Array.isArray(rule?.sugar_levels)
        ? (rule.sugar_levels as string[])
        : [],
      allowIceLevel: rule?.allow_ice_level ?? true,
      iceLevels: Array.isArray(rule?.ice_levels)
        ? (rule.ice_levels as string[])
        : [],
    };
  });

  const groupedCategories: GroupedCategory[] = Array.from(categoryMetaMap.values())
    .map((meta) => ({
      ...meta,
      items: products.filter((p) => p.categorySlug === meta.slug),
    }))
    .sort((a, b) => {
      if (a.menuGroup !== b.menuGroup) {
        return a.menuGroup === "drinks" ? -1 : 1;
      }
      if (a.sortOrder !== b.sortOrder) {
        return a.sortOrder - b.sortOrder;
      }
      return a.name.localeCompare(b.name);
    });

  const hours = (business.operating_hours ?? {}) as Record<
    string,
    { open?: string; close?: string; closed?: boolean }
  >;

  const shopAcceptsOrders = business.status === "active";
  const isOwnShop = Boolean(identity && business.owner_id === identity.id);

  return (
    <div className="space-y-10">
      {/* Storefront Hero */}
      <section className="overflow-hidden rounded-3xl border border-border-warm bg-surface shadow-sm">
        <div className="relative h-52 w-full bg-gradient-to-br from-[#3A2419] to-[#6B4027] sm:h-64">
          {business.cover_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={business.cover_image_url}
              alt={business.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-white/25">
              <Coffee className="h-16 w-16" />
            </div>
          )}
          <div className="absolute right-4 top-4 flex items-center gap-2">
            {isOwnShop ? (
              <Link
                href={`/business/${business.id}/settings#shop-media`}
                className="inline-flex items-center gap-1.5 rounded-full bg-foreground/85 px-3.5 py-1.5 text-xs font-semibold text-background shadow-md backdrop-blur-xs hover:bg-foreground transition-colors"
              >
                <Camera className="h-3.5 w-3.5" />
                Edit Shop Photo &amp; Logo
              </Link>
            ) : null}
            <BusinessStatusBadge status={business.status as BusinessStatus} />
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {business.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={business.logo_url}
                  alt={`${business.name} logo`}
                  className="h-16 w-16 rounded-2xl border border-border-warm object-cover shadow-sm"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-foreground text-xl font-bold text-background">
                  {business.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                    {business.name}
                  </h1>
                  {avgRating !== null ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border-warm bg-background px-2.5 py-1 text-xs font-semibold text-foreground">
                      <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                      {avgRating.toFixed(1)}
                      <span className="font-normal text-muted">
                        ({shopReviews.length})
                      </span>
                    </span>
                  ) : null}
                </div>
                {business.tagline ? (
                  <p className="mt-0.5 text-sm text-muted">{business.tagline}</p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-muted">
              {business.address ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-background px-3 py-2">
                  <MapPin className="h-3.5 w-3.5 text-accent" />
                  {business.address}
                </span>
              ) : null}
              {business.phone ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-background px-3 py-2">
                  <Phone className="h-3.5 w-3.5 text-accent" />
                  {business.phone}
                </span>
              ) : null}
            </div>
          </div>

          {business.description ? (
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted">
              {business.description}
            </p>
          ) : null}

          {isOwnShop ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent-soft/60 px-4 py-3 text-sm text-foreground">
              <span>
                You own this coffee shop. Business owners cannot place customer orders
                from their own store.
              </span>
              <Link
                href={`/business/${business.id}/overview`}
                className="font-semibold text-accent hover:underline"
              >
                Manage in Business Hub →
              </Link>
            </div>
          ) : null}

          {!shopAcceptsOrders ? (
            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-foreground">
              <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
              <span>
                {business.status === "paused"
                  ? "This storefront is temporarily paused and not accepting new pickup orders right now."
                  : "This coffee shop is permanently closed. Historical orders remain preserved."}
              </span>
            </div>
          ) : null}
        </div>
      </section>

      {/* Active Promotions & Events */}
      {(promotions && promotions.length > 0) || (events && events.length > 0) ? (
        <section className="grid gap-6 lg:grid-cols-2">
          {promotions && promotions.length > 0 ? (
            <Card>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
                  <Tag className="h-4 w-4" />
                  Active Shop Promotions
                </div>
                <div className="space-y-2.5">
                  {promotions.map((promo) => (
                    <div
                      key={promo.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border-warm bg-background px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {promo.title}
                        </p>
                        <p className="text-xs text-muted">
                          {promo.discount_type === "percentage"
                            ? `${promo.discount_value}% off`
                            : `${formatCurrencyCents(promo.discount_value)} off`}
                          {promo.min_order_cents > 0
                            ? ` • Min. ${formatCurrencyCents(promo.min_order_cents)}`
                            : ""}
                        </p>
                      </div>
                      {promo.code ? (
                        <span className="rounded-lg border border-accent/30 bg-accent-soft px-2.5 py-1 font-mono text-xs font-bold text-accent">
                          {promo.code}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}

          {events && events.length > 0 ? (
            <Card>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
                  <Sparkles className="h-4 w-4" />
                  Shop Events &amp; Collectible Borders
                </div>
                <div className="space-y-3">
                  {events.map((ev) => {
                    const rewardBorder = Array.isArray(ev.reward_border)
                      ? ev.reward_border[0]
                      : ev.reward_border;
                    const part = participationMap.get(ev.id);
                    return (
                      <div
                        key={ev.id}
                        className="flex flex-col gap-3 rounded-xl border border-border-warm bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-foreground">
                            {ev.name}
                          </p>
                          <p className="text-xs text-muted">
                            {ev.description || "Complete pickup orders to unlock reward"}
                          </p>
                          {rewardBorder ? (
                            <p className="text-xs font-medium text-accent">
                              Reward: {rewardBorder.name}
                            </p>
                          ) : null}
                        </div>
                        <JoinEventButton
                          eventId={ev.id}
                          businessId={business.id}
                          isAuthenticated={Boolean(identity)}
                          joined={Boolean(part)}
                          rewardGranted={Boolean(part?.reward_granted)}
                          progress={part?.progress_value ?? 0}
                          target={ev.requirement_value}
                          loginRedirect={`/shops/${business.slug}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ) : null}
        </section>
      ) : null}

      {/* Menu */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              Pickup Menu
            </p>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Drinks &amp; Food Menu
            </h2>
          </div>
          {identity ? (
            <Link
              href="/cart"
              className="text-sm font-medium text-accent hover:underline"
            >
              View Pickup Cart →
            </Link>
          ) : null}
        </div>

        {products.length === 0 ? (
          <EmptyState
            icon={<Coffee className="h-6 w-6" />}
            title="No menu items listed yet"
            description="This coffee shop is setting up its menu. Check back soon!"
          />
        ) : (
          <div className="space-y-10">
            {groupedCategories.map((group) => (
              <div key={group.id} className="space-y-4">
                <div className="flex items-center justify-between border-b border-border-warm pb-2">
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-display text-xl font-bold text-foreground">
                      {group.name}
                    </h3>
                    <span className="rounded-full border border-border-warm bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-muted">
                      {group.menuGroup === "food" ? "Food" : "Drinks"}
                    </span>
                  </div>
                  <span className="text-xs text-muted">
                    {group.items.length}{" "}
                    {group.items.length === 1 ? "item" : "items"}
                  </span>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {group.items.map((product) => (
                    <StorefrontProductCard
                      key={product.id}
                      product={product}
                      shopName={business.name}
                      shopSlug={business.slug}
                      shopAcceptsOrders={shopAcceptsOrders}
                      isOwnShop={isOwnShop}
                      isAuthenticated={Boolean(identity)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Customer Ratings & Reviews */}
      <ShopReviews
        businessId={business.id}
        shopSlug={business.slug}
        reviews={shopReviews}
        currentUserId={identity?.id ?? null}
        isOwnShop={isOwnShop}
      />

      {/* Operating Hours */}
      <section>
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
              <Clock className="h-4 w-4 text-accent" />
              Operating Hours
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {[
                "monday",
                "tuesday",
                "wednesday",
                "thursday",
                "friday",
                "saturday",
                "sunday",
              ].map((day) => {
                const entry = hours[day];
                return (
                  <div
                    key={day}
                    className="flex items-center justify-between rounded-xl border border-border-warm/80 bg-background px-3.5 py-2 text-xs"
                  >
                    <span className="capitalize font-medium text-foreground">{day}</span>
                    <span className="font-mono text-muted">
                      {entry?.closed
                        ? "Closed"
                        : `${entry?.open ?? "08:00"} – ${entry?.close ?? "18:00"}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

export default function ShopDetailPage(props: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Suspense
        fallback={<div className="h-96 animate-pulse rounded-3xl bg-surface-muted" />}
      >
        <ShopStorefrontContent params={props.params} />
      </Suspense>
    </div>
  );
}
