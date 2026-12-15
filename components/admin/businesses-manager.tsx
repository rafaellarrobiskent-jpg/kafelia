"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, ExternalLink, Search } from "lucide-react";
import { adminSetBusinessStatusAction } from "@/lib/actions/admin";
import type { BusinessStatus } from "@/lib/types/domain";
import { formatCurrencyCents } from "@/lib/validators/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BusinessStatusBadge } from "@/components/ui/status-badge";

export type AdminBusinessRow = {
  id: string;
  name: string;
  slug: string;
  status: BusinessStatus;
  suspended_reason: string;
  created_at: string;
  ownerName: string;
  ownerEmail: string;
  productCount: number;
  orderCount: number;
  completedSalesCents: number;
};

export function AdminBusinessesManager({
  businesses,
}: {
  businesses: AdminBusinessRow[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return businesses.filter((b) => {
      if (q && !b.name.toLowerCase().includes(q) && !b.ownerName.toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      return true;
    });
  }, [businesses, query, statusFilter]);

  function handleAction(biz: AdminBusinessRow, nextStatus: "active" | "suspended") {
    let reason = "";
    if (nextStatus === "suspended") {
      const input = window.prompt(
        `Suspend business "${biz.name}"? All products, orders, and records will be preserved. Reason:`
      );
      if (input === null) return;
      reason = input.trim();
    } else if (!window.confirm(`Reactivate business "${biz.name}"?`)) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const res = await adminSetBusinessStatusAction(biz.id, nextStatus, reason);
      if (res.error) setError(res.error);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search coffee shops by name or owner..."
            className="pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-xl border border-border-warm bg-surface px-3 text-xs font-medium text-foreground"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="suspended">Suspended</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {error ? (
        <div className="rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-xs text-danger">
          {error}
        </div>
      ) : null}

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted">
              No registered coffee shops match the current filter.
            </CardContent>
          </Card>
        ) : (
          filtered.map((b) => (
            <Card key={b.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-lg font-bold text-foreground">
                      {b.name}
                    </p>
                    <BusinessStatusBadge status={b.status} />
                  </div>
                  <p className="text-xs text-muted">
                    Owner: <strong className="text-foreground">{b.ownerName}</strong> ({b.ownerEmail}) • Registered{" "}
                    {new Date(b.created_at).toLocaleDateString()}
                  </p>
                  <p className="text-xs text-muted">
                    Products: <strong className="text-foreground">{b.productCount}</strong> • Orders:{" "}
                    <strong className="text-foreground">{b.orderCount}</strong> • Completed Sales:{" "}
                    <strong className="font-mono text-accent">
                      {formatCurrencyCents(b.completedSalesCents)}
                    </strong>
                  </p>
                  {b.suspended_reason ? (
                    <p className="text-xs text-danger">
                      Suspension reason: {b.suspended_reason}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href={`/shops/${b.slug}`}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-border-warm bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    Storefront
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  {b.status === "closed" ? (
                    <span className="text-xs text-muted">Permanently Closed</span>
                  ) : b.status === "suspended" ? (
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() => handleAction(b, "active")}
                      className="bg-matcha hover:bg-matcha/90"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Reactivate
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => handleAction(b, "suspended")}
                      className="border-danger/30 text-danger hover:bg-danger-soft"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Suspend
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
