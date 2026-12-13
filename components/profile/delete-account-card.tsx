"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { deleteMyAccountAction, type AuthFormState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const initialState: AuthFormState = {};

export function DeleteAccountCard() {
  const [expanded, setExpanded] = useState(false);
  const [state, action, pending] = useActionState(
    deleteMyAccountAction,
    initialState
  );

  return (
    <Card className="border-danger/30">
      <CardContent className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-danger">
              <AlertTriangle className="h-4 w-4" />
              Delete Account
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Permanently delete your Kafélia account, profile, collected borders,
              and order history. If you own any coffee shops, those shops will also
              be removed. Once deleted, you can register a brand-new account anytime.
            </p>
          </div>

          {!expanded ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setExpanded(true)}
              className="border-danger/35 text-danger hover:bg-danger-soft"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Account
            </Button>
          ) : null}
        </div>

        {expanded ? (
          <form
            action={action}
            className="space-y-3 rounded-2xl border border-danger/25 bg-danger-soft/40 p-4"
          >
            <p className="text-xs font-medium text-foreground">
              This action cannot be undone. Type{" "}
              <span className="font-mono font-bold text-danger">DELETE</span> below
              to permanently delete your account:
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Input
                name="confirmation"
                required
                autoComplete="off"
                placeholder='Type "DELETE" to confirm'
                className="sm:max-w-xs"
              />
              <div className="flex items-center gap-2">
                <Button type="submit" variant="danger" size="sm" disabled={pending}>
                  <Trash2 className="h-3.5 w-3.5" />
                  {pending ? "Deleting account..." : "Confirm Delete Account"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => setExpanded(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
            {state.error ? (
              <p className="text-xs font-medium text-danger">{state.error}</p>
            ) : null}
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
