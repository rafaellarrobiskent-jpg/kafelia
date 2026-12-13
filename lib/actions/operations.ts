"use server";

import { revalidatePath } from "next/cache";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { requireBusinessAccess } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { validateUploadFile } from "@/lib/validators/common";

export type OpsFormState = {
  error?: string;
  success?: string;
};

export async function transitionOrderStatusAction(
  businessId: string,
  orderId: string,
  nextStatus: "accepted" | "preparing" | "ready_for_pickup" | "cancelled",
  note = ""
) {
  const startedAt = performance.now();
  await requireBusinessAccess(businessId, "can_manage_orders");
  const supabase = await createClient();

  const { error } = await supabase.rpc("transition_order_status", {
    p_order_id: orderId,
    p_next_status: nextStatus,
    p_note: note,
  });

  if (error) {
    metric("orders.status_transition", 1, { outcome: "error", nextStatus });
    return { error: error.message };
  }

  metric("orders.status_transition", 1, { outcome: "success", nextStatus });
  metric("orders.transition_duration_ms", performance.now() - startedAt);
  revalidatePath(`/business/${businessId}/orders`);
  revalidatePath(`/business/${businessId}/overview`);
  revalidatePath(`/business/${businessId}/inventory`);
  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  return { ok: true };
}

export async function confirmCashPaymentAction(
  businessId: string,
  orderId: string,
  note = ""
) {
  const startedAt = performance.now();
  await requireBusinessAccess(businessId, "can_confirm_payments");
  const supabase = await createClient();

  const { error } = await supabase.rpc("confirm_cash_payment_and_complete", {
    p_order_id: orderId,
    p_note: note,
  });

  if (error) {
    metric("payments.cash_confirmed", 1, { outcome: "error" });
    return { error: error.message };
  }

  metric("payments.cash_confirmed", 1, { outcome: "success" });
  metric("payments.confirm_duration_ms", performance.now() - startedAt);
  revalidatePath(`/business/${businessId}/orders`);
  revalidatePath(`/business/${businessId}/overview`);
  revalidatePath(`/business/${businessId}/inventory`);
  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/orders");
  revalidatePath("/events");
  revalidatePath("/profile");
  return { ok: true };
}

