"use client";

import { useActionState, useState } from "react";
import { Bug, Flag, Send } from "lucide-react";
import {
  submitPlatformReportAction,
  type ReportFormState,
} from "@/lib/actions/reports";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";

const initialState: ReportFormState = {};

export function ReportForm({
  businesses,
}: {
  businesses: { id: string; name: string }[];
}) {
  const [targetType, setTargetType] = useState<"bug" | "business">("bug");
  const [state, action, pending] = useActionState(
    submitPlatformReportAction,
    initialState
  );

  return (
    <form action={action} className="space-y-5">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-foreground">
          Report Category *
        </label>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold transition-colors ${
              targetType === "bug"
                ? "border-accent bg-accent-soft text-accent"
                : "border-border-warm bg-background text-foreground"
            }`}
          >
            <input
              type="radio"
              name="targetType"
              value="bug"
              checked={targetType === "bug"}
              onChange={() => setTargetType("bug")}
              className="sr-only"
            />
            <Bug className="h-4 w-4 shrink-0" />
            Bug / Technical Issue
          </label>
          <label
            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold transition-colors ${
              targetType === "business"
                ? "border-accent bg-accent-soft text-accent"
                : "border-border-warm bg-background text-foreground"
            }`}
          >
            <input
              type="radio"
              name="targetType"
              value="business"
              checked={targetType === "business"}
              onChange={() => setTargetType("business")}
              className="sr-only"
            />
            <Flag className="h-4 w-4 shrink-0" />
            Report a Coffee Shop
          </label>
        </div>
      </div>

      {targetType === "business" ? (
        <div className="space-y-1.5">
          <label
            htmlFor="targetBusinessId"
            className="text-xs font-semibold text-foreground"
          >
            Select Coffee Shop *
          </label>
          <select
            id="targetBusinessId"
            name="targetBusinessId"
            required
            className="h-10 w-full rounded-xl border border-border-warm bg-surface px-3 text-sm text-foreground"
          >
            <option value="">Choose a coffee shop...</option>
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="reason" className="text-xs font-semibold text-foreground">
          Subject / Summary *
        </label>
        <Input
          id="reason"
          name="reason"
          required
          maxLength={160}
          placeholder={
            targetType === "bug"
              ? "e.g., Image upload failed on mobile"
              : "e.g., Incorrect menu pricing or store issue"
          }
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="details" className="text-xs font-semibold text-foreground">
          Details (optional)
        </label>
        <Textarea
          id="details"
          name="details"
          maxLength={1000}
          placeholder="Describe what happened and how to reproduce it..."
        />
      </div>

      {state.error ? (
        <p className="rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2 text-xs text-danger">
          {state.error}
        </p>
      ) : null}

      {state.success ? (
        <p className="rounded-xl border border-matcha/30 bg-matcha-soft px-3.5 py-2 text-xs text-matcha">
          {state.success}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        <Send className="h-4 w-4" />
        {pending ? "Submitting report..." : "Submit Report"}
      </Button>
    </form>
  );
}
