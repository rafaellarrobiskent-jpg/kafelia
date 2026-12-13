"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, Store, Sparkles, UserCheck, ShoppingBag, Receipt, ShieldCheck, FileText } from "lucide-react";

export function MobileNavMenu() {
  const [open, setOpen] = useState(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-warm bg-surface text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {open ? (
        <div className="fixed inset-x-0 top-16 z-50 border-b border-border-warm bg-surface px-4 py-4 shadow-xl">
          <nav className="mx-auto flex max-w-7xl flex-col gap-1 text-sm font-medium">
            <Link
              href="/shops"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-foreground hover:bg-surface-muted"
            >
              <Store className="h-4 w-4 text-accent" />
              Coffee Shops
            </Link>
            <Link
              href="/events"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-foreground hover:bg-surface-muted"
            >
              <Sparkles className="h-4 w-4 text-accent" />
              Events &amp; Rewards
            </Link>
            <Link
              href="/cart"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-foreground hover:bg-surface-muted"
            >
              <ShoppingBag className="h-4 w-4 text-accent" />
              Pickup Cart
            </Link>
            <Link
              href="/orders"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-foreground hover:bg-surface-muted"
            >
              <Receipt className="h-4 w-4 text-accent" />
              My Orders
            </Link>
            <Link
              href="/business"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-foreground hover:bg-surface-muted"
            >
              <UserCheck className="h-4 w-4 text-matcha" />
              Business Hub
            </Link>
            <div className="my-1.5 border-t border-border-warm" />
            <Link
              href="/privacy"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-muted hover:bg-surface-muted hover:text-foreground"
            >
              <ShieldCheck className="h-4 w-4 text-accent" />
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-muted hover:bg-surface-muted hover:text-foreground"
            >
              <FileText className="h-4 w-4 text-accent" />
              Terms of Service
            </Link>
          </nav>
        </div>
      ) : null}
    </div>
  );
}
