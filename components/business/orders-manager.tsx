"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote, BellRing, CheckCircle2, MapPin, Phone, Trash2, XCircle } from "lucide-react";
import {
  clearBusinessOrderHistoryAction,
  confirmCashPaymentAction,
  deleteBusinessOrderAction,
  transitionOrderStatusAction,
} from "@/lib/actions/operations";
import { formatCurrencyCents } from "@/lib/validators/common";
import { type OrderStatus } from "@/lib/types/domain";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/ui/status-badge";

export type BusinessOrderItem = {
  id: string;
  product_name_snapshot: string;
  size_name_snapshot: string | null;
  sugar_level: string | null;
  ice_level: string | null;
  quantity: number;
  line_total_cents: number;
  addons: { addon_name_snapshot: string; addon_price_cents: number }[];
};

export type BusinessOrderRow = {
  id: string;
  order_number: string;
  status: OrderStatus;
  payment_status: string;
  total_cents: number;
  customer_note: string;
  created_at: string;
  customerName: string;
  customerLocation: string;
  customerPhone?: string;
  items: BusinessOrderItem[];
};

export function OrdersManager({
  businessId,
  orders,
  isOwner = false,
  canManageOrders,
  canConfirmPayments,
}: {
  businessId: string;
  orders: BusinessOrderRow[];
  isOwner?: boolean;
  canManageOrders: boolean;
  canConfirmPayments: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleTransition(
    orderId: string,
    nextStatus: "accepted" | "preparing" | "ready_for_pickup" | "cancelled",
    note = ""
  ) {
    setError(null);
    startTransition(async () => {
      const res = await transitionOrderStatusAction(
        businessId,
        orderId,
        nextStatus,
        note
      );
      if (res.error) setError(res.error);
      else router.refresh();
    });
  }

  function handleConfirmCash(orderId: string) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await confirmCashPaymentAction(
        businessId,
        orderId,
        "Cash payment received at counter"
      );
      if (res.error) setError(res.error);
      else router.refresh();
    });
  }

  function handleDeleteOrder(orderId: string, orderNumber: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Delete order ${orderNumber} from your Pickup Order Queue history? This cannot be undone.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await deleteBusinessOrderAction(businessId, orderId);
      if (res.error) {
        setError(res.error);
      } else {
        setNotice(`Deleted order ${orderNumber} from history.`);
        router.refresh();
      }
    });
  }

  function handleClearHistory() {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "Delete all Completed and Cancelled orders from your Pickup Order Queue history? This cannot be undone."
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await clearBusinessOrderHistoryAction(businessId);
      if (res.error) {
        setError(res.error);
      } else {
        setNotice(
          `Cleared ${res.deletedCount ?? 0} finished order${
            res.deletedCount === 1 ? "" : "s"
          } from history.`
        );
        router.refresh();
      }
    });
  }

  const pendingOrdersCount = orders.filter((o) => o.status === "pending").length;
  const finishedOrdersCount = orders.filter(
    (o) => o.status === "completed" || o.status === "cancelled"
  ).length;

  return (
    <div className="space-y-4">
      {isOwner && finishedOrdersCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-warm bg-surface px-4 py-3 text-xs">
          <span className="text-muted">
            <strong className="text-foreground">{finishedOrdersCount}</strong>{" "}
            completed/cancelled{" "}
            {finishedOrdersCount === 1 ? "order" : "orders"} in history.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={handleClearHistory}
            className="border-danger/30 text-danger hover:bg-danger-soft"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Completed &amp; Cancelled History
          </Button>
        </div>
      ) : null}

      {notice ? (
        <div className="rounded-xl border border-matcha/30 bg-matcha-soft px-4 py-3 text-xs text-matcha">
          {notice}
        </div>
      ) : null}
      {pendingOrdersCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-accent/40 bg-accent-soft px-4 py-3.5 text-sm">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent text-white">
              <BellRing className="h-4 w-4 animate-bounce" />
            </span>
            <div>
              <p className="font-bold text-foreground">
                {pendingOrdersCount} new incoming{" "}
                {pendingOrdersCount === 1 ? "order" : "orders"} waiting!
              </p>
              <p className="text-xs text-muted">
                Review and accept the new order{pendingOrdersCount === 1 ? "" : "s"} below to start preparation.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-danger px-3 py-1 text-xs font-bold text-white animate-pulse">
            NEW ORDER
          </span>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-xs text-danger">
          {error}
        </div>
      ) : null}

      {orders.map((order) => (
        <Card
          key={order.id}
          className={
            order.status === "pending"
              ? "border-2 border-accent/60 shadow-md"
              : undefined
          }
        >
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-col gap-3 border-b border-border-warm pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  {order.status === "pending" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white animate-pulse">
                      New
                    </span>
                  ) : null}
                  <span className="font-mono text-base font-bold text-foreground">
                    {order.order_number}
                  </span>
                  <OrderStatusBadge status={order.status} />
                  <span className="rounded-full border border-border-warm bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted">
                    {order.payment_status === "paid"
                      ? "Cash Paid"
                      : "COD / Store Pickup"}
                  </span>
                </div>
                <p className="text-xs text-muted">
                  Customer: <strong className="text-foreground">{order.customerName}</strong>{" "}
                  • {new Date(order.created_at).toLocaleString()}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <p className="inline-flex items-center gap-1 text-xs text-muted">
                    <MapPin className="h-3.5 w-3.5 text-accent" />
                    Location:{" "}
                    <strong className="text-foreground">
                      {order.customerLocation || "Not provided"}
                    </strong>
                  </p>
                  <p className="inline-flex items-center gap-1 text-xs text-muted">
                    <Phone className="h-3.5 w-3.5 text-accent" />
                    Phone:{" "}
                    {order.customerPhone ? (
                      <a
                        href={`tel:${order.customerPhone}`}
                        className="font-semibold text-accent hover:underline"
                      >
                        {order.customerPhone}
                      </a>
                    ) : (
                      <strong className="text-foreground">Not provided</strong>
                    )}
                  </p>
                </div>
              </div>

              <p className="font-mono text-lg font-bold text-accent">
                {formatCurrencyCents(order.total_cents)}
              </p>
            </div>

            <div className="space-y-2">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border-warm/70 bg-background px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {item.quantity}x {item.product_name_snapshot}
                    </p>
                    <p className="text-muted">
                      {[
                        item.size_name_snapshot ? `Size: ${item.size_name_snapshot}` : null,
                        item.sugar_level ? `Sugar: ${item.sugar_level}` : null,
                        item.ice_level ? `Ice: ${item.ice_level}` : null,
                        item.addons.length > 0
                          ? `Add-ons: ${item.addons
                              .map((a) => a.addon_name_snapshot)
                              .join(", ")}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" • ") || "Standard"}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-foreground">
                    {formatCurrencyCents(item.line_total_cents)}
                  </span>
                </div>
              ))}
            </div>

            {order.customer_note ? (
              <p className="rounded-xl bg-accent-soft/50 px-3.5 py-2 text-xs text-foreground">
                <strong>Note:</strong> {order.customer_note}
              </p>
            ) : null}

            {order.status !== "completed" && order.status !== "cancelled" ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  {canManageOrders && order.status === "pending" ? (
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() => handleTransition(order.id, "accepted")}
                    >
                      Accept Order
                    </Button>
                  ) : null}
                  {canManageOrders && order.status === "accepted" ? (
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() => handleTransition(order.id, "preparing")}
                    >
                      Start Preparing
                    </Button>
                  ) : null}
                  {canManageOrders && order.status === "preparing" ? (
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() => handleTransition(order.id, "ready_for_pickup")}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark Ready for Pickup
                    </Button>
                  ) : null}
                  {canConfirmPayments && order.status === "ready_for_pickup" ? (
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() => handleConfirmCash(order.id)}
                      className="bg-matcha hover:bg-matcha/90"
                    >
                      <Banknote className="h-4 w-4" />
                      Confirm Cash Payment &amp; Complete
                    </Button>
                  ) : null}
                  {canManageOrders ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() =>
                        handleTransition(order.id, "cancelled", "Cancelled by shop")
                      }
                      className="text-danger border-danger/30 hover:bg-danger-soft"
                    >
                      <XCircle className="h-4 w-4" />
                      {order.status === "pending" ? "Reject" : "Cancel"}
                    </Button>
                  ) : null}
                </div>
                {isOwner ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => handleDeleteOrder(order.id, order.order_number)}
                    className="text-muted hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                ) : null}
              </div>
            ) : isOwner ? (
              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => handleDeleteOrder(order.id, order.order_number)}
                  className="border-danger/30 text-danger hover:bg-danger-soft"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete from History
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
