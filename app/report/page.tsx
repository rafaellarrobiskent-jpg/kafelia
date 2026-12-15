import { Suspense } from "react";
import { Flag } from "lucide-react";
import { requireVerifiedUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { ReportForm } from "@/components/report/report-form";

async function ReportPageContent() {
  await requireVerifiedUser("/report");
  const supabase = await createClient();
  const { data: businesses } = await supabase
    .from("businesses")
    .select("id, name")
    .neq("status", "closed")
    .order("name", { ascending: true });

  return (
    <Card>
      <CardContent className="p-6 sm:p-8">
        <ReportForm businesses={businesses ?? []} />
      </CardContent>
    </Card>
  );
}

export default function ReportPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-1.5">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-accent">
          <Flag className="h-3.5 w-3.5" />
          Support &amp; Moderation
        </p>
        <h1 className="font-display text-3xl font-bold text-foreground">
          Report a Bug or Issue
        </h1>
        <p className="text-sm text-muted">
          Found a technical bug or need to report a coffee shop issue? Send it directly
          to the Kafélia Platform Admin team.
        </p>
      </div>

      <Suspense
        fallback={<div className="h-80 animate-pulse rounded-2xl bg-surface-muted" />}
      >
        <ReportPageContent />
      </Suspense>
    </div>
  );
}
