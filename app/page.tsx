import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Coffee,
  CupSoda,
  MapPin,
  Search,
  Sparkles,
  Store,
  Timer,
} from "lucide-react";
import { GENERAL_CATEGORIES } from "@/lib/types/domain";
import { getAuthIdentity } from "@/lib/auth/session";
import { getMarketplaceData } from "@/lib/queries/marketplace";
import { formatCurrencyCents, slugify } from "@/lib/validators/common";
import { BusinessStatusBadge } from "@/components/ui/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

async function DiscoveryFeed({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const category = typeof params.category === "string" ? params.category.trim() : "";

  const { shops, featuredProducts, categories } = await getMarketplaceData({
    q,
    category,
  });

  const displayCategories =
    categories.length > 0
      ? categories
      : GENERAL_CATEGORIES.map((name) => ({ id: name, name, slug: slugify(name) }));

  return (
    <div className="space-y-14">
      {/* Search & Category Filters */}
      <section className="rounded-3xl border border-border-warm bg-surface p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(31,21,16,0.08)]">
        <form
          action="/"
          method="get"
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search coffee shops, drinks, or neighborhoods..."
              className="h-11 w-full rounded-xl border border-border-warm bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
          {category ? <input type="hidden" name="category" value={category} /> : null}
          <button
            type="submit"
            className="h-11 rounded-xl bg-foreground px-5 text-sm font-medium text-background hover:bg-foreground/90 transition-colors cursor-pointer"
          >
            Search
          </button>
          {q || category ? (
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-border-warm px-4 text-sm font-medium text-muted hover:bg-surface-muted hover:text-foreground transition-colors"
            >
              Reset
            </Link>
          ) : null}
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Link
            href={q ? `/?q=${encodeURIComponent(q)}` : "/"}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              !category
                ? "bg-accent text-white shadow-sm"
                : "border border-border-warm bg-background text-muted hover:text-foreground"
            }`}
          >
            All Categories
          </Link>
          {displayCategories.map((cat) => {
            const active = category === cat.slug;
            const href = q
              ? `/?q=${encodeURIComponent(q)}&category=${encodeURIComponent(cat.slug)}`
              : `/?category=${encodeURIComponent(cat.slug)}`;
            return (
              <Link
                key={cat.slug}
                href={href}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-accent text-white shadow-sm"
                    : "border border-border-warm bg-background text-muted hover:text-foreground"
                }`}
              >
                {cat.name}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Coffee Products (shown only when real featured drinks exist) */}
      {featuredProducts.length > 0 ? (
        <section>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                Barista Picks
              </p>
              <h2 className="font-display text-2xl font-bold text-foreground">
                Featured Drinks
              </h2>
            </div>
            <Link
              href="/shops"
              className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
            >
              Browse all menus <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <Link
                key={product.id}
                href={
                  product.business
                    ? `/shops/${product.business.slug}#product-${product.id}`
                    : "/shops"
                }
                className="group block"
              >
                <Card className="h-full overflow-hidden transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-surface-muted">
                    {product.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-accent/60">
                        <CupSoda className="h-10 w-10" />
                      </div>
                    )}
                  </div>
                  <CardContent className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-foreground line-clamp-1">
                        {product.name}
                      </h3>
                      <span className="font-mono text-sm font-semibold text-accent shrink-0">
                        {formatCurrencyCents(product.price_cents)}
                      </span>
                    </div>
                    <p className="text-xs text-muted line-clamp-1">
                      {product.business?.name} • {product.category?.name ?? "Coffee"}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Coffee Shop Discovery */}
      <section>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              Local Roasters &amp; Cafes
            </p>
            <h2 className="font-display text-2xl font-bold text-foreground">
              {q || category ? "Matching Coffee Shops" : "Coffee Shop Directory"}
            </h2>
          </div>
          <Link
            href="/shops"
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            View directory <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {shops.length === 0 ? (
          <EmptyState
            icon={<Store className="h-6 w-6" />}
            title={
              q || category
                ? "No coffee shops match your current search"
                : "No coffee shops have opened on Kafélia yet"
            }
            description={
              q || category
                ? "Try clearing your search or exploring all coffee categories."
                : "Kafélia starts with real local cafes — zero fake or demo storefronts. Own a coffee shop? Register your storefront in minutes and start taking orders."
            }
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                {q || category ? (
                  <Link
                    href="/"
                    className="inline-flex h-10 items-center rounded-xl border border-border-warm bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-muted"
                  >
                    Show All
                  </Link>
                ) : null}
                <Link
                  href="/business"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
                >
                  Open a Coffee Shop
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shops.map((shop) => (
              <Link
                key={shop.id}
                href={`/shops/${shop.slug}`}
                className="group block"
              >
                <Card className="h-full overflow-hidden transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md">
                  <div className="relative h-40 w-full overflow-hidden bg-surface-muted">
                    {shop.cover_image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={shop.cover_image_url}
                        alt={shop.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-accent-soft to-surface-muted text-accent/60">
                        <Coffee className="h-10 w-10" />
                      </div>
                    )}
                    <div className="absolute right-3 top-3">
                      <BusinessStatusBadge status={shop.status} />
                    </div>
                  </div>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-3">
                      {shop.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={shop.logo_url}
                          alt={`${shop.name} logo`}
                          className="h-11 w-11 rounded-xl border border-border-warm object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-foreground text-sm font-bold text-background">
                          {shop.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-semibold text-foreground truncate">
                          {shop.name}
                        </h3>
                        {shop.tagline ? (
                          <p className="text-xs text-muted truncate">{shop.tagline}</p>
                        ) : null}
                      </div>
                    </div>

                    {shop.address ? (
                      <p className="flex items-center gap-1.5 text-xs text-muted">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span className="truncate">{shop.address}</span>
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

async function HeroActionButtons() {
  const identity = await getAuthIdentity();

  if (identity) {
    return (
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link
          href="/shops"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white shadow-sm hover:bg-accent-hover transition-colors"
        >
          Explore Coffee Shops
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/business"
          className="inline-flex h-11 items-center rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white hover:bg-white/15 transition-colors"
        >
          Sign up as Business Owner
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      <Link
        href="/shops"
        className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white shadow-sm hover:bg-accent-hover transition-colors"
      >
        Explore Coffee Shops
        <ArrowRight className="h-4 w-4" />
      </Link>
      <Link
        href="/register/customer"
        className="inline-flex h-11 items-center rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white hover:bg-white/15 transition-colors"
      >
        Sign up as Customer
      </Link>
      <Link
        href="/register/owner"
        className="inline-flex h-11 items-center rounded-xl px-4 text-sm font-medium text-[#F7EADF] hover:bg-white/10 transition-colors"
      >
        Sign up as Business Owner
      </Link>
    </div>
  );
}

export default function HomePage(props: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-border-warm bg-gradient-to-br from-[#2B1B13] via-[#3A2419] to-[#563320] px-5 py-8 text-[#FAF6F0] shadow-xl sm:px-10 sm:py-16">
        <div className="relative z-10 grid gap-8 lg:grid-cols-[1.3fr_0.9fr] lg:items-center lg:gap-10">
          <div className="space-y-4 sm:space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium tracking-wide text-[#F7EADF] sm:px-3.5 sm:text-xs">
              <Coffee className="h-3.5 w-3.5 text-[#E8B878]" />
              Local Coffee &amp; Food Marketplace • COD &amp; Store Pickup
            </span>

            <h1 className="font-display text-2xl font-bold leading-snug tracking-tight sm:text-4xl sm:leading-tight lg:text-5xl">
              Order fresh from local coffee shops. Delivered or ready for pickup.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#E6DACE] sm:text-base">
              Browse independent cafes, customize your size, ice, sugar, and add-ons,
              track live bar preparation, and unlock collectible profile borders through
              in-shop events.
            </p>

            <Suspense
              fallback={
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/shops"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white shadow-sm"
                  >
                    Explore Coffee Shops
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              }
            >
              <HeroActionButtons />
            </Suspense>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <Timer className="h-4 w-4 text-[#E8B878]" />
                Cash on Delivery &amp; Store Pickup
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#E6DACE]">
                Every order is prepared fresh to order. Pay cash upon delivery (COD) or
                when you collect your order at the shop.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <Sparkles className="h-4 w-4 text-[#E8B878]" />
                Collectible Profile Borders
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#E6DACE]">
                Start with the Kafélia Starter Border on signup and earn permanent
                event-exclusive frames from local cafes.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-10">
        <Suspense
          fallback={
            <div className="space-y-6">
              <div className="h-28 animate-pulse rounded-3xl bg-surface-muted" />
              <div className="h-64 animate-pulse rounded-2xl bg-surface-muted" />
            </div>
          }
        >
          <DiscoveryFeed searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
