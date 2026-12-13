"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ReviewFormState = {
  error?: string;
  success?: string;
};

const reviewSchema = z.object({
  rating: z.coerce
    .number()
    .int()
    .min(1, "Please choose a rating from 1 to 5 stars.")
    .max(5, "Please choose a rating from 1 to 5 stars."),
  comment: z
    .string()
    .trim()
    .max(500, "Review comment must be 500 characters or fewer.")
    .optional()
    .default(""),
});

export async function submitShopReviewAction(
  businessId: string,
  _prevState: ReviewFormState,
  formData: FormData
): Promise<ReviewFormState> {
  const parsed = reviewSchema.safeParse({
    rating: formData.get("rating"),
    comment: formData.get("comment") ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid review details." };
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) {
    return { error: "Please sign in to rate this coffee shop." };
  }

  const { data: business } = await supabase
    .from("businesses")
    .select("id, slug, owner_id, status")
    .eq("id", businessId)
    .maybeSingle();

  if (!business || business.status === "closed") {
    return { error: "This coffee shop is not available for ratings." };
  }

  if (business.owner_id === user.id) {
    return { error: "Business owners cannot rate their own coffee shop." };
  }

  const { error } = await supabase.from("business_reviews").upsert(
    {
      business_id: businessId,
      user_id: user.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "business_id,user_id" }
  );

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/shops/${business.slug}`);
  revalidatePath("/shops");
  revalidatePath("/");
  return { success: "Thank you! Your rating has been saved." };
}

export async function deleteShopReviewAction(businessId: string) {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) return { error: "Authentication required." };

  const { data: business } = await supabase
    .from("businesses")
    .select("slug")
    .eq("id", businessId)
    .maybeSingle();

  const { error } = await supabase
    .from("business_reviews")
    .delete()
    .eq("business_id", businessId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  if (business?.slug) {
    revalidatePath(`/shops/${business.slug}`);
  }
  revalidatePath("/shops");
  revalidatePath("/");
  return { ok: true };
}
