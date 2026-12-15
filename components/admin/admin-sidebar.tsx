"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  CalendarDays,
  ClipboardList,
  Flag,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/admin/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "User Management", icon: Users },
  { href: "/admin/businesses", label: "Business Management", icon: Store },
  { href: "/admin/events", label: "Events Management", icon: CalendarDays },
  { href: "/admin/rewards", label: "Rewards / Borders", icon: Award },
  { href: "/admin/reports", label: "Reports & Monitoring", icon: Flag },
  { href: "/admin/logs", label: "Admin Activity Logs", icon: ClipboardList },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminSidebar({ adminName }: { adminName: string }) {
  const pathname = usePathname();

  return (
    <aside className="space-y-4 lg:w-64 lg:shrink-0">
      <div className="rounded-2xl border border-border-warm bg-surface p-4 space-y-1.5">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-accent">
          <ShieldCheck className="h-3.5 w-3.5" />
          Platform Admin
        </p>
        <h2 className="font-display text-lg font-bold text-foreground truncate">
          Kafélia Control
        </h2>
        <p className="text-xs text-muted truncate">Signed in as {adminName}</p>
      </div>

      <nav className="flex flex-wrap gap-1.5 rounded-2xl border border-border-warm bg-surface p-2 lg:flex-col">
        {NAV_ITEMS.map((item) => {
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
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
