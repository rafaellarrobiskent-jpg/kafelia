import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export type PendingOrderNotification = {
  id: string;
  orderNumber: string;
  businessId: string;
  businessName: string;
  customerName: string;
  totalCents: number;
  createdAt: string;
};

export async function GET() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    return NextResponse.json(
      {
        hasManagedBusinesses: false,
        pendingCount: 0,
        countsByBusiness: {},
        pendingOrders: [],
      },
      { status: 200 }
    );
  }

  const [{ data: owned }, { data: memberships }] = await Promise.all([
    supabase
      .from("businesses")
      .select("id, name")
      .eq("owner_id", userId)
      .neq("status", "closed"),
    supabase
      .from("business_memberships")
      .select("business_id, business:businesses(id, name, status)")
      .eq("user_id", userId)
      .eq("status", "active"),
  ]);

  const businessMap = new Map<string, string>();
  for (const b of owned ?? []) {
    businessMap.set(b.id, b.name);
  }
  for (const m of memberships ?? []) {
    const biz = Array.isArray(m.business) ? m.business[0] : m.business;
    if (biz && biz.status !== "closed") {
      businessMap.set(biz.id, biz.name);
    }
  }

  const businessIds = Array.from(businessMap.keys());
  if (businessIds.length === 0) {
    return NextResponse.json({
      hasManagedBusinesses: false,
      pendingCount: 0,
      countsByBusiness: {},
      pendingOrders: [],
    });
  }

  const { data: orders } = await supabase
    .from("orders")
    .select(
      "id, order_number, business_id, total_cents, created_at, customer:profiles(full_name, email)"
    )
    .in("business_id", businessIds)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(20);

  const countsByBusiness: Record<string, number> = {};
  const pendingOrders: PendingOrderNotification[] = (orders ?? []).map((order) => {
    countsByBusiness[order.business_id] =
      (countsByBusiness[order.business_id] ?? 0) + 1;
    const cust = Array.isArray(order.customer)
      ? order.customer[0]
      : order.customer;
    return {
      id: order.id,
      orderNumber: order.order_number,
      businessId: order.business_id,
      businessName: businessMap.get(order.business_id) ?? "Your Shop",
      customerName: cust?.full_name || cust?.email || "Customer",
      totalCents: order.total_cents,
      createdAt: order.created_at,
    };
  });

  return NextResponse.json({
    hasManagedBusinesses: true,
    pendingCount: pendingOrders.length,
    countsByBusiness,
    pendingOrders,
  });
}
