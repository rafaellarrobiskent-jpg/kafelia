import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminAccessDeniedPage() {
  return (
    <div className="mx-auto flex max-w-lg items-center justify-center px-4 py-16">
      <Card className="w-full border-danger/30">
        <CardContent className="space-y-4 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Platform Admin Access Required
          </h1>
          <p className="text-sm text-muted">
            Your account does not have Platform Administrator privileges. If you are a
            Customer, Business Owner, or Staff member, please use your authorized
            workspace below.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover transition-colors"
            >
              Go to Homepage
            </Link>
            <Link
              href="/business"
              className="inline-flex h-10 items-center rounded-xl border border-border-warm bg-surface px-4 text-sm font-semibold text-foreground hover:bg-surface-muted transition-colors"
            >
              Business Hub
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
