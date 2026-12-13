import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { BusinessStatus } from "@/lib/types/domain";

export type MarketplaceShop = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  logo_url: string | null;
  cover_image_url: string | null;
  address: string;
  status: BusinessStatus;
  averageRating: number | null;
  reviewCount: number;
};

export type MarketplaceProduct = {
  id: string;
  name: string;
  price_cents: number;
  image_url: string | null;
  is_featured: boolean;
  is_available: boolean;
  allow_customization: boolean;
  category: { id: string; name: string; slug: string } | null;
  business: {
    id: string;
    name: string;
    slug: string;
    status: BusinessStatus;
  } | null;
};

export async function getMarketplaceData(filters?: {
  q?: string;
  category?: string;
}) {
  if (!isSupabaseConfigured()) {
    return {
      shops: [] as MarketplaceShop[],
      featuredProducts: [] as MarketplaceProduct[],
      categories: [] as { id: string; name: string; slug: string }[],
    };
  }

  const supabase = await createClient();
  const q = filters?.q?.trim() ?? "";
  const categorySlug = filters?.category?.trim() ?? "";

  let shopsQuery = supabase
    .from("businesses")
    .select("id, slug, name, tagline, description, logo_url, cover_image_url, address, status")
    .in("status", ["active", "paused"])
    .order("created_at", { ascending: false })
    .limit(24);

  if (q) {
    shopsQuery = shopsQuery.or(`name.ilike.%${q}%,tagline.ilike.%${q}%,address.ilike.%${q}%`);
  }

  const [{ data: shops }, { data: categories }, { data: rawFeatured }, { data: reviewRows }] =
    await Promise.all([
      shopsQuery,
      supabase
        .from("product_categories")
        .select("id, name, slug")
        .is("business_id", null)
        .order("sort_order", { ascending: true }),
      supabase
        .from("products")
        .select(
          "id, name, price_cents, image_url, is_featured, is_available, allow_customization, category:product_categories(id, name, slug), business:businesses!inner(id, name, slug, status)"
        )
        .eq("is_archived", false)
        .eq("is_available", true)
        .eq("is_featured", true)
        .in("business.status", ["active", "paused"])
        .order("created_at", { ascending: false })
        .limit(12),
      supabase
        .from("business_reviews")
        .select("business_id, rating"),
    ]);

  const ratingAgg = new Map<string, { sum: number; count: number }>();
  for (const r of reviewRows ?? []) {
    const prev = ratingAgg.get(r.business_id) ?? { sum: 0, count: 0 };
    ratingAgg.set(r.business_id, { sum: prev.sum + r.rating, count: prev.count + 1 });
  }

  const normalizedProducts: MarketplaceProduct[] = (rawFeatured ?? [])
    .map((p) => {
      const cat = Array.isArray(p.category) ? p.category[0] : p.category;
      const biz = Array.isArray(p.business) ? p.business[0] : p.business;
      return {
        id: p.id,
        name: p.name,
        price_cents: p.price_cents,
        image_url: p.image_url,
        is_featured: p.is_featured,
        is_available: p.is_available,
        allow_customization: p.allow_customization,
        category: cat ?? null,
        business: biz ?? null,
      };
    })
    .filter((p) => {
      if (categorySlug && p.category?.slug !== categorySlug) return false;
      if (q) {
        const lower = q.toLowerCase();
        return (
          p.name.toLowerCase().includes(lower) ||
          (p.business?.name.toLowerCase().includes(lower) ?? false)
        );
      }
      return true;
    });

  let filteredShops: MarketplaceShop[] = (shops ?? []).map((shop) => {
    const agg = ratingAgg.get(shop.id);
    return {
      ...(shop as Omit<MarketplaceShop, "averageRating" | "reviewCount">),
      averageRating: agg ? agg.sum / agg.count : null,
      reviewCount: agg ? agg.count : 0,
    };
  });
  if (categorySlug && filteredShops.length > 0 && !q) {
    // Keep shops that offer products in the selected category when filtering by category
    const { data: matchingProductBusinesses } = await supabase
      .from("products")
      .select("business_id, category:product_categories!inner(slug)")
      .eq("is_archived", false)
      .eq("category.slug", categorySlug);

    const matchingIds = new Set(
      (matchingProductBusinesses ?? []).map((row) => row.business_id)
    );
    filteredShops = filteredShops.filter((shop) => matchingIds.has(shop.id));
  }

  return {
    shops: filteredShops,
    featuredProducts: normalizedProducts,
    categories: (categories ?? []) as { id: string; name: string; slug: string }[],
  };
}
