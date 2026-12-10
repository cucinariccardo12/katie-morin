"use client";

import { useActionState } from "react";
import { sendInquiry, type InquiryState } from "@/app/actions";

const field = "field w-full rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--wall),#fff_55%)] px-6 py-3.5 outline-none placeholder:text-[var(--muted)] focus:border-[var(--accent)] transition";

export default function InquiryForm({ workSlug, workTitle, compact }: { workSlug?: string; workTitle?: string; compact?: boolean }) {
  const [state, action, pending] = useActionState<InquiryState, FormData>(sendInquiry, { ok: false });
  if (state.ok) {
    return <p className="font-serif text-3xl">Thank you <em className="text-[var(--accent)]">✦</em> Katie will be in touch soon.</p>;
  }
  return (
    <form action={action} className="space-y-3">
      {workSlug ? <input type="hidden" name="work" value={workSlug} /> : null}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="grid gap-3 sm:grid-cols-2">
        <input name="name" required placeholder="name" className={field} />
        <input name="email" type="email" required placeholder="email" className={field} />
      </div>
      <textarea
        name="message"
        required
        rows={compact ? 3 : 5}
        placeholder="your note"
        defaultValue={workTitle ? `I'm interested in "${workTitle}".` : undefined}
        className={`${field} !rounded-[14px] resize-none !px-6 !py-5 leading-relaxed`}
      />
      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      <button disabled={pending} className="pill pill-accent !px-7 !py-3 disabled:opacity-50">
        {pending ? "sending…" : "send"}
      </button>
    </form>
  );
}
