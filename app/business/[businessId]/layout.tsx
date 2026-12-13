import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireBusinessAccess } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { BusinessSidebar } from "@/components/business/business-sidebar";
import { BusinessStatusBadge } from "@/components/ui/status-badge";

async function BusinessLayoutInner({
  params,
  children,
}: {
  params: Promise<{ businessId: string }>;
  children: React.ReactNode;
}) {
  const { businessId } = await params;
  const access = await requireBusinessAccess(businessId);
  const supabase = await createClient();
  const { count: pendingOrderCount } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("business_id", access.business.id)
    .eq("status", "pending");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/business"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          All Business Workspaces
        </Link>
        <BusinessStatusBadge status={access.business.status} />
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        <BusinessSidebar
          businessId={access.business.id}
          businessName={access.business.name}
          businessSlug={access.business.slug}
          role={access.role}
          isOwner={access.isOwner}
          permissions={access.permissions}
          pendingOrderCount={pendingOrderCount ?? 0}
        />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

export default function BusinessLayout(props: {
  children: React.ReactNode;
  params: Promise<{ businessId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8">
          <div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />
        </div>
      }
    >
      <BusinessLayoutInner params={props.params}>
        {props.children}
      </BusinessLayoutInner>
    </Suspense>
  );
}
