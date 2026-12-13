"use client";

import { useActionState, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, MapPin } from "lucide-react";
import {
  saveUserLocationAction,
  type ProfileActionState,
} from "@/lib/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const SKIP_KEY = "kafelia_skip_location_prompt";
const initialState: ProfileActionState = {};

export function LocationOnboardingModal({
  userName,
}: {
  userName: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem(SKIP_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [state, action, pending] = useActionState(
    saveUserLocationAction,
    initialState
  );

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  // Don't interrupt auth pages, legal pages, or /profile (which already has the location field)
  const hiddenPaths = ["/profile", "/login", "/register", "/privacy", "/terms"];
  if (
    dismissed ||
    state.success ||
    hiddenPaths.some((p) => pathname.startsWith(p))
  ) {
    return null;
  }

  function handleSkip() {
    try {
      window.sessionStorage.setItem(SKIP_KEY, "1");
    } catch {
      // Ignore storage errors
    }
    setDismissed(true);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Set your location"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-border-warm bg-surface p-6 shadow-2xl space-y-5">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <MapPin className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-foreground">
            Welcome, {userName.split(" ")[0]}!
          </h2>
          <p className="text-xs leading-relaxed text-muted sm:text-sm">
            Where are you located? Adding your barangay, street, or city helps
            local coffee shops know where your order is coming from.
          </p>
        </div>

        <form action={action} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="onboarding-location"
              className="text-xs font-semibold text-foreground"
            >
              Your Location *
            </label>
            <Input
              id="onboarding-location"
              name="location"
              required
              autoFocus
              maxLength={150}
              placeholder="e.g. Magsaysay 17-2, Purok Dagatnon"
            />
          </div>

          {state.error ? (
            <p className="rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs text-danger">
              {state.error}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            <Button type="submit" disabled={pending} className="w-full">
              <Check className="h-4 w-4" />
              {pending ? "Saving location..." : "Save Location & Continue"}
            </Button>
            <button
              type="button"
              onClick={handleSkip}
              disabled={pending}
              className="py-1.5 text-xs font-medium text-muted hover:text-foreground transition-colors"
            >
              Skip for now (you can set this later in Profile)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
