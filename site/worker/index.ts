import { site } from "../lib/site";
import { priceLabel, works } from "../lib/works";

type Env = {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  RESEND_API_KEY?: string;
  INQUIRY_TO?: string;
  INQUIRY_FROM?: string;
};

type InquiryBody = {
  name?: unknown;
  email?: unknown;
  message?: unknown;
  website?: unknown;
  work?: unknown;
};

const MAX_BODY_BYTES = 20_000;
const MAX_NAME = 100;
const MAX_EMAIL = 200;
const MAX_MESSAGE = 5_000;

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** Headers are single-line; never let a visitor inject new ones. */
const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").trim();

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname !== "/api/inquiry") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
    }

    // The form is same-origin; this blocks casual cross-site use of the endpoint.
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) {
      return json({ error: "forbidden" }, 403);
    }

    if (!request.headers.get("Content-Type")?.includes("application/json")) {
      return json({ error: "unsupported_media_type" }, 415);
    }

    let raw: string;
    try {
      raw = await request.text();
    } catch {
      return json({ error: "invalid_body" }, 400);
    }

    if (raw.length > MAX_BODY_BYTES) {
      return json({ error: "too_large" }, 413);
    }

    let body: InquiryBody;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return json({ error: "invalid_body" }, 400);
      }
      body = parsed as InquiryBody;
    } catch {
      return json({ error: "invalid_body" }, 400);
    }

    // Honeypot: bots fill it in, people never see it. Pretend it worked.
    if (typeof body.website === "string" && body.website.trim()) {
      return json({ ok: true });
    }

    const name = clean(body.name, MAX_NAME);
    const email = clean(body.email, MAX_EMAIL);
    const message = clean(body.message, MAX_MESSAGE);
    const work =
      typeof body.work === "string" ? works.find((item) => item.slug === body.work) : undefined;

    if (!name || !email || !message || !work) {
      return json({ error: "invalid_fields" }, 400);
    }

    if (!isEmail(email)) {
      return json({ error: "invalid_email" }, 400);
    }

    const apiKey = env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      return json({ error: "not_configured" }, 503);
    }

    const to = env.INQUIRY_TO?.trim() || site.email;
    const from = env.INQUIRY_FROM?.trim() || "Katie Morin Website <onboarding@resend.dev>";
    const subject = oneLine(`New inquiry: ${work.title} — ${name}`);
    const availability = priceLabel(work);

    const text = [
      `New inquiry from ${site.name}`,
      "",
      `Work: ${work.title} (${availability})`,
      `Name: ${name}`,
      `Email: ${email}`,
      "",
      message,
      "",
      `Page: ${url.origin}/works/${work.slug}`,
    ].join("\n");

    const html = `
      <h2 style="margin:0 0 16px;font-family:Georgia,serif;">New inquiry: ${escapeHtml(work.title)}</h2>
      <p style="margin:0 0 4px;"><strong>${escapeHtml(name)}</strong> &lt;${escapeHtml(email)}&gt;</p>
      <p style="margin:0 0 20px;color:#666;">${escapeHtml(availability)}</p>
      <p style="white-space:pre-wrap;line-height:1.6;">${escapeHtml(message)}</p>
      <hr style="border:none;border-top:1px solid #ddd;margin:24px 0;" />
      <p style="color:#888;font-size:12px;">Sent from ${escapeHtml(`${url.origin}/works/${work.slug}`)}</p>
    `;

    let response: Response;
    try {
      response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          reply_to: email,
          subject,
          text,
          html,
        }),
      });
    } catch (error) {
      console.error("Could not reach Resend", error);
      return json({ error: "send_failed" }, 502);
    }

    if (!response.ok) {
      console.error("Resend rejected the inquiry", response.status);
      return json({ error: "send_failed" }, 502);
    }

    return json({ ok: true });
  },
};
