"use server";

import { revalidatePath } from "next/cache";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { validateUploadFile } from "@/lib/validators/common";

export type ProfileActionState = {
  error?: string;
  success?: string;
};

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(100),
  location: z
    .string()
    .trim()
    .max(150, "Location must be 150 characters or fewer.")
    .optional()
    .default(""),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number must be 30 characters or fewer.")
    .optional()
    .default(""),
});

export async function updateProfileAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName"),
    location: formData.get("location") ?? "",
    phone: formData.get("phone") ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid profile data." };
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) return { error: "Authentication required." };

  let avatarUrl: string | undefined;
  const avatarFile = formData.get("avatar");
  if (avatarFile instanceof File && avatarFile.size > 0) {
    const check = validateUploadFile(avatarFile, "image");
    if (!check.ok) return { error: check.error };

    const ext = avatarFile.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from("avatars")
      .upload(path, avatarFile, {
        contentType: avatarFile.type,
        upsert: true,
      });

    if (uploadErr) {
      return { error: `Avatar upload failed: ${uploadErr.message}` };
    }

    const { data: publicUrlData } = supabase.storage
      .from("avatars")
      .getPublicUrl(path);
    avatarUrl = publicUrlData.publicUrl;
  }

  const updatePayload: {
    full_name: string;
    location: string;
    phone: string;
    avatar_url?: string;
  } = {
    full_name: parsed.data.fullName,
    location: parsed.data.location,
    phone: parsed.data.phone,
  };
  if (avatarUrl) updatePayload.avatar_url = avatarUrl;

  const { error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  metric("profile.updated", 1, { outcome: "success" });
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { success: "Profile updated." };
}

const quickLocationSchema = z.object({
  location: z
    .string()
    .trim()
    .min(2, "Please enter your barangay, street, or city.")
    .max(150, "Location must be 150 characters or fewer."),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid mobile or phone number.")
    .max(30, "Phone number must be 30 characters or fewer."),
});

export async function saveUserLocationAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const parsed = quickLocationSchema.safeParse({
    location: formData.get("location") ?? "",
    phone: formData.get("phone") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please enter your location and phone number.",
    };
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) return { error: "Authentication required." };

  const { error } = await supabase
    .from("profiles")
    .update({
      location: parsed.data.location,
      phone: parsed.data.phone,
    })
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  metric("profile.location_onboarding", 1, { outcome: "success" });
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { success: "Location saved!" };
}

export async function equipBorderAction(borderId: string | null) {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { error: "Authentication required." };
  }

  const { error } = await supabase.rpc("equip_profile_border", {
    p_border_id: borderId,
  });

  if (error) {
    metric("borders.equip", 1, { outcome: "error" });
    return { error: error.message };
  }

  metric("borders.equip", 1, { outcome: "success" });
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true };
}
