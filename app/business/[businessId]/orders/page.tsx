import { Suspense } from "react";
import { Receipt } from "lucide-react";
import { requireBusinessAccess } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { type OrderStatus } from "@/lib/types/domain";
import { EmptyState } from "@/components/ui/empty-state";
import {
  OrdersManager,
  type BusinessOrderRow,
} from "@/components/business/orders-manager";

async function BusinessOrdersContent({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const access = await requireBusinessAccess(businessId, "can_manage_orders");
  const supabase = await createClient();

  const [{ data: orders }, { data: items }, { data: addons }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, order_number, status, payment_status, total_cents, customer_note, created_at, customer:profiles(full_name, email, location, phone)"
      )
      .eq("business_id", businessId)
      .order("created_at", { ascending: false }),
    supabase
      .from("order_items")
      .select(
        "id, order_id, product_name_snapshot, size_name_snapshot, sugar_level, ice_level, quantity, line_total_cents"
      )
      .eq("business_id", businessId),
    supabase
      .from("order_item_addons")
      .select("order_item_id, addon_name_snapshot, addon_price_cents")
      .eq("business_id", businessId),
  ]);

  const hydratedOrders: BusinessOrderRow[] = (orders ?? []).map((order) => {
    const cust = Array.isArray(order.customer)
      ? order.customer[0]
      : order.customer;
    const orderItems = (items ?? [])
      .filter((i) => i.order_id === order.id)
      .map((i) => ({
        ...i,
        addons: (addons ?? []).filter((a) => a.order_item_id === i.id),
      }));

    return {
      id: order.id,
      order_number: order.order_number,
      status: order.status as OrderStatus,
      payment_status: order.payment_status,
      total_cents: order.total_cents,
      customer_note: order.customer_note,
      created_at: order.created_at,
      customerName: cust?.full_name || cust?.email || "Customer",
      customerLocation: cust?.location || "",
      customerPhone: cust?.phone || "",
      items: orderItems,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Pickup Order Queue
        </h1>
        <p className="text-sm text-muted">
          Accept incoming orders, manage drink preparation, and confirm Cash on Pickup
          payments.
        </p>
      </div>

      {hydratedOrders.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="No orders received yet"
          description="When customers place pickup orders from your storefront, they appear here in real time."
        />
      ) : (
        <OrdersManager
          businessId={businessId}
          orders={hydratedOrders}
          isOwner={access.isOwner}
          canManageOrders={access.isOwner || access.permissions.can_manage_orders}
          canConfirmPayments={access.isOwner || access.permissions.can_confirm_payments}
        />
      )}
    </div>
  );
}

export default function BusinessOrdersPage(props: {
  params: Promise<{ businessId: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />}
    >
      <BusinessOrdersContent params={props.params} />
    </Suspense>
  );
}
