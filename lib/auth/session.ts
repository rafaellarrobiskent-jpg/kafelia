import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  ROLE_DEFAULT_PERMISSIONS,
  type BusinessPermissions,
  type BusinessStatus,
  type StaffRole,
} from "@/lib/types/domain";
import { sanitizeRedirectPath } from "@/lib/validators/common";

export type AuthIdentity = {
  id: string;
  email: string;
};

export async function getAuthIdentity(): Promise<AuthIdentity | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (!sub) return null;
  const email = typeof data.claims.email === "string" ? data.claims.email : "";
  return { id: sub, email };
}

export async function getVerifiedUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

export async function requireAuthIdentity(nextPath = "/"): Promise<AuthIdentity> {
  const identity = await getAuthIdentity();
  if (!identity) {
    const safeNext = sanitizeRedirectPath(nextPath, "/");
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }
  return identity;
}

export async function requireVerifiedUser(nextPath = "/") {
  const user = await getVerifiedUser();
  if (!user) {
    const safeNext = sanitizeRedirectPath(nextPath, "/");
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }
  return user;
}

export type BusinessAccessContext = {
  business: {
    id: string;
    name: string;
    slug: string;
    status: BusinessStatus;
    owner_id: string;
    logo_url: string | null;
    cover_image_url: string | null;
    tagline: string;
    description: string;
    address: string;
    phone: string;
    contact_email: string;
    operating_hours: Record<string, { open: string; close: string; closed: boolean }>;
    closed_at: string | null;
  };
  isOwner: boolean;
  role: "owner" | StaffRole;
  permissions: BusinessPermissions;
};

const ALL_OWNER_PERMISSIONS: BusinessPermissions = {
  can_manage_orders: true,
  can_confirm_payments: true,
  can_manage_products: true,
  can_manage_inventory: true,
  can_manage_staff: true,
  can_view_reports: true,
  can_manage_promotions: true,
  can_manage_settings: true,
};

export async function getBusinessAccess(
  businessId: string
): Promise<BusinessAccessContext | null> {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) return null;

  const { data: business } = await supabase
    .from("businesses")
    .select(
      "id, name, slug, status, owner_id, logo_url, cover_image_url, tagline, description, address, phone, contact_email, operating_hours, closed_at"
    )
    .eq("id", businessId)
    .maybeSingle();

  if (!business) return null;

  if (business.owner_id === user.id) {
    return {
      business: business as BusinessAccessContext["business"],
      isOwner: true,
      role: "owner",
      permissions: ALL_OWNER_PERMISSIONS,
    };
  }

  const { data: membership } = await supabase
    .from("business_memberships")
    .select("role, permissions, status")
    .eq("business_id", businessId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) return null;

  const role = membership.role as StaffRole;
  const fallbackPerms = ROLE_DEFAULT_PERMISSIONS[role];
  const rawPerms = (membership.permissions ?? {}) as Partial<BusinessPermissions>;

  return {
    business: business as BusinessAccessContext["business"],
    isOwner: false,
    role,
    permissions: {
      can_manage_orders: rawPerms.can_manage_orders ?? fallbackPerms.can_manage_orders,
      can_confirm_payments:
        rawPerms.can_confirm_payments ?? fallbackPerms.can_confirm_payments,
      can_manage_products:
        rawPerms.can_manage_products ?? fallbackPerms.can_manage_products,
      can_manage_inventory:
        rawPerms.can_manage_inventory ?? fallbackPerms.can_manage_inventory,
      can_manage_staff: rawPerms.can_manage_staff ?? fallbackPerms.can_manage_staff,
      can_view_reports: rawPerms.can_view_reports ?? fallbackPerms.can_view_reports,
      can_manage_promotions:
        rawPerms.can_manage_promotions ?? fallbackPerms.can_manage_promotions,
      can_manage_settings:
        rawPerms.can_manage_settings ?? fallbackPerms.can_manage_settings,
    },
  };
}

export async function isCurrentUserPlatformAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return false;
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_platform_admin, account_status")
    .eq("id", userData.user.id)
    .maybeSingle();
  return Boolean(profile?.is_platform_admin && profile?.account_status === "active");
}

export async function requirePlatformAdmin(nextPath = "/admin/overview") {
  const user = await requireVerifiedUser(nextPath);
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, is_platform_admin, account_status")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.is_platform_admin || profile.account_status !== "active") {
    redirect("/admin/access-denied");
  }

  return { user, profile };
}

export async function resolvePostLoginRedirect(
  requestedNext?: string | null
): Promise<string> {
  const safeNext = sanitizeRedirectPath(requestedNext, "/");
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) return "/";

  const [{ data: profile }, { data: owned }, { data: staff }] = await Promise.all([
    supabase
      .from("profiles")
      .select("is_platform_admin, account_status")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("businesses")
      .select("id")
      .eq("owner_id", user.id)
      .limit(1),
    supabase
      .from("business_memberships")
      .select("id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .limit(1),
  ]);

  const isAdmin = Boolean(
    profile?.is_platform_admin && profile?.account_status === "active"
  );

  // If user requested a specific non-root path, honor it (blocking /admin for non-admins)
  if (safeNext !== "/") {
    if (safeNext.startsWith("/admin") && !isAdmin) {
      return "/admin/access-denied";
    }
    return safeNext;
  }

  // Automatic role-based redirection
  if (isAdmin) return "/admin/overview";
  if ((owned && owned.length > 0) || (staff && staff.length > 0)) return "/business";
  return "/";
}

export async function requireBusinessAccess(
  businessId: string,
  requiredPermission?: keyof BusinessPermissions
): Promise<BusinessAccessContext> {
  const access = await getBusinessAccess(businessId);
  if (!access) {
    redirect("/business");
  }
  if (requiredPermission && !access.isOwner && !access.permissions[requiredPermission]) {
    redirect(`/business/${businessId}/overview?denied=${requiredPermission}`);
  }
  return access;
}
