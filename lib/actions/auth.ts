"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { getCanonicalSiteUrl } from "@/lib/env";
import { resolvePostLoginRedirect } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { sanitizeRedirectPath } from "@/lib/validators/common";

export type AuthFormState = {
  error?: string;
  success?: string;
};

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  next: z.string().optional(),
});

const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Please enter your name (at least 2 characters).")
      .max(100),
    email: z.string().trim().email("Please enter a valid email address."),
    location: z
      .string()
      .trim()
      .max(150, "Location must be 150 characters or fewer.")
      .optional()
      .default(""),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128),
    confirmPassword: z.string(),
    next: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const emailSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

async function resolveOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const requestOrigin = host ? `${proto}://${host}` : undefined;
  return getCanonicalSiteUrl(requestOrigin);
}

export async function loginAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid login details." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    metric("auth.login", 1, { outcome: "error" });
    if (error.message.toLowerCase().includes("email not confirmed")) {
      return {
        error:
          "Your email is not confirmed yet. Check your inbox for the confirmation link or resend one below.",
      };
    }
    return { error: "Invalid email or password." };
  }

  await supabase.rpc("ensure_starter_border");
  metric("auth.login", 1, { outcome: "success" });

  const destination = await resolvePostLoginRedirect(parsed.data.next);
  redirect(destination);
}

export async function registerAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    location: formData.get("location") ?? "",
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid registration details." };
  }

  const supabase = await createClient();
  const origin = await resolveOrigin();
  const safeNext = sanitizeRedirectPath(parsed.data.next, "/");
  const emailRedirectTo = `${origin}/auth/confirm?next=${encodeURIComponent(safeNext)}`;

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo,
      data: {
        full_name: parsed.data.fullName,
        location: parsed.data.location,
      },
    },
  });

  if (error) {
    metric("auth.signup", 1, { outcome: "error" });
    return { error: error.message };
  }

  metric("auth.signup", 1, { outcome: "success" });

  if (data.session) {
    await supabase.rpc("ensure_starter_border");
    redirect(safeNext);
  }

  return {
    success:
      "Account created! Check your email for the confirmation link — you can open it on any device to complete verification.",
  };
}

export async function resendConfirmationAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = emailSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid email." };
  }

  const supabase = await createClient();
  const origin = await resolveOrigin();

  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  return {
    success:
      "If that email is registered and awaiting confirmation, a fresh confirmation link has been sent.",
  };
}

export async function forgotPasswordAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = emailSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid email." };
  }

  const supabase = await createClient();
  const origin = await resolveOrigin();

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/confirm?next=${encodeURIComponent("/reset-password")}`,
  });

  if (error) {
    metric("auth.password_reset_request", 1, { outcome: "error" });
    return { error: error.message };
  }

  metric("auth.password_reset_request", 1, { outcome: "success" });
  return {
    success:
      "If an account exists for that email, we sent a password reset link. Open it on any device to set a new password.",
  };
}

export async function resetPasswordAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid password." };
  }

  const supabase = await createClient();
  const { data: userData, error: userErr } = await supabase.auth.getUser();

  if (userErr || !userData.user) {
    return {
      error:
        "Your password reset session is missing or expired. Please request a fresh password reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    metric("auth.password_reset_complete", 1, { outcome: "error" });
    return { error: error.message };
  }

  metric("auth.password_reset_complete", 1, { outcome: "success" });
  redirect("/profile?password_updated=1");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function deleteMyAccountAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const confirmation = String(formData.get("confirmation") ?? "").trim();
  if (confirmation !== "DELETE") {
    return { error: 'Please type "DELETE" in all caps to confirm account deletion.' };
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { error: "You must be signed in to delete your account." };
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    metric("auth.account_delete", 1, { outcome: "error" });
    return { error: error.message };
  }

  await supabase.auth.signOut();
  metric("auth.account_delete", 1, { outcome: "success" });
  redirect("/register?deleted=1");
}
