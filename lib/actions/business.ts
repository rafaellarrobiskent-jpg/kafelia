"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { getCanonicalSiteUrl } from "@/lib/env";
import { requireBusinessAccess } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  ROLE_DEFAULT_PERMISSIONS,
  type BusinessPermissions,
  type StaffRole,
} from "@/lib/types/domain";
import { slugify, validateUploadFile } from "@/lib/validators/common";

export type BusinessFormState = {
  error?: string;
  success?: string;
  inviteUrl?: string;
  transferUrl?: string;
};

const createBusinessSchema = z.object({
  name: z.string().trim().min(2, "Shop name must be at least 2 characters.").max(120),
  tagline: z.string().trim().max(140).optional().default(""),
  description: z.string().trim().max(1000).optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  contactEmail: z
    .string()
    .trim()
    .email("Enter a valid contact email.")
    .or(z.literal(""))
    .optional()
    .default(""),
});

export async function createBusinessAction(
  _prevState: BusinessFormState,
  formData: FormData
): Promise<BusinessFormState> {
  const parsed = createBusinessSchema.safeParse({
    name: formData.get("name"),
    tagline: formData.get("tagline") ?? "",
    description: formData.get("description") ?? "",
    address: formData.get("address") ?? "",
    phone: formData.get("phone") ?? "",
    contactEmail: formData.get("contactEmail") ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid shop details." };
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) return { error: "Authentication required." };

  const baseSlug = slugify(parsed.data.name) || "coffee-shop";
  const uniqueSlug = `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;

  const { data: created, error } = await supabase
    .from("businesses")
    .insert({
      owner_id: user.id,
      name: parsed.data.name,
      slug: uniqueSlug,
      tagline: parsed.data.tagline,
      description: parsed.data.description,
      address: parsed.data.address,
      phone: parsed.data.phone,
      contact_email: parsed.data.contactEmail || user.email || "",
      status: "active",
    })
    .select("id")
    .single();

  if (error || !created) {
    metric("business.created", 1, { outcome: "error" });
    return { error: error?.message ?? "Could not create business." };
  }

  metric("business.created", 1, { outcome: "success" });
  revalidatePath("/business");
  revalidatePath("/shops");
  revalidatePath("/");
  redirect(`/business/${created.id}/overview`);
}

export async function requestStaffMembershipAction(
  _prevState: BusinessFormState,
  formData: FormData
): Promise<BusinessFormState> {
  const shopSlug = String(formData.get("shopSlug") ?? "").trim().toLowerCase();
  if (!shopSlug) return { error: "Enter the shop's URL slug (e.g. roast-house-a1b2)." };

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) return { error: "Authentication required." };

  const { data: biz } = await supabase
    .from("businesses")
    .select("id, owner_id, name, status")
    .eq("slug", shopSlug)
    .maybeSingle();

  if (!biz) return { error: "No coffee shop found with that slug." };
  if (biz.status === "closed") {
    return { error: "This coffee shop is permanently closed." };
  }
  if (biz.owner_id === user.id) {
    return { error: "You are already the owner of this coffee shop." };
  }

  const { error } = await supabase.from("business_memberships").insert({
    business_id: biz.id,
    user_id: user.id,
    role: "staff",
    status: "pending",
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "You already have a membership or pending request for this shop." };
    }
    return { error: error.message };
  }

  revalidatePath("/business");
  return {
    success: `Staff membership request sent to ${biz.name}. Wait for the owner or manager to approve it.`,
  };
}

export async function updateBusinessSettingsAction(
  businessId: string,
  _prevState: BusinessFormState,
  formData: FormData
): Promise<BusinessFormState> {
  const access = await requireBusinessAccess(businessId, "can_manage_settings");
  if (access.business.status === "closed") {
    return { error: "Permanently closed businesses cannot be modified." };
  }

  const parsed = createBusinessSchema.safeParse({
    name: formData.get("name"),
    tagline: formData.get("tagline") ?? "",
    description: formData.get("description") ?? "",
    address: formData.get("address") ?? "",
    phone: formData.get("phone") ?? "",
    contactEmail: formData.get("contactEmail") ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid business details." };
  }

  const supabase = await createClient();
  let logoUrl: string | undefined;
  let coverUrl: string | undefined;

  const logoFile = formData.get("logo");
  const coverFile = formData.get("cover");
  const docFile = formData.get("verificationDoc");

  if (logoFile instanceof File && logoFile.size > 0) {
    const check = validateUploadFile(logoFile, "image");
    if (!check.ok) return { error: check.error };
  }
  if (coverFile instanceof File && coverFile.size > 0) {
    const check = validateUploadFile(coverFile, "image");
    if (!check.ok) return { error: check.error };
  }
  if (docFile instanceof File && docFile.size > 0) {
    if (!access.isOwner) {
      return { error: "Only the business owner can upload private verification documents." };
    }
    const check = validateUploadFile(docFile, "document");
    if (!check.ok) return { error: check.error };
  }

  const now = Date.now();
  const [logoResult, coverResult, docResult] = await Promise.all([
    logoFile instanceof File && logoFile.size > 0
      ? (async () => {
          const ext = logoFile.name.split(".").pop()?.toLowerCase() || "png";
          const path = `${businessId}/logo-${now}.${ext}`;
          const { error: uploadErr } = await supabase.storage
            .from("business-media")
            .upload(path, logoFile, { contentType: logoFile.type, upsert: true });
          if (uploadErr) return { error: `Logo upload failed: ${uploadErr.message}` };
          return {
            url: supabase.storage.from("business-media").getPublicUrl(path).data.publicUrl,
          };
        })()
      : Promise.resolve(null),
    coverFile instanceof File && coverFile.size > 0
      ? (async () => {
          const ext = coverFile.name.split(".").pop()?.toLowerCase() || "png";
          const path = `${businessId}/cover-${now}.${ext}`;
          const { error: uploadErr } = await supabase.storage
            .from("business-media")
            .upload(path, coverFile, { contentType: coverFile.type, upsert: true });
          if (uploadErr) return { error: `Cover upload failed: ${uploadErr.message}` };
          return {
            url: supabase.storage.from("business-media").getPublicUrl(path).data.publicUrl,
          };
        })()
      : Promise.resolve(null),
    docFile instanceof File && docFile.size > 0
      ? (async () => {
          const safeName = docFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const path = `${businessId}/${now}-${safeName}`;
          const { error: docErr } = await supabase.storage
            .from("verification-documents")
            .upload(path, docFile, { contentType: docFile.type, upsert: false });
          if (docErr) return { error: `Document upload failed: ${docErr.message}` };
          return { ok: true };
        })()
      : Promise.resolve(null),
  ]);

  if (logoResult && "error" in logoResult) return { error: logoResult.error };
  if (coverResult && "error" in coverResult) return { error: coverResult.error };
  if (docResult && "error" in docResult) return { error: docResult.error };

  if (logoResult && "url" in logoResult) logoUrl = logoResult.url;
  if (coverResult && "url" in coverResult) coverUrl = coverResult.url;

  const days = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
  ];
  const operatingHours: Record<string, { open: string; close: string; closed: boolean }> = {};
  for (const day of days) {
    operatingHours[day] = {
      open: String(formData.get(`hours_${day}_open`) ?? "08:00"),
      close: String(formData.get(`hours_${day}_close`) ?? "18:00"),
      closed: formData.get(`hours_${day}_closed`) === "on",
    };
  }

  const updateData: Record<string, unknown> = {
    name: parsed.data.name,
    tagline: parsed.data.tagline,
    description: parsed.data.description,
    address: parsed.data.address,
    phone: parsed.data.phone,
    contact_email: parsed.data.contactEmail,
    operating_hours: operatingHours,
  };
  if (logoUrl) updateData.logo_url = logoUrl;
  if (coverUrl) updateData.cover_image_url = coverUrl;

  const { error } = await supabase
    .from("businesses")
    .update(updateData)
    .eq("id", businessId);

  if (error) return { error: error.message };

  revalidatePath(`/business/${businessId}`);
  revalidatePath(`/shops/${access.business.slug}`);
  revalidatePath("/shops");
  revalidatePath("/");
  return { success: "Business profile and hours saved." };
}

export async function togglePauseBusinessAction(businessId: string) {
  const access = await requireBusinessAccess(businessId, "can_manage_settings");
  if (access.business.status === "closed") {
    return { error: "Permanently closed businesses cannot be reopened." };
  }

  const nextStatus = access.business.status === "paused" ? "active" : "paused";
  const supabase = await createClient();
  const { error } = await supabase
    .from("businesses")
    .update({ status: nextStatus })
    .eq("id", businessId);

  if (error) return { error: error.message };

  revalidatePath(`/business/${businessId}`);
  revalidatePath(`/shops/${access.business.slug}`);
  revalidatePath("/shops");
  revalidatePath("/");
  return { ok: true, status: nextStatus };
}

export async function closeBusinessPermanentlyAction(
  businessId: string,
  _prevState: BusinessFormState,
  formData: FormData
): Promise<BusinessFormState> {
  const access = await requireBusinessAccess(businessId);
  if (!access.isOwner) {
    return { error: "Only the business owner can permanently close this business." };
  }
  if (access.business.status === "closed") {
    return { error: "This business is already closed." };
  }

  const confirmName = String(formData.get("confirmName") ?? "").trim();
  if (confirmName !== access.business.name) {
    return {
      error: `Type "${access.business.name}" exactly to confirm permanent closure.`,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("businesses")
    .update({ status: "closed", closed_at: new Date().toISOString() })
    .eq("id", businessId);

  if (error) return { error: error.message };

  metric("business.closed", 1, { outcome: "success" });
  revalidatePath(`/business/${businessId}`);
  revalidatePath(`/shops/${access.business.slug}`);
  revalidatePath("/shops");
  revalidatePath("/");
  return {
    success:
      "Business permanently closed. All historical orders, reports, and records remain safely preserved.",
  };
}

export async function initiateOwnershipTransferAction(
  businessId: string,
  _prevState: BusinessFormState,
  formData: FormData
): Promise<BusinessFormState> {
  const access = await requireBusinessAccess(businessId);
  if (!access.isOwner) {
    return { error: "Only the current business owner can transfer ownership." };
  }
  if (access.business.status === "closed") {
    return { error: "Cannot transfer ownership of a permanently closed business." };
  }

  const toEmail = String(formData.get("toEmail") ?? "").trim().toLowerCase();
  if (!z.string().email().safeParse(toEmail).success) {
    return { error: "Enter a valid recipient email address." };
  }

  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { error: "Authentication required." };

  const { error } = await supabase.from("business_ownership_transfers").insert({
    business_id: businessId,
    from_owner_id: userData.user.id,
    to_email: toEmail,
    token_hash: tokenHash,
    status: "pending",
    expires_at: expiresAt,
  });

  if (error) return { error: error.message };

  const origin = getCanonicalSiteUrl();
  revalidatePath(`/business/${businessId}/settings`);
  return {
    success: "Ownership transfer created. Share this link with the recipient to accept:",
    transferUrl: `${origin}/transfer/${rawToken}`,
  };
}

export async function cancelOwnershipTransferAction(
  businessId: string,
  transferId: string
) {
  const access = await requireBusinessAccess(businessId);
  if (!access.isOwner) return { error: "Owner permission required." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("business_ownership_transfers")
    .update({ status: "cancelled" })
    .eq("id", transferId)
    .eq("business_id", businessId);

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/settings`);
  return { ok: true };
}

