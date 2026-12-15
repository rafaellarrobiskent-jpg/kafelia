import * as React from "react";
import { ORDER_STATUS_LABELS, type BusinessStatus, type OrderStatus } from "@/lib/types/domain";

const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  pending: "bg-warning-soft text-warning border-warning/25",
  accepted: "bg-accent-soft text-accent border-accent/25",
  preparing: "bg-amber-100 text-amber-900 border-amber-300/60",
  ready_for_pickup: "bg-matcha-soft text-matcha border-matcha/30",
  completed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  cancelled: "bg-danger-soft text-danger border-danger/25",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${ORDER_STATUS_STYLES[status]}`}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

const BUSINESS_STATUS_STYLES: Record<BusinessStatus, { label: string; style: string }> = {
  active: {
    label: "Open for Pickup",
    style: "bg-matcha-soft text-matcha border-matcha/30",
  },
  paused: {
    label: "Temporarily Paused",
    style: "bg-warning-soft text-warning border-warning/25",
  },
  suspended: {
    label: "Suspended by Admin",
    style: "bg-danger-soft text-danger border-danger/35",
  },
  closed: {
    label: "Permanently Closed",
    style: "bg-danger-soft text-danger border-danger/25",
  },
};

export function BusinessStatusBadge({ status }: { status: BusinessStatus }) {
  const config = BUSINESS_STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${config.style}`}
    >
      {config.label}
    </span>
  );
}
