"use client";

import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export function BackNavBar() {
  const pathname = usePathname();
  const router = useRouter();

  // Hide on the homepage where there is nowhere to go back to
  if (pathname === "/") {
    return null;
  }

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  return (
    <div className="border-b border-border-warm/60 bg-background/80">
      <div className="mx-auto flex max-w-7xl items-center px-3 py-2 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3 py-1.5 text-xs font-semibold text-foreground shadow-2xs hover:bg-surface-muted transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-accent" />
          Back
        </button>
      </div>
    </div>
  );
}
