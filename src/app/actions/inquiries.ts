"use server";

import { z } from "zod";
import { normalizePhone } from "@/lib/business-input";
import { rememberRequestLocale } from "@/lib/email/locale";
import { notifyInquiryReply, notifyNewInquiry } from "@/lib/email/notify";
import { revalidateJobBoard } from "@/lib/queries/inquiries";
import { getIndexability } from "@/lib/seo/indexable";
import { createClient } from "@/lib/supabase/server";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({
  ok: false,
  error,
});

const inquirySchema = z.object({
  serviceId: z.number({ message: "service" }).int().positive("service"),
  cityId: z.number({ message: "city" }).int().positive("city"),
  businessId: z.uuid().nullable().optional(),
  body: z.string().trim().min(20, "body").max(4000, "body"),
  preferredTime: z.enum(["asap", "this_week", "this_month", "flexible"]),
  budgetEur: z
    .number()
    .int("budget")
    .min(1, "budget")
    .max(100_000, "budget")
    .nullable(),
  urgent: z.boolean(),
  phone: z.string().transform((v, ctx) => {
    const n = normalizePhone(v);
    if (!n) ctx.addIssue({ code: "custom", message: "phone" });
    return n ?? "";
  }),
});

export type InquiryInput = z.input<typeof inquirySchema>;

/**
 * Publishes a job request. It's visible right away to every active business
 * offering the service in that town (or only to businessId), for 30 days.
 */
export async function createInquiry(
  input: InquiryInput,
): Promise<Result<{ recipients: number }>> {
  const parsed = inquirySchema.safeParse(input);
  if (!parsed.success) return fail(String(parsed.error.issues[0]?.message));
  const v = parsed.data;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("auth");
  await rememberRequestLocale();

  const { data: created, error } = await supabase
    .from("inquiries")
    .insert({
      user_id: auth.user.id,
      service_id: v.serviceId,
      city_id: v.cityId,
      business_id: v.businessId ?? null,
      body: v.body,
      preferred_time: v.preferredTime,
      budget_eur: v.budgetEur,
      urgent: v.urgent,
      phone: v.phone,
      status: "approved",
    })
    .select("id")
    .single();
  if (error || !created) {
    if (error?.message.includes("rate_limited")) return fail("limit");
    console.error("createInquiry failed", error?.message);
    return fail("generic");
  }
  if (!v.businessId) revalidateJobBoard();
  notifyNewInquiry(created.id);
  const recipients = v.businessId
    ? 1
    : (await getIndexability()).comboCount(v.serviceId, v.cityId);
  return { ok: true, recipients };
}

export async function closeInquiry(inquiryId: string): Promise<Result> {
  if (!z.uuid().safeParse(inquiryId).success) return fail("generic");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("auth");
  const { error, count } = await supabase
    .from("inquiries")
    .update(
      { status: "closed", closed_at: new Date().toISOString() },
      { count: "exact" },
    )
    .eq("id", inquiryId)
    .eq("user_id", auth.user.id);
  if (error || !count) return fail("generic");
  revalidateJobBoard();
  return { ok: true };
}

/** One written reply from a matching business. The seeker reads it on their account. */
export async function respondToInquiry(
  inquiryId: string,
  businessId: string,
  body: string,
): Promise<Result> {
  const parsed = z
    .object({
      inquiryId: z.uuid(),
      businessId: z.uuid(),
      body: z.string().trim().min(10, "body").max(2000, "body"),
    })
    .safeParse({ inquiryId, businessId, body });
  if (!parsed.success) return fail(String(parsed.error.issues[0]?.message));
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("auth");
  await rememberRequestLocale();
  const { error } = await supabase.rpc("respond_to_inquiry", {
    p_inquiry_id: parsed.data.inquiryId,
    p_business_id: parsed.data.businessId,
    p_body: parsed.data.body,
  });
  if (error) {
    if (error.message.includes("already_replied")) return fail("duplicate");
    if (error.message.includes("invalid_body")) return fail("body");
    console.error("respondToInquiry failed", error.message);
    return fail("generic");
  }
  revalidateJobBoard();
  notifyInquiryReply(parsed.data.inquiryId, parsed.data.businessId);
  return { ok: true };
}

/** Owner of a matching business opens the customer's phone (counted). */
export async function revealInquiry(
  inquiryId: string,
  businessId: string,
): Promise<Result<{ phone: string; name: string | null }>> {
  if (
    !z.uuid().safeParse(inquiryId).success ||
    !z.uuid().safeParse(businessId).success
  )
    return fail("generic");
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("reveal_inquiry_contact", {
      p_inquiry_id: inquiryId,
      p_business_id: businessId,
    })
    .maybeSingle();
  if (error?.message.includes("rate_limited")) return fail("limit");
  if (error || !data?.phone) return fail("generic");
  return { ok: true, phone: data.phone, name: data.name };
}
