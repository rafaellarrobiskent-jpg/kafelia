"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  Coffee,
  ExternalLink,
  LayoutDashboard,
  Receipt,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import type { BusinessPermissions, StaffRole } from "@/lib/types/domain";

export function BusinessSidebar({
  businessId,
  businessName,
  businessSlug,
  role,
  isOwner,
  permissions,
  pendingOrderCount = 0,
}: {
  businessId: string;
  businessName: string;
  businessSlug: string;
  role: "owner" | StaffRole;
  isOwner: boolean;
  permissions: BusinessPermissions;
  pendingOrderCount?: number;
}) {
  const pathname = usePathname();

  const items = [
    {
      href: `/business/${businessId}/overview`,
      label: "Overview",
      icon: LayoutDashboard,
      visible: true,
    },
    {
      href: `/business/${businessId}/orders`,
      label: "Orders",
      icon: Receipt,
      visible: isOwner || permissions.can_manage_orders || permissions.can_confirm_payments,
    },
    {
      href: `/business/${businessId}/products`,
      label: "Products",
      icon: Coffee,
      visible: isOwner || permissions.can_manage_products,
    },
    {
      href: `/business/${businessId}/inventory`,
      label: "Inventory & Recipes",
      icon: Boxes,
      visible: isOwner || permissions.can_manage_inventory,
    },
    {
      href: `/business/${businessId}/staff`,
      label: "Staff & Invites",
      icon: Users,
      visible: isOwner || permissions.can_manage_staff,
    },
    {
      href: `/business/${businessId}/promotions`,
      label: "Promos & Events",
      icon: Sparkles,
      visible: isOwner || permissions.can_manage_promotions,
    },
    {
      href: `/business/${businessId}/settings`,
      label: "Shop Settings",
      icon: Settings,
      visible: isOwner || permissions.can_manage_settings,
    },
  ].filter((item) => item.visible);

  return (
    <aside className="space-y-4 lg:w-64 lg:shrink-0">
      <div className="rounded-2xl border border-border-warm bg-surface p-4 space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
          {role} workspace
        </p>
        <h2 className="font-display text-lg font-bold text-foreground truncate">
          {businessName}
        </h2>
        <Link
          href={`/shops/${businessSlug}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-accent"
        >
          View public storefront
          <ExternalLink className="h-3 w-3" />
        </Link>
      </div>

      <nav className="flex flex-wrap gap-1.5 rounded-2xl border border-border-warm bg-surface p-2 lg:flex-col">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-accent text-white shadow-sm"
                  : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.label === "Orders" && pendingOrderCount > 0 ? (
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                    active
                      ? "bg-white text-accent"
                      : "bg-danger text-white animate-pulse"
                  }`}
                >
                  {pendingOrderCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
