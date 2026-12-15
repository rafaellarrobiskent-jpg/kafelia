"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type AdminActionState = {
  error?: string;
  success?: string;
};

export async function adminSetUserStatusAction(
  userId: string,
  status: "active" | "suspended",
  reason = ""
) {
  await requirePlatformAdmin("/admin/users");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_user_status", {
    p_user_id: userId,
    p_status: status,
    p_reason: reason,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/users");
  revalidatePath("/admin/overview");
  revalidatePath("/admin/logs");
  return { ok: true };
}

export async function adminSetBusinessStatusAction(
  businessId: string,
  status: "active" | "suspended",
  reason = ""
) {
  await requirePlatformAdmin("/admin/businesses");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_business_status", {
    p_business_id: businessId,
    p_status: status,
    p_reason: reason,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/businesses");
  revalidatePath("/admin/overview");
  revalidatePath("/admin/logs");
  revalidatePath("/shops");
  return { ok: true };
}

const platformEventSchema = z.object({
  eventId: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(3, "Event name must be at least 3 characters.").max(120),
  description: z.string().trim().max(600).optional().default(""),
  startsAt: z.string().min(1, "Start date is required."),
  endsAt: z.string().min(1, "End date is required."),
  minOrders: z.coerce.number().int().min(1).max(100).default(1),
  rewardBorderId: z.string().uuid().optional().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export async function adminUpsertPlatformEventAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  await requirePlatformAdmin("/admin/events");
  const parsed = platformEventSchema.safeParse({
    eventId: String(formData.get("eventId") ?? ""),
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    minOrders: formData.get("minOrders") ?? 1,
    rewardBorderId: String(formData.get("rewardBorderId") ?? ""),
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid event data." };
  }

  const toIsoPht = (raw: string) =>
    /[zZ]|[+-]\d{2}:\d{2}$/.test(raw)
      ? new Date(raw).toISOString()
      : new Date(`${raw}+08:00`).toISOString();

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_upsert_platform_event", {
    p_event_id: parsed.data.eventId || null,
    p_name: parsed.data.name,
    p_description: parsed.data.description,
    p_starts_at: toIsoPht(parsed.data.startsAt),
    p_ends_at: toIsoPht(parsed.data.endsAt),
    p_min_orders: parsed.data.minOrders,
    p_reward_border_id: parsed.data.rewardBorderId || null,
    p_is_active: parsed.data.isActive,
  });

  if (error) return { error: error.message };
  revalidatePath("/admin/events");
  revalidatePath("/admin/logs");
  revalidatePath("/events");
  return { success: parsed.data.eventId ? "Platform event updated." : "Platform event created." };
}

const borderSchema = z.object({
  borderId: z.string().uuid().optional().or(z.literal("")),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug must contain only lowercase letters, numbers, and hyphens.")
    .min(3)
    .max(60),
  name: z.string().trim().min(3, "Border name must be at least 3 characters.").max(100),
  description: z.string().trim().max(300).optional().default(""),
  ringColor: z.string().trim().default("#B45E2A"),
  accentColor: z.string().trim().default("#E8B878"),
  isActive: z.boolean().default(true),
});

export async function adminUpsertProfileBorderAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  await requirePlatformAdmin("/admin/rewards");
  const parsed = borderSchema.safeParse({
    borderId: String(formData.get("borderId") ?? ""),
    slug: formData.get("slug"),
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    ringColor: formData.get("ringColor") || "#B45E2A",
    accentColor: formData.get("accentColor") || "#E8B878",
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid border details." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_upsert_profile_border", {
    p_border_id: parsed.data.borderId || null,
    p_slug: parsed.data.slug,
    p_name: parsed.data.name,
    p_description: parsed.data.description,
    p_css_config: {
      variant: "event",
      ringColor: parsed.data.ringColor,
      accentColor: parsed.data.accentColor,
    },
    p_is_active: parsed.data.isActive,
  });

  if (error) return { error: error.message };
  revalidatePath("/admin/rewards");
  revalidatePath("/admin/logs");
  revalidatePath("/profile");
  return { success: parsed.data.borderId ? "Profile border updated." : "Profile border created." };
}

export async function adminResolveReportAction(
  reportId: string,
  status: "reviewed" | "resolved" | "dismissed",
  note = ""
) {
  await requirePlatformAdmin("/admin/reports");
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_resolve_report", {
    p_report_id: reportId,
    p_status: status,
    p_note: note,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/reports");
  revalidatePath("/admin/logs");
  return { ok: true };
}
