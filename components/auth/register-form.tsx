"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Coffee, Store } from "lucide-react";
import { registerAction, type AuthFormState } from "@/lib/actions/auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GoogleSignInButton } from "@/components/auth/google-signin-button";

export type SignupRoleOption = "customer" | "owner";

const INITIAL_STATE: AuthFormState = {};

export function RegisterForm({
  nextPath,
  initialRole = "customer",
  lockedRole,
}: {
  nextPath?: string;
  initialRole?: SignupRoleOption;
  lockedRole?: SignupRoleOption;
}) {
  const [selectedRole, setSelectedRole] = useState<SignupRoleOption>(
    lockedRole ?? initialRole
  );
  const role = lockedRole ?? selectedRole;
  const [state, action, pending] = useActionState(registerAction, INITIAL_STATE);

  const effectiveNext =
    nextPath && nextPath !== "/"
      ? nextPath
      : role === "owner"
        ? "/business"
        : "/shops";

  return (
    <div className="space-y-6">
      {!lockedRole ? (
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border-warm bg-surface-muted/60 p-1.5">
          <button
            type="button"
            onClick={() => setSelectedRole("customer")}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer sm:text-sm ${
              role === "customer"
                ? "bg-surface text-foreground shadow-sm ring-1 ring-border-warm"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Coffee className="h-4 w-4 text-accent" />
            Customer
          </button>
          <button
            type="button"
            onClick={() => setSelectedRole("owner")}
            className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer sm:text-sm ${
              role === "owner"
                ? "bg-surface text-foreground shadow-sm ring-1 ring-border-warm"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Store className="h-4 w-4 text-matcha" />
            Business Owner
          </button>
        </div>
      ) : null}

      <div className="rounded-xl border border-border-warm/80 bg-background px-3.5 py-2.5 text-xs leading-relaxed text-muted">
        {role === "owner" ? (
          <span>
            <strong className="text-foreground">Business Owner sign up:</strong> After
            signing in, you will go straight to{" "}
            <strong className="text-foreground">Business Hub</strong> to create your
            coffee shop storefront, menu, and staff.
          </span>
        ) : (
          <span>
            <strong className="text-foreground">Customer sign up:</strong> Browse
            coffee shops, customize pickup drinks, earn event rewards, and receive the
            Kafélia Starter Border.
          </span>
        )}
      </div>

      <GoogleSignInButton nextPath={effectiveNext} />

      <div className="relative flex items-center py-1">
        <div className="grow border-t border-border-warm" />
        <span className="mx-3 shrink text-xs uppercase tracking-wider text-muted">
          Or register with email
        </span>
        <div className="grow border-t border-border-warm" />
      </div>

      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={effectiveNext} />

        <div className="space-y-1.5">
          <label htmlFor="fullName" className="text-xs font-semibold text-foreground">
            Full name
          </label>
          <Input
            id="fullName"
            name="fullName"
            type="text"
            required
            autoComplete="name"
            placeholder="Alex Santos"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs font-semibold text-foreground">
            Email address
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="location" className="text-xs font-semibold text-foreground">
            Location (City / Barangay / Area)
          </label>
          <Input
            id="location"
            name="location"
            type="text"
            maxLength={150}
            required={role === "customer"}
            placeholder="e.g., Cebu City, Lahug"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="text-xs font-semibold text-foreground">
            Password
          </label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirmPassword"
            className="text-xs font-semibold text-foreground"
          >
            Confirm password
          </label>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Repeat your password"
          />
        </div>

        {state.error ? (
          <div className="rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs text-danger">
            {state.error}
          </div>
        ) : null}

        {state.success ? (
          <div className="rounded-xl border border-matcha/30 bg-matcha-soft px-3.5 py-3 text-xs leading-relaxed text-matcha">
            {state.success}
          </div>
        ) : null}

        <Button type="submit" disabled={pending} className="w-full" size="lg">
          {pending
            ? "Creating account..."
            : role === "owner"
              ? "Sign up as Business Owner"
              : "Sign up as Customer"}
        </Button>

        <p className="text-center text-[11px] leading-relaxed text-muted">
          By creating an account, you agree to Kafélia&apos;s{" "}
          <Link href="/terms" className="font-medium text-accent hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="font-medium text-accent hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </div>
  );
}