export async function createStaffInvitationAction(
  businessId: string,
  _prevState: BusinessFormState,
  formData: FormData
): Promise<BusinessFormState> {
  await requireBusinessAccess(businessId, "can_manage_staff");

  const role = String(formData.get("role") ?? "staff") as StaffRole;
  if (!["manager", "barista", "staff"].includes(role)) {
    return { error: "Invalid staff role." };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase() || null;
  if (email && !z.string().email().safeParse(email).success) {
    return { error: "Invalid optional email restriction." };
  }

  const expiresHours = Math.min(
    168,
    Math.max(1, Number(formData.get("expiresHours") ?? 72))
  );

  const permissions: BusinessPermissions = {
    ...ROLE_DEFAULT_PERMISSIONS[role],
    can_manage_orders: formData.get("can_manage_orders") === "on",
    can_confirm_payments: formData.get("can_confirm_payments") === "on",
    can_manage_products: formData.get("can_manage_products") === "on",
    can_manage_inventory: formData.get("can_manage_inventory") === "on",
    can_manage_staff: formData.get("can_manage_staff") === "on",
    can_view_reports: formData.get("can_view_reports") === "on",
    can_manage_promotions: formData.get("can_manage_promotions") === "on",
    can_manage_settings: formData.get("can_manage_settings") === "on",
  };

  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(
    Date.now() + expiresHours * 60 * 60 * 1000
  ).toISOString();

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { error: "Authentication required." };

  const { error } = await supabase.from("staff_invitations").insert({
    business_id: businessId,
    email,
    role,
    permissions,
    token_hash: tokenHash,
    created_by: userData.user.id,
    expires_at: expiresAt,
  });

  if (error) return { error: error.message };

  metric("staff.invitation_created", 1, { outcome: "success" });
  revalidatePath(`/business/${businessId}/staff`);
  const origin = getCanonicalSiteUrl();
  return {
    success: "Single-use invitation link generated!",
    inviteUrl: `${origin}/invite/${rawToken}`,
  };
}

export async function revokeInvitationAction(businessId: string, inviteId: string) {
  await requireBusinessAccess(businessId, "can_manage_staff");
  const supabase = await createClient();
  const { error } = await supabase
    .from("staff_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId)
    .eq("business_id", businessId);

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/staff`);
  return { ok: true };
}

export async function updateMembershipAction(
  businessId: string,
  membershipId: string,
  updates: {
    status?: "active" | "rejected" | "removed";
    role?: StaffRole;
    permissions?: BusinessPermissions;
  }
) {
  await requireBusinessAccess(businessId, "can_manage_staff");
  const supabase = await createClient();

  const { error } = await supabase
    .from("business_memberships")
    .update(updates)
    .eq("id", membershipId)
    .eq("business_id", businessId);

  if (error) return { error: error.message };
  revalidatePath(`/business/${businessId}/staff`);
  return { ok: true };
}

export async function acceptStaffInvitationAction(token: string) {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { error: "Please sign in first." };

  const { data: businessId, error } = await supabase.rpc("accept_staff_invitation", {
    p_token: token,
  });

  if (error) return { error: error.message };
  revalidatePath("/business");
  return { ok: true, businessId };
}

export async function respondOwnershipTransferAction(
  token: string,
  accept: boolean
) {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { error: "Please sign in first." };

  const { data: businessId, error } = await supabase.rpc(
    "respond_ownership_transfer",
    {
      p_token: token,
      p_accept: accept,
    }
  );

  if (error) return { error: error.message };
  revalidatePath("/business");
  return { ok: true, businessId };
}
