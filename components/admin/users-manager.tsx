"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, Search, ShieldCheck } from "lucide-react";
import { adminSetUserStatusAction } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export type AdminUserRow = {
  id: string;
  email: string;
  full_name: string;
  location: string;
  phone: string;
  is_platform_admin: boolean;
  account_status: "active" | "suspended";
  suspended_reason: string;
  created_at: string;
  roles: string[];
  ownedCount: number;
  staffCount: number;
  orderCount: number;
};

export function AdminUsersManager({
  users,
  currentAdminId,
}: {
  users: AdminUserRow[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (q && !u.full_name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      if (roleFilter !== "all" && !u.roles.includes(roleFilter)) {
        return false;
      }
      if (statusFilter !== "all" && u.account_status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [users, query, roleFilter, statusFilter]);

  function handleStatusChange(user: AdminUserRow, nextStatus: "active" | "suspended") {
    let reason = "";
    if (nextStatus === "suspended") {
      const input = window.prompt(
        `Suspend account "${user.full_name || user.email}"? Optionally enter a reason:`
      );
      if (input === null) return;
      reason = input.trim();
    } else if (!window.confirm(`Reactivate account "${user.full_name || user.email}"?`)) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const res = await adminSetUserStatusAction(user.id, nextStatus, reason);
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
            placeholder="Search users by name or email..."
            className="pl-9"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-10 rounded-xl border border-border-warm bg-surface px-3 text-xs font-medium text-foreground"
        >
          <option value="all">All Roles</option>
          <option value="Platform Admin">Platform Admin</option>
          <option value="Business Owner">Business Owner</option>
          <option value="Staff">Staff</option>
          <option value="Customer">Customer</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-xl border border-border-warm bg-surface px-3 text-xs font-medium text-foreground"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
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
              No users match the current search and filter criteria.
            </CardContent>
          </Card>
        ) : (
          filtered.map((u) => (
            <Card key={u.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-foreground truncate">
                      {u.full_name || "Unnamed User"}
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        u.account_status === "active"
                          ? "bg-matcha-soft text-matcha"
                          : "bg-danger-soft text-danger"
                      }`}
                    >
                      {u.account_status === "active" ? "Active" : "Suspended"}
                    </span>
                    {u.roles.map((r) => (
                      <span
                        key={r}
                        className="inline-flex items-center gap-1 rounded-full border border-border-warm bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground"
                      >
                        {r === "Platform Admin" ? (
                          <ShieldCheck className="h-3 w-3 text-accent" />
                        ) : null}
                        {r}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-muted truncate">
                    {u.email} • Joined {new Date(u.created_at).toLocaleDateString()}
                  </p>
                  <p className="text-xs text-muted">
                    Orders: <strong className="text-foreground">{u.orderCount}</strong> • Owned Shops:{" "}
                    <strong className="text-foreground">{u.ownedCount}</strong> • Staff Assignments:{" "}
                    <strong className="text-foreground">{u.staffCount}</strong>
                  </p>
                  {u.suspended_reason ? (
                    <p className="text-xs text-danger">
                      Suspension reason: {u.suspended_reason}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {u.id === currentAdminId ? (
                    <span className="text-xs font-medium text-muted">Current Admin</span>
                  ) : u.account_status === "active" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => handleStatusChange(u, "suspended")}
                      className="border-danger/30 text-danger hover:bg-danger-soft"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Suspend
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() => handleStatusChange(u, "active")}
                      className="bg-matcha hover:bg-matcha/90"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Reactivate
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
