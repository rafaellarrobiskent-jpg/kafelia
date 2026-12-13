"use client";

import { useActionState, useEffect, useState } from "react";
import { updateProfileAction, type ProfileActionState } from "@/lib/actions/profile";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const INITIAL_STATE: ProfileActionState = {};

export function ProfileForm({
  fullName,
  email,
  location,
  phone,
}: {
  fullName: string;
  email: string;
  location: string;
  phone: string;
}) {
  const [state, action, pending] = useActionState(
    updateProfileAction,
    INITIAL_STATE
  );
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setAvatarPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  }

  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-xs font-semibold text-foreground">
          Email address
        </label>
        <Input id="email" type="email" value={email} disabled />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="fullName" className="text-xs font-semibold text-foreground">
          Display name
        </label>
        <Input
          id="fullName"
          name="fullName"
          type="text"
          required
          defaultValue={fullName}
          placeholder="Your name"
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
          defaultValue={location}
          placeholder="e.g., Cebu City, Lahug"
        />
        <p className="text-[11px] text-muted">
          Shown to coffee shops when you place an order so they know where you are located.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="phone" className="text-xs font-semibold text-foreground">
          Phone Number
        </label>
        <Input
          id="phone"
          name="phone"
          type="tel"
          maxLength={30}
          defaultValue={phone}
          placeholder="e.g., 0917 123 4567"
        />
        <p className="text-[11px] text-muted">
          Shown to the coffee shop and driver so they can call or text you about your order.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="avatar" className="text-xs font-semibold text-foreground">
          Profile avatar image (optional, max 5 MB)
        </label>
        {avatarPreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarPreview}
            alt="Selected avatar preview"
            className="h-16 w-16 rounded-full border border-border-warm object-cover"
          />
        ) : null}
        <input
          id="avatar"
          name="avatar"
          type="file"
          onChange={handleAvatarChange}
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="block w-full text-xs text-muted file:mr-3 file:rounded-xl file:border-0 file:bg-accent-soft file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-accent hover:file:bg-accent-soft/80"
        />
      </div>

      {state.error ? (
        <p className="rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2 text-xs text-danger">
          {state.error}
        </p>
      ) : null}

      {state.success ? (
        <p className="rounded-xl border border-matcha/30 bg-matcha-soft px-3.5 py-2 text-xs text-matcha">
          {state.success}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save Profile"}
      </Button>
    </form>
  );
}
