"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, CheckCircle2 } from "lucide-react";
import { joinEventAction } from "@/lib/actions/events";
import { Button } from "@/components/ui/button";

export function JoinEventButton({
  eventId,
  businessId,
  isAuthenticated,
  joined,
  rewardGranted,
  progress,
  target,
  loginRedirect = "/events",
}: {
  eventId: string;
  businessId: string | null;
  isAuthenticated: boolean;
  joined: boolean;
  rewardGranted: boolean;
  progress: number;
  target: number;
  loginRedirect?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (rewardGranted) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-matcha-soft px-3 py-2 text-xs font-semibold text-matcha shrink-0">
        <Award className="h-4 w-4" />
        Border Unlocked
      </span>
    );
  }

  if (joined) {
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2 text-xs font-medium text-foreground shrink-0">
        <CheckCircle2 className="h-4 w-4 text-accent" />
        <span>
          Joined ({progress}/{target})
        </span>
      </div>
    );
  }

  function handleJoin() {
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(loginRedirect)}`);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await joinEventAction(eventId, businessId);
      if (res.error) {
        setError(res.error);
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-1 shrink-0">
      <Button size="sm" onClick={handleJoin} disabled={pending}>
        {pending ? "Joining..." : "Join Event"}
      </Button>
      {error ? <p className="text-[11px] text-danger">{error}</p> : null}
    </div>
  );
}