export async function deleteBusinessOrderAction(
  businessId: string,
  orderId: string
) {
  const access = await requireBusinessAccess(businessId);
  if (!access.isOwner) {
    return { error: "Only the business owner can delete order history." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_business_order", {
    p_business_id: businessId,
    p_order_id: orderId,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/business/${businessId}/orders`);
  revalidatePath(`/business/${businessId}/overview`);
  revalidatePath("/orders");
  return { ok: true };
}

export async function clearBusinessOrderHistoryAction(businessId: string) {
  const access = await requireBusinessAccess(businessId);
  if (!access.isOwner) {
    return { error: "Only the business owner can clear order history." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("clear_business_order_history", {
    p_business_id: businessId,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/business/${businessId}/orders`);
  revalidatePath(`/business/${businessId}/overview`);
  revalidatePath("/orders");
  return { ok: true, deletedCount: Number(data ?? 0) };
}

const ingredientSchema = z.object({
  name: z.string().trim().min(1, "Ingredient name is required.").max(100),
  unit: z.string().trim().min(1, "Unit is required.").max(24),
  currentQuantity: z.coerce.number().min(0),
  lowStockThreshold: z.coerce.number().min(0),
});

export async function createIngredientAction(
  businessId: string,
  _prevState: OpsFormState,
  formData: FormData
): Promise<OpsFormState> {
  await requireBusinessAccess(businessId, "can_manage_inventory");

  const parsed = ingredientSchema.safeParse({
    name: formData.get("name"),
    unit: formData.get("unit"),
    currentQuantity: formData.get("currentQuantity"),
    lowStockThreshold: formData.get("lowStockThreshold"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid ingredient." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("ingredients").insert({
    business_id: businessId,
    name: parsed.data.name,
    unit: parsed.data.unit,
    current_quantity: parsed.data.currentQuantity,
    low_stock_threshold: parsed.data.lowStockThreshold,
  });

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/inventory`);
  return { success: `Added ingredient "${parsed.data.name}".` };
}

export async function adjustIngredientStockAction(
  businessId: string,
  ingredientId: string,
  delta: number,
  reason: "restock" | "manual_adjustment",
  note = ""
) {
  await requireBusinessAccess(businessId, "can_manage_inventory");
  const supabase = await createClient();

  const { error } = await supabase.rpc("adjust_ingredient_stock", {
    p_ingredient_id: ingredientId,
    p_delta: delta,
    p_reason: reason,
    p_note: note,
  });

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/inventory`);
  revalidatePath(`/business/${businessId}/overview`);
  return { ok: true };
}

export async function addRecipeItemAction(
  businessId: string,
  _prevState: OpsFormState,
  formData: FormData
): Promise<OpsFormState> {
  await requireBusinessAccess(businessId, "can_manage_inventory");

  const productId = String(formData.get("productId") ?? "");
  const sizeIdRaw = String(formData.get("sizeId") ?? "").trim();
  const ingredientId = String(formData.get("ingredientId") ?? "");
  const quantityRequired = Number(formData.get("quantityRequired") ?? 0);

  if (
    !z.string().uuid().safeParse(productId).success ||
    !z.string().uuid().safeParse(ingredientId).success
  ) {
    return { error: "Select a valid product and ingredient." };
  }
  if (!Number.isFinite(quantityRequired) || quantityRequired <= 0) {
    return { error: "Recipe quantity must be greater than 0." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("product_recipes").insert({
    business_id: businessId,
    product_id: productId,
    size_id: sizeIdRaw ? sizeIdRaw : null,
    ingredient_id: ingredientId,
    quantity_required: quantityRequired,
  });

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/inventory`);
  return { success: "Recipe ingredient saved." };
}

export async function deleteRecipeItemAction(businessId: string, recipeId: string) {
  await requireBusinessAccess(businessId, "can_manage_inventory");
  const supabase = await createClient();
  const { error } = await supabase
    .from("product_recipes")
    .delete()
    .eq("id", recipeId)
    .eq("business_id", businessId);

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/inventory`);
  return { ok: true };
}

export async function createPromotionAction(
  businessId: string,
  _prevState: OpsFormState,
  formData: FormData
): Promise<OpsFormState> {
  await requireBusinessAccess(businessId, "can_manage_promotions");

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase() || null;
  const discountType =
    formData.get("discountType") === "fixed" ? "fixed" : "percentage";
  const rawValue = Number(formData.get("discountValue") ?? 0);
  const minOrderPesos = Number(formData.get("minOrderPesos") ?? 0);

  if (title.length < 2) return { error: "Promotion title is required." };
  if (!Number.isFinite(rawValue) || rawValue <= 0) {
    return { error: "Discount value must be greater than 0." };
  }

  const discountValue =
    discountType === "fixed"
      ? Math.round(rawValue * 100)
      : Math.min(100, Math.round(rawValue));

  const supabase = await createClient();
  const { error } = await supabase.from("promotions").insert({
    business_id: businessId,
    title,
    description,
    code,
    discount_type: discountType,
    discount_value: discountValue,
    min_order_cents: Math.max(0, Math.round(minOrderPesos * 100)),
    is_active: true,
  });

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/promotions`);
  return { success: `Promotion "${title}" created.` };
}

export async function togglePromotionActiveAction(
  businessId: string,
  promotionId: string,
  isActive: boolean
) {
  await requireBusinessAccess(businessId, "can_manage_promotions");
  const supabase = await createClient();
  const { error } = await supabase
    .from("promotions")
    .update({ is_active: isActive })
    .eq("id", promotionId)
    .eq("business_id", businessId);

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/promotions`);
  return { ok: true };
}

export async function createBusinessEventAction(
  businessId: string,
  _prevState: OpsFormState,
  formData: FormData
): Promise<OpsFormState> {
  const access = await requireBusinessAccess(businessId, "can_manage_promotions");

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "");
  const endsAt = String(formData.get("endsAt") ?? "");
  const requirementType = String(formData.get("requirementType") ?? "completed_orders");
  const requirementValue = Math.max(1, Number(formData.get("requirementValue") ?? 1));
  const borderName = String(formData.get("borderName") ?? "").trim() || null;
  const borderDescription = String(formData.get("borderDescription") ?? "").trim();
  const borderVariant = String(formData.get("borderVariant") ?? "gold");

  if (name.length < 2) return { error: "Event name is required." };
  if (!startsAt || !endsAt || new Date(endsAt) < new Date(startsAt)) {
    return { error: "Provide valid start and end dates." };
  }

  const supabase = await createClient();
  let imageUrl = "";
  const imageFile = formData.get("image");
  if (imageFile instanceof File && imageFile.size > 0) {
    const check = validateUploadFile(imageFile, "image");
    if (!check.ok) return { error: check.error };
    const ext = imageFile.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${businessId}/event-${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from("event-images")
      .upload(path, imageFile, { contentType: imageFile.type, upsert: true });
    if (uploadErr) return { error: `Event image upload failed: ${uploadErr.message}` };
    imageUrl = supabase.storage.from("event-images").getPublicUrl(path).data.publicUrl;
  }

  const { error } = await supabase.rpc("create_business_event", {
    p_business_id: businessId,
    p_name: name,
    p_description: description,
    p_image_url: imageUrl,
    p_starts_at: new Date(startsAt).toISOString(),
    p_ends_at: new Date(endsAt).toISOString(),
    p_requirement_type: requirementType,
    p_requirement_value: requirementValue,
    p_border_name: borderName,
    p_border_description: borderDescription,
    p_border_variant: borderVariant,
  });

  if (error) return { error: error.message };

  revalidatePath(`/business/${businessId}/promotions`);
  revalidatePath(`/shops/${access.business.slug}`);
  revalidatePath("/events");
  return { success: `Event "${name}" created.` };
}

export async function toggleEventActiveAction(
  businessId: string,
  eventId: string,
  isActive: boolean
) {
  await requireBusinessAccess(businessId, "can_manage_promotions");
  const supabase = await createClient();
  const { error } = await supabase
    .from("events")
    .update({ is_active: isActive })
    .eq("id", eventId)
    .eq("business_id", businessId);

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/promotions`);
  revalidatePath("/events");
  return { ok: true };
}
