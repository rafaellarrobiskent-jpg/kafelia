import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Coffee, MapPin, Search, Star, Store } from "lucide-react";
import { GENERAL_CATEGORIES } from "@/lib/types/domain";
import { getMarketplaceData } from "@/lib/queries/marketplace";
import { slugify } from "@/lib/validators/common";
import { BusinessStatusBadge } from "@/components/ui/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

async function ShopDirectoryContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const category = typeof params.category === "string" ? params.category.trim() : "";

  const { shops, categories } = await getMarketplaceData({ q, category });
  const displayCategories =
    categories.length > 0
      ? categories
      : GENERAL_CATEGORIES.map((name) => ({ id: name, name, slug: slugify(name) }));

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-border-warm bg-surface p-5">
        <form
          action="/shops"
          method="get"
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search coffee shops by name or address..."
              className="h-10 w-full rounded-xl border border-border-warm bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
          {category ? <input type="hidden" name="category" value={category} /> : null}
          <button
            type="submit"
            className="h-10 rounded-xl bg-foreground px-5 text-sm font-medium text-background hover:bg-foreground/90 cursor-pointer"
          >
            Find Shops
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Link
            href={q ? `/shops?q=${encodeURIComponent(q)}` : "/shops"}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              !category
                ? "bg-accent text-white"
                : "border border-border-warm bg-background text-muted hover:text-foreground"
            }`}
          >
            All Categories
          </Link>
          {displayCategories.map((cat) => {
            const active = category === cat.slug;
            const href = q
              ? `/shops?q=${encodeURIComponent(q)}&category=${encodeURIComponent(cat.slug)}`
              : `/shops?category=${encodeURIComponent(cat.slug)}`;
            return (
              <Link
                key={cat.slug}
                href={href}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-accent text-white"
                    : "border border-border-warm bg-background text-muted hover:text-foreground"
                }`}
              >
                {cat.name}
              </Link>
            );
          })}
        </div>
      </div>

      {shops.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title={
            q || category
              ? "No registered coffee shops matched your filter"
              : "No coffee shops registered yet"
          }
          description={
            q || category
              ? "Try another shop name or reset your category filter."
              : "Real local coffee shops appear here as soon as owners register on Kafélia."
          }
          action={
            <div className="flex flex-wrap justify-center gap-3">
              {q || category ? (
                <Link
                  href="/shops"
                  className="inline-flex h-10 items-center rounded-xl border border-border-warm bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-muted"
                >
                  Clear filters
                </Link>
              ) : null}
              <Link
                href="/business"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
              >
                Register Your Coffee Shop
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((shop) => (
            <Link key={shop.id} href={`/shops/${shop.slug}`} className="group block">
              <Card className="h-full overflow-hidden transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md">
                <div className="relative h-44 w-full overflow-hidden bg-surface-muted">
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
                      <h2 className="font-display text-lg font-semibold text-foreground truncate">
                        {shop.name}
                      </h2>
                      {shop.tagline ? (
                        <p className="text-xs text-muted truncate">{shop.tagline}</p>
                      ) : null}
                    </div>
                  </div>
                  {shop.description ? (
                    <p className="text-xs leading-relaxed text-muted line-clamp-2">
                      {shop.description}
                    </p>
                  ) : null}
                  <div className="flex items-center justify-between gap-2 pt-0.5 text-xs text-muted">
                    {shop.address ? (
                      <p className="flex min-w-0 items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span className="truncate">{shop.address}</span>
                      </p>
                    ) : (
                      <span />
                    )}
                    {shop.averageRating !== null ? (
                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-foreground">
                        <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                        {shop.averageRating.toFixed(1)}
                        <span className="font-normal text-muted">
                          ({shop.reviewCount})
                        </span>
                      </span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ShopsPage(props: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Kafélia Directory
        </p>
        <h1 className="font-display text-3xl font-bold text-foreground">
          Discover Coffee Shops
        </h1>
        <p className="text-sm text-muted">
          Browse real independent coffee bars and order fresh drinks for counter pickup.
        </p>
      </div>

      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-muted" />}
      >
        <ShopDirectoryContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
