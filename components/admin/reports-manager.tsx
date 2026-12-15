"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Flag, XCircle } from "lucide-react";
import { adminResolveReportAction } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type AdminReportRow = {
  id: string;
  target_type: "bug" | "user" | "business";
  targetLabel: string;
  reporterLabel: string;
  reason: string;
  details: string;
  status: "open" | "reviewed" | "resolved" | "dismissed";
  resolution_note: string;
  created_at: string;
};

export function AdminReportsManager({ reports }: { reports: AdminReportRow[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleResolve(
    report: AdminReportRow,
    status: "reviewed" | "resolved" | "dismissed"
  ) {
    const note = window.prompt(
      `Mark report as "${status}"? Optional resolution note:`
    );
    if (note === null) return;
    setError(null);
    startTransition(async () => {
      const res = await adminResolveReportAction(report.id, status, note);
      if (res.error) setError(res.error);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      {error ? (
        <div className="rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-xs text-danger">
          {error}
        </div>
      ) : null}

      {reports.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted">
            No user or business reports have been submitted yet.
          </CardContent>
        </Card>
      ) : (
        reports.map((r) => (
          <Card key={r.id}>
            <CardContent className="space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flag className="h-4 w-4 text-accent" />
                  <span className="text-xs font-bold uppercase tracking-wider text-accent">
                    Reported {r.target_type}
                  </span>
                  <span className="font-semibold text-foreground">{r.targetLabel}</span>
                </div>
                <span className="rounded-full border border-border-warm bg-background px-2.5 py-0.5 text-[11px] font-semibold capitalize text-foreground">
                  {r.status}
                </span>
              </div>
              <p className="text-xs text-foreground">
                <strong>Reason:</strong> {r.reason}
              </p>
              {r.details ? <p className="text-xs text-muted">{r.details}</p> : null}
              <p className="text-[11px] text-muted">
                Submitted by {r.reporterLabel} on {new Date(r.created_at).toLocaleString()}
              </p>
              {r.resolution_note ? (
                <p className="text-xs text-matcha">
                  <strong>Resolution note:</strong> {r.resolution_note}
                </p>
              ) : null}

              {r.status === "open" || r.status === "reviewed" ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() => handleResolve(r, "resolved")}
                    className="bg-matcha hover:bg-matcha/90"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Resolve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => handleResolve(r, "dismissed")}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Dismiss
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
