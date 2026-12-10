"use server";

import { supabase } from "@/lib/data";

export type InquiryState = { ok: boolean; error?: string };

export async function sendInquiry(_prev: InquiryState, form: FormData): Promise<InquiryState> {
  // A field people never see: bots fill it in, people don't.
  if (String(form.get("company") ?? "").trim()) return { ok: true };
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const message = String(form.get("message") ?? "").trim();
  const work_slug = String(form.get("work") ?? "").trim() || null;
  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Please add your name, a valid email and a message." };
  }
  const { error } = await supabase.from("inquiries").insert({
    name: name.slice(0, 200),
    email: email.slice(0, 320),
    message: message.slice(0, 5000),
    work_slug,
  });
  if (error) return { ok: false, error: "Something went wrong. Please try again." };
  return { ok: true };
}
