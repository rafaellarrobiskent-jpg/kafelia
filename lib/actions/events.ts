"use server";

import { revalidatePath } from "next/cache";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function joinEventAction(eventId: string, businessId: string | null) {
  if (!z.string().uuid().safeParse(eventId).success) {
    return { error: "Invalid event." };
  }
  if (businessId !== null && businessId !== "" && !z.string().uuid().safeParse(businessId).success) {
    return { error: "Invalid event." };
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) {
    return { error: "Sign in to join this event and earn collectible borders." };
  }

  const { error } = await supabase.from("event_participations").insert({
    event_id: eventId,
    business_id: businessId || null,
    user_id: user.id,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: true };
    }
    metric("events.joined", 1, { outcome: "error" });
    return { error: error.message };
  }

  metric("events.joined", 1, { outcome: "success" });
  revalidatePath("/events");
  revalidatePath("/shops");
  return { ok: true };
}
