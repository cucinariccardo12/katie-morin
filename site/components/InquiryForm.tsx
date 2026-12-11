"use client";

import { useState, type FormEvent } from "react";
import { site } from "@/lib/site";
import { priceLabel, SHOW_PRICES, type Work } from "@/lib/works";

type Status = "idle" | "sending" | "success" | "error";

const fallbackMessage = (work: Work) =>
  work.forSale
    ? `I'm interested in "${work.title}"${SHOW_PRICES && work.price ? ` (${priceLabel(work)})` : ""}. Could you tell me more?`
    : `I'd love to know more about "${work.title}".`;

export default function InquiryForm({ work }: { work: Work }) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<"not_configured" | "send_failed" | null>(null);

  const mailto = `mailto:${site.email}?subject=${encodeURIComponent(
    `Inquiry about ${work.title}`,
  )}&body=${encodeURIComponent(fallbackMessage(work))}`;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;

    const form = event.currentTarget;
    const data = new FormData(form);

    setStatus("sending");
    setError(null);

    try {
      const response = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? "").trim(),
          email: String(data.get("email") ?? "").trim(),
          message: String(data.get("message") ?? "").trim(),
          website: String(data.get("website") ?? ""),
          work: work.slug,
        }),
      });

      const body = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(body?.error === "not_configured" ? "not_configured" : "send_failed");
        setStatus("error");
        return;
      }

      form.reset();
      setStatus("success");
    } catch {
      setError("send_failed");
      setStatus("error");
    }
  };

  if (status === "success") {
    return (
      <div className="mt-8 rounded-2xl border border-[var(--line)] bg-[color-mix(in_oklab,var(--ink),transparent_96%)] p-6">
        <p className="kicker">thank you</p>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink)]/80">
          Your inquiry is on its way. Katie will reply to you directly by email.
        </p>
        <button type="button" onClick={() => setStatus("idle")} className="button mt-5">
          Send another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 grid gap-4">
      {/* Honeypot: hidden from people, tempting to bots. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
          Name
          <input
            name="name"
            required
            maxLength={100}
            autoComplete="name"
            placeholder="Your name"
            className="field"
          />
        </label>
        <label className="grid gap-2 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={200}
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            className="field"
          />
        </label>
      </div>

      <label className="grid gap-2 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
        Message
        <textarea
          name="message"
          required
          rows={5}
          maxLength={5000}
          defaultValue={fallbackMessage(work)}
          className="field resize-y"
        />
      </label>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={status === "sending"} className="button">
          {status === "sending" ? "Sending…" : "Send inquiry"}
        </button>
        <p aria-live="polite" className="text-[12px] leading-relaxed text-[var(--muted)]">
          {status === "error" ? (
            <>
              {error === "not_configured"
                ? "The form isn’t connected yet. Please email "
                : "Something went wrong. Please email "}
              <a href={mailto} className="underline decoration-[var(--line)] underline-offset-4 hover:text-[var(--ink)]">
                {site.email}
              </a>{" "}
              directly.
            </>
          ) : (
            "No newsletter, no spam — just a reply from Katie."
          )}
        </p>
      </div>
    </form>
  );
}
