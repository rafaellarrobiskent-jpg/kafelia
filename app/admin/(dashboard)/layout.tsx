import { Suspense } from "react";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

async function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const { profile } = await requirePlatformAdmin("/admin/overview");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-8 lg:flex-row">
        <AdminSidebar adminName={profile.full_name || profile.email} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />
        </div>
      }
    >
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </Suspense>
  );
}
