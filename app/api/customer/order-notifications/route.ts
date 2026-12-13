import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type CustomerOrderStatusUpdate = {
  id: string;
  orderNumber: string;
  businessName: string;
  status: string;
  paymentStatus: string;
  totalCents: number;
  updatedAt: string;
};

export async function GET() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    return NextResponse.json({ orders: [] });
  }

  const { data: orders } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, total_cents, updated_at, business:businesses(name)"
    )
    .eq("customer_id", userId)
    .order("updated_at", { ascending: false })
    .limit(15);

  const items: CustomerOrderStatusUpdate[] = (orders ?? []).map((order) => {
    const biz = Array.isArray(order.business)
      ? order.business[0]
      : order.business;
    return {
      id: order.id,
      orderNumber: order.order_number,
      businessName: biz?.name || "Coffee Shop",
      status: order.status,
      paymentStatus: order.payment_status,
      totalCents: order.total_cents,
      updatedAt: order.updated_at,
    };
  });

  return NextResponse.json(
    { orders: items },
    { headers: { "Cache-Control": "no-store" } }
  );
}
