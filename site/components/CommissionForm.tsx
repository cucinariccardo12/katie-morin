"use client";

import { useState, type FormEvent } from "react";
import { site } from "@/lib/site";

type Status = "idle" | "sending" | "success" | "error";
type FormError = "not_configured" | "send_failed" | null;

const typeLabel = (type: string) =>
  type === "light" ? "Light painting" : "Canvas painting";

const buildMailto = (data: FormData) => {
  const width = String(data.get("width") ?? "").trim();
  const height = String(data.get("height") ?? "").trim();
  const lines = [
    "I'd like to commission a custom piece.",
    "",
    `Type: ${typeLabel(String(data.get("type") ?? ""))}`,
    `Dimensions: ${width} × ${height} ft`,
    `Delivery / pickup: ${String(data.get("location") ?? "").trim()}`,
    "",
    "Style / idea:",
    String(data.get("style") ?? "").trim(),
  ];

  return `mailto:${site.email}?subject=${encodeURIComponent(
    "Custom commission inquiry",
  )}&body=${encodeURIComponent(lines.join("\n"))}`;
};

export default function CommissionForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<FormError>(null);
  const [mailto, setMailto] = useState(
    `mailto:${site.email}?subject=${encodeURIComponent("Custom commission inquiry")}`,
  );

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;

    const form = event.currentTarget;
    const data = new FormData(form);
    setMailto(buildMailto(data));
    setStatus("sending");
    setError(null);

    try {
      const response = await fetch("/api/commission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? "").trim(),
          email: String(data.get("email") ?? "").trim(),
          type: String(data.get("type") ?? ""),
          width: Number(data.get("width")),
          height: Number(data.get("height")),
          location: String(data.get("location") ?? "").trim(),
          style: String(data.get("style") ?? "").trim(),
          website: String(data.get("website") ?? ""),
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
      <div className="mt-7 rounded-2xl border border-[var(--line)] bg-[color-mix(in_oklab,var(--ink),transparent_96%)] p-6">
        <p className="kicker">thank you</p>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--ink)]/80">
          Your commission inquiry is on its way. Katie will reply to you directly by email.
        </p>
        <button type="button" onClick={() => setStatus("idle")} className="button mt-5">
          Send another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-7 grid gap-4">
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

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
          Type
          <select name="type" required defaultValue="" className="field">
            <option value="" disabled>
              Select a piece type
            </option>
            <option value="canvas">Canvas — Flashe paint on canvas</option>
            <option value="light">Light painting — Flashe paint on canvas, lit from behind</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="grid gap-2 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
            Width (ft)
            <input
              name="width"
              type="number"
              required
              min={1}
              max={30}
              step={0.5}
              inputMode="decimal"
              placeholder="e.g. 4"
              className="field"
            />
          </label>
          <label className="grid gap-2 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
            Height (ft)
            <input
              name="height"
              type="number"
              required
              min={1}
              max={30}
              step={0.5}
              inputMode="decimal"
              placeholder="e.g. 5"
              className="field"
            />
          </label>
        </div>
      </div>

      <p className="text-[12px] leading-relaxed text-[var(--muted)]">
        Each piece is priced to order based on size and detail — roughly{" "}
        <span className="whitespace-nowrap">$800–$6,400</span>.
      </p>

      <label className="grid gap-2 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
        Delivery / pickup location
        <input
          name="location"
          required
          maxLength={200}
          autoComplete="address-level2"
          placeholder="City, state"
          className="field"
        />
        <span className="text-[11px] normal-case tracking-normal text-[var(--muted)]">
          Pickup or hand delivery is available in New York City.
        </span>
      </label>

      <label className="grid gap-2 text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
        Describe your design
        <textarea
          name="style"
          required
          rows={5}
          maxLength={2000}
          placeholder="Colors, mood, references, where it will hang…"
          className="field resize-y"
        />
      </label>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={status === "sending"} className="button">
          {status === "sending" ? "Sending…" : "Send commission inquiry"}
        </button>
        <p aria-live="polite" className="text-[12px] leading-relaxed text-[var(--muted)]">
          {status === "error" ? (
            <>
              {error === "not_configured"
                ? "The form isn’t connected yet. Please email "
                : "Something went wrong. Please email "}
              <a
                href={mailto}
                className="underline decoration-[var(--line)] underline-offset-4 hover:text-[var(--ink)]"
              >
                {site.email}
              </a>{" "}
              directly.
            </>
          ) : (
            "No commitment — just a conversation about the piece."
          )}
        </p>
      </div>
    </form>
  );
}
