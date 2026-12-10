import { site } from "../lib/site";
import { priceLabel, works } from "../lib/works";

type Env = {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  RESEND_API_KEY?: string;
  /** Where inquiries are sent. `INQUIRY_TO` is kept as a fallback for older setups. */
  CONTACT_TO?: string;
  INQUIRY_TO?: string;
  INQUIRY_FROM?: string;
};

const MAX_BODY_BYTES = 20_000;
const MAX_NAME = 100;
const MAX_EMAIL = 200;
const MAX_MESSAGE = 5_000;
const MAX_LOCATION = 200;
const MAX_STYLE = 2_000;
const MAX_DIMENSION_FT = 30;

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

type Mail = {
  replyTo: string;
  subject: string;
  text: string;
  html: string;
};

const sendMail = async (env: Env, mail: Mail): Promise<Response> => {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return json({ error: "not_configured" }, 503);
  }

  const to = env.CONTACT_TO?.trim() || env.INQUIRY_TO?.trim() || site.email;
  const from = env.INQUIRY_FROM?.trim() || "Katie Morin Website <onboarding@resend.dev>";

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
        reply_to: mail.replyTo,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      }),
    });
  } catch (error) {
    console.error("Could not reach Resend", error);
    return json({ error: "send_failed" }, 502);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error(
      `Resend rejected the inquiry (${response.status}) from "${from}": ${detail.slice(0, 1000)}`,
    );
    return json({ error: "send_failed" }, 502);
  }

  return json({ ok: true });
};

const handleInquiry = (body: Record<string, unknown>, url: URL, env: Env): Promise<Response> => {
  const name = clean(body.name, MAX_NAME);
  const email = clean(body.email, MAX_EMAIL);
  const message = clean(body.message, MAX_MESSAGE);
  const work =
    typeof body.work === "string" ? works.find((item) => item.slug === body.work) : undefined;

  if (!name || !email || !message || !work) {
    return Promise.resolve(json({ error: "invalid_fields" }, 400));
  }

  if (!isEmail(email)) {
    return Promise.resolve(json({ error: "invalid_email" }, 400));
  }

  const availability = priceLabel(work);
  const page = `${url.origin}/works/${work.slug}`;
  const subject = oneLine(`New inquiry: ${work.title} — ${name}`);

  const text = [
    `New inquiry from ${site.name}`,
    "",
    `Work: ${work.title} (${availability})`,
    `Name: ${name}`,
    `Email: ${email}`,
    "",
    message,
    "",
    `Page: ${page}`,
  ].join("\n");

  const html = `
    <h2 style="margin:0 0 16px;font-family:Georgia,serif;">New inquiry: ${escapeHtml(work.title)}</h2>
    <p style="margin:0 0 4px;"><strong>${escapeHtml(name)}</strong> &lt;${escapeHtml(email)}&gt;</p>
    <p style="margin:0 0 20px;color:#666;">${escapeHtml(availability)}</p>
    <p style="white-space:pre-wrap;line-height:1.6;">${escapeHtml(message)}</p>
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0;" />
    <p style="color:#888;font-size:12px;">Sent from ${escapeHtml(page)}</p>
  `;

  return sendMail(env, { replyTo: email, subject, text, html });
};

const handleCommission = (
  body: Record<string, unknown>,
  url: URL,
  env: Env,
): Promise<Response> => {
  const name = clean(body.name, MAX_NAME);
  const email = clean(body.email, MAX_EMAIL);
  const type = body.type === "light" ? "light" : body.type === "canvas" ? "canvas" : "";
  const width = Number(body.width);
  const height = Number(body.height);
  const location = clean(body.location, MAX_LOCATION);
  const style = clean(body.style, MAX_STYLE);

  if (!name || !email || !type || !location || !style) {
    return Promise.resolve(json({ error: "invalid_fields" }, 400));
  }

  if (!isEmail(email)) {
    return Promise.resolve(json({ error: "invalid_email" }, 400));
  }

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 1 ||
    height < 1 ||
    width > MAX_DIMENSION_FT ||
    height > MAX_DIMENSION_FT
  ) {
    return Promise.resolve(json({ error: "invalid_dimensions" }, 400));
  }

  const typeLabel = type === "light" ? "Light painting" : "Canvas";
  const dimensions = `${width} × ${height} ft`;
  const page = `${url.origin}/commission`;
  const subject = oneLine(`New commission inquiry: ${typeLabel} — ${dimensions}`);

  const text = [
    `New commission inquiry from ${site.name}`,
    "",
    `Type: ${typeLabel}`,
    `Dimensions: ${dimensions}`,
    `Delivery / pickup: ${location}`,
    `Name: ${name}`,
    `Email: ${email}`,
    "",
    "Style / idea:",
    style,
    "",
    `Page: ${page}`,
  ].join("\n");

  const html = `
    <h2 style="margin:0 0 16px;font-family:Georgia,serif;">New commission inquiry</h2>
    <p style="margin:0 0 4px;"><strong>${escapeHtml(name)}</strong> &lt;${escapeHtml(email)}&gt;</p>
    <p style="margin:0 0 20px;color:#666;line-height:1.6;">
      Type: ${escapeHtml(typeLabel)}<br />
      Dimensions: ${escapeHtml(dimensions)}<br />
      Delivery / pickup: ${escapeHtml(location)}
    </p>
    <p style="white-space:pre-wrap;line-height:1.6;">${escapeHtml(style)}</p>
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0;" />
    <p style="color:#888;font-size:12px;">Sent from ${escapeHtml(page)}</p>
  `;

  return sendMail(env, { replyTo: email, subject, text, html });
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const route = url.pathname;

    if (route !== "/api/inquiry" && route !== "/api/commission") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return json({ error: "method_not_allowed" }, 405, { Allow: "POST" });
    }

    // The forms are same-origin; this blocks casual cross-site use of the endpoint.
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

    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return json({ error: "invalid_body" }, 400);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "invalid_body" }, 400);
    }

    // Honeypot: bots fill it in, people never see it. Pretend it worked.
    if (typeof body.website === "string" && body.website.trim()) {
      return json({ ok: true });
    }

    return route === "/api/commission"
      ? handleCommission(body, url, env)
      : handleInquiry(body, url, env);
  },
};
