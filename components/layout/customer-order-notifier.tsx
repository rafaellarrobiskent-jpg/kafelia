"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Coffee,
  X,
  XCircle,
} from "lucide-react";
import type { CustomerOrderStatusUpdate } from "@/app/api/customer/order-notifications/route";

function playCustomerChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [659.25, 987.77]; // E5 -> B5 gentle status update chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.35);
    });
  } catch {
    // Browser autoplay policy may block audio until user interacts
  }
}

function getStatusMessage(order: CustomerOrderStatusUpdate): {
  title: string;
  body: string;
  tone: "accent" | "matcha" | "danger";
} {
  switch (order.status) {
    case "accepted":
      return {
        title: "Order Accepted!",
        body: `${order.businessName} accepted your order ${order.orderNumber}.`,
        tone: "accent",
      };
    case "preparing":
      return {
        title: "Preparing Your Order!",
        body: `${order.businessName} is now preparing your order ${order.orderNumber}.`,
        tone: "accent",
      };
    case "ready_for_pickup":
      return {
        title: "Order Ready!",
        body: `${order.businessName} marked ${order.orderNumber} Ready for Pickup / Delivery.`,
        tone: "matcha",
      };
    case "completed":
      return {
        title: "Payment Confirmed & Completed!",
        body: `Thank you! ${order.businessName} confirmed your payment for ${order.orderNumber}.`,
        tone: "matcha",
      };
    case "cancelled":
      return {
        title: "Order Cancelled",
        body: `${order.businessName} cancelled order ${order.orderNumber}.`,
        tone: "danger",
      };
    default:
      return {
        title: "Order Status Updated",
        body: `Your order ${order.orderNumber} at ${order.businessName} was updated.`,
        tone: "accent",
      };
  }
}

export function CustomerOrderNotifier() {
  const router = useRouter();
  const pathname = usePathname();
  const [toast, setToast] = useState<CustomerOrderStatusUpdate | null>(null);
  const statusMapRef = useRef<Map<string, string> | null>(null);
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const pollOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/customer/order-notifications", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        orders: CustomerOrderStatusUpdate[];
      };
      const orders = data.orders ?? [];

      const nextMap = new Map<string, string>();
      for (const order of orders) {
        nextMap.set(order.id, `${order.status}:${order.paymentStatus}`);
      }

      if (statusMapRef.current === null) {
        statusMapRef.current = nextMap;
        return;
      }

      let changedOrder: CustomerOrderStatusUpdate | null = null;
      for (const order of orders) {
        const prev = statusMapRef.current.get(order.id);
        const curr = `${order.status}:${order.paymentStatus}`;
        if (prev && prev !== curr) {
          changedOrder = order;
          break;
        }
      }

      statusMapRef.current = nextMap;

      if (changedOrder) {
        setToast(changedOrder);
        playCustomerChime();
        if (pathnameRef.current.startsWith("/orders")) {
          router.refresh();
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, [router]);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void pollOrders();
    }, 500);

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void pollOrders();
      }
    }, 6000);

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        void pollOrders();
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [pollOrders]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 12000);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (!toast) return null;

  const info = getStatusMessage(toast);
  const borderClass =
    info.tone === "matcha"
      ? "border-matcha"
      : info.tone === "danger"
        ? "border-danger"
        : "border-accent";
  const iconBgClass =
    info.tone === "matcha"
      ? "bg-matcha text-white"
      : info.tone === "danger"
        ? "bg-danger text-white"
        : "bg-accent text-white";
  const titleClass =
    info.tone === "matcha"
      ? "text-matcha"
      : info.tone === "danger"
        ? "text-danger"
        : "text-accent";

  return (
    <div
      role="status"
      aria-live="assertive"
      className={`fixed bottom-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border-2 ${borderClass} bg-surface p-4 shadow-2xl`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconBgClass}`}
          >
            {info.tone === "matcha" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : info.tone === "danger" ? (
              <XCircle className="h-4 w-4" />
            ) : toast.status === "preparing" ? (
              <Coffee className="h-4 w-4" />
            ) : (
              <BellRing className="h-4 w-4 animate-bounce" />
            )}
          </span>
          <div>
            <p className={`text-xs font-bold uppercase tracking-wider ${titleClass}`}>
              {info.title}
            </p>
            <p className="text-xs font-semibold text-foreground">
              {toast.businessName}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setToast(null)}
          className="rounded-lg p-1 text-muted hover:bg-surface-muted hover:text-foreground"
          aria-label="Dismiss order update"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2.5 rounded-xl bg-background px-3 py-2 text-xs text-foreground">
        {info.body}
      </p>

      <div className="mt-3 flex justify-end">
        <Link
          href={`/orders/${toast.id}`}
          onClick={() => setToast(null)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-hover transition-colors"
        >
          Track Order
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
