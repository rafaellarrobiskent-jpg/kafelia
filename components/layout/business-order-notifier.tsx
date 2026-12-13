"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  BellRing,
  CheckCircle2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatCurrencyCents } from "@/lib/validators/common";
import type { PendingOrderNotification } from "@/app/api/business/order-notifications/route";

function playOrderChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [880, 1174.66]; // A5 -> D6 warm cafe bell chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.38);
    });
  } catch {
    // Browser autoplay policy may block audio until user interacts; visual alert still shows
  }
}

export function BusinessOrderNotifier({
  initialPendingCount,
}: {
  initialPendingCount: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pendingOrders, setPendingOrders] = useState<PendingOrderNotification[]>([]);
  const [pendingCount, setPendingCount] = useState(initialPendingCount);
  const [toastOrder, setToastOrder] = useState<PendingOrderNotification | null>(null);

  const knownIdsRef = useRef<Set<string> | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const pathnameRef = useRef(pathname);
  const baseTitleRef = useRef<string | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/business/order-notifications", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        pendingCount: number;
        pendingOrders: PendingOrderNotification[];
      };

      const nextOrders = data.pendingOrders ?? [];
      setPendingOrders(nextOrders);
      setPendingCount(data.pendingCount ?? nextOrders.length);

      const nextIds = new Set(nextOrders.map((o) => o.id));
      if (knownIdsRef.current === null) {
        // First fetch: seed known IDs without triggering false toast on page load
        knownIdsRef.current = nextIds;
        return;
      }

      const newlyArrived = nextOrders.filter((o) => !knownIdsRef.current!.has(o.id));
      knownIdsRef.current = nextIds;

      if (newlyArrived.length > 0) {
        const newest = newlyArrived[0];
        setToastOrder(newest);
        if (soundEnabledRef.current) {
          playOrderChime();
        }
        // Automatically refresh if owner/staff is currently viewing their business workspace
        if (pathnameRef.current.startsWith("/business/")) {
          router.refresh();
        }
      }
    } catch {
      // Ignore transient network errors during background polling
    }
  }, [router]);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void fetchNotifications();
    }, 300);

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    }, 6000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchNotifications();
      }
    };
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchNotifications]);

  // Update browser tab title when there are pending orders
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (baseTitleRef.current === null) {
      baseTitleRef.current = document.title.replace(/^\(\d+ New Order[s]?\)\s*/i, "");
    }
    const cleanTitle = document.title.replace(/^\(\d+ New Order[s]?\)\s*/i, "");
    if (pendingCount > 0) {
      document.title = `(${pendingCount} New Order${pendingCount === 1 ? "" : "s"}) ${cleanTitle}`;
    } else {
      document.title = cleanTitle;
    }
  }, [pendingCount, pathname]);

  // Auto-hide floating toast after 12 seconds
  useEffect(() => {
    if (!toastOrder) return;
    const t = window.setTimeout(() => setToastOrder(null), 12000);
    return () => window.clearTimeout(t);
  }, [toastOrder]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          void fetchNotifications();
        }}
        className={`relative flex h-10 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-sm font-medium transition-colors sm:px-3 ${
          pendingCount > 0
            ? "border-accent/50 bg-accent-soft text-accent hover:bg-accent/15"
            : "border-border-warm bg-surface text-foreground hover:bg-surface-muted"
        }`}
        aria-label={
          pendingCount > 0
            ? `${pendingCount} new store orders`
            : "Store order notifications"
        }
        title="Store Order Notifications"
      >
        {pendingCount > 0 ? (
          <BellRing className="h-4 w-4 animate-bounce text-accent" />
        ) : (
          <Bell className="h-4 w-4 text-muted" />
        )}
        {pendingCount > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] font-bold text-white shadow-sm">
            {pendingCount}
          </span>
        ) : null}
      </button>

      {/* Dropdown panel */}
      {open ? (
        <div className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-border-warm bg-background px-4 py-3">
            <div>
              <p className="text-sm font-bold text-foreground">
                Store Order Alerts
              </p>
              <p className="text-[11px] text-muted">
                {pendingCount > 0
                  ? `${pendingCount} pending order${pendingCount === 1 ? "" : "s"} waiting`
                  : "All caught up"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center gap-1 rounded-lg border border-border-warm bg-surface px-2 py-1 text-[11px] font-medium text-muted hover:text-foreground"
              title={soundEnabled ? "Mute alert sound" : "Enable alert sound"}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-accent" />
                  Sound On
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-muted" />
                  Muted
                </>
              )}
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-border-warm">
            {pendingOrders.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                <CheckCircle2 className="h-6 w-6 text-matcha" />
                <p className="text-xs font-medium text-foreground">
                  No new pending orders right now
                </p>
                <p className="text-[11px] text-muted">
                  You&apos;ll get an instant alert here whenever a customer orders from your shop.
                </p>
              </div>
            ) : (
              pendingOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/business/${order.businessId}/orders`}
                  onClick={() => setOpen(false)}
                  className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-surface-muted transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block h-2 w-2 rounded-full bg-danger" />
                      <p className="truncate text-xs font-bold text-foreground">
                        {order.businessName}
                      </p>
                    </div>
                    <p className="truncate text-xs text-muted">
                      <strong className="text-foreground">{order.customerName}</strong>{" "}
                      • <span className="font-mono">{order.orderNumber}</span>
                    </p>
                    <p className="text-[11px] text-muted">
                      {new Date(order.createdAt).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-accent">
                    {formatCurrencyCents(order.totalCents)}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* Floating live toast notification when a new order arrives */}
      {toastOrder ? (
        <div
          role="status"
          aria-live="assertive"
          className="fixed right-4 top-20 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-accent bg-surface p-4 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent text-white">
                <BellRing className="h-4 w-4 animate-bounce" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-accent">
                  New Order Received!
                </p>
                <p className="text-xs font-semibold text-foreground">
                  {toastOrder.businessName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToastOrder(null)}
              className="rounded-lg p-1 text-muted hover:bg-surface-muted hover:text-foreground"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 rounded-xl bg-background px-3 py-2 text-xs">
            <p className="font-semibold text-foreground">
              {toastOrder.customerName} placed an order
            </p>
            <div className="mt-0.5 flex items-center justify-between text-muted">
              <span className="font-mono">{toastOrder.orderNumber}</span>
              <span className="font-mono font-bold text-accent">
                {formatCurrencyCents(toastOrder.totalCents)}
              </span>
            </div>
          </div>

          <div className="mt-3 flex justify-end">
            <Link
              href={`/business/${toastOrder.businessId}/orders`}
              onClick={() => setToastOrder(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-hover transition-colors"
            >
              View Order Queue
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
