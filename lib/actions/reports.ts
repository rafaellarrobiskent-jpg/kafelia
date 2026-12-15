"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ReportFormState = {
  error?: string;
  success?: string;
};

const reportSchema = z.object({
  targetType: z.enum(["bug", "business"]),
  targetBusinessId: z.string().uuid().optional().or(z.literal("")),
  reason: z
    .string()
    .trim()
    .min(3, "Please enter a brief summary (at least 3 characters).")
    .max(160),
  details: z.string().trim().max(1000).optional().default(""),
});

export async function submitPlatformReportAction(
  _prev: ReportFormState,
  formData: FormData
): Promise<ReportFormState> {
  const parsed = reportSchema.safeParse({
    targetType: formData.get("targetType") ?? "bug",
    targetBusinessId: String(formData.get("targetBusinessId") ?? ""),
    reason: formData.get("reason"),
    details: formData.get("details") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please complete the report form.",
    };
  }

  if (parsed.data.targetType === "business" && !parsed.data.targetBusinessId) {
    return { error: "Please select the coffee shop you are reporting." };
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) {
    return { error: "Please sign in to submit a report." };
  }

  const { error } = await supabase.from("platform_reports").insert({
    reporter_id: user.id,
    target_type: parsed.data.targetType,
    target_business_id:
      parsed.data.targetType === "business" ? parsed.data.targetBusinessId : null,
    reason: parsed.data.reason,
    details: parsed.data.details,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin/reports");
  return {
    success:
      "Thank you! Your report has been sent to the Kafélia Platform Admin team for review.",
  };
}
