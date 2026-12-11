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

const MAX_JSON_BYTES = 20_000;
const MAX_FORM_BYTES = 10 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_NAME = 100;
const MAX_EMAIL = 200;
const MAX_MESSAGE = 5_000;
const MAX_LOCATION = 200;
const MAX_STYLE = 2_000;
const MAX_DIMENSION_IN = 360;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
]);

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

/** Convert an uploaded image to the base64 string Resend expects for attachments. */
const toBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

const safeFilename = (name: string, fallback: string) => {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-80);
  return cleaned || fallback;
};

type Attachment = {
  filename: string;
  /** Base64-encoded file contents. */
  content: string;
};

type Mail = {
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  attachments?: Attachment[];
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
        ...(mail.attachments?.length ? { attachments: mail.attachments } : {}),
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
  attachment: Attachment | null,
  url: URL,
  env: Env,
): Promise<Response> => {
  const name = clean(body.name, MAX_NAME);
  const email = clean(body.email, MAX_EMAIL);
  const type =
    body.type === "light" ? "light" : body.type === "classic" || body.type === "canvas" ? "classic" : "";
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
    width > MAX_DIMENSION_IN ||
    height > MAX_DIMENSION_IN
  ) {
    return Promise.resolve(json({ error: "invalid_dimensions" }, 400));
  }

  const typeLabel = type === "light" ? "Light Painting" : "Classic";
  const dimensions = `${height} × ${width} in`;
  const page = `${url.origin}/commission`;
  const subject = oneLine(`New commission inquiry: ${typeLabel} — ${dimensions}`);

  const lines = [
    `New commission inquiry from ${site.name}`,
    "",
    `Type: ${typeLabel}`,
    `Dimensions (h × w): ${dimensions}`,
    `Shipping / pickup: ${location}`,
    `Name: ${name}`,
    `Email: ${email}`,
    "",
    "Design:",
    style,
  ];

  if (attachment) {
    lines.push("", `Reference image attached: ${attachment.filename}`);
  }

  lines.push("", `Page: ${page}`);
  const text = lines.join("\n");

  const html = `
    <h2 style="margin:0 0 16px;font-family:Georgia,serif;">New commission inquiry</h2>
    <p style="margin:0 0 4px;"><strong>${escapeHtml(name)}</strong> &lt;${escapeHtml(email)}&gt;</p>
    <p style="margin:0 0 20px;color:#666;line-height:1.6;">
      Type: ${escapeHtml(typeLabel)}<br />
      Dimensions (h × w): ${escapeHtml(dimensions)}<br />
      Shipping / pickup: ${escapeHtml(location)}
    </p>
    <p style="white-space:pre-wrap;line-height:1.6;">${escapeHtml(style)}</p>
    ${
      attachment
        ? `<p style="color:#666;font-size:13px;">Reference image attached: ${escapeHtml(attachment.filename)}</p>`
        : ""
    }
    <hr style="border:none;border-top:1px solid #ddd;margin:24px 0;" />
    <p style="color:#888;font-size:12px;">Sent from ${escapeHtml(page)}</p>
  `;

  return sendMail(env, {
    replyTo: email,
    subject,
    text,
    html,
    attachments: attachment ? [attachment] : undefined,
  });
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

    const contentType = request.headers.get("Content-Type") ?? "";

    // Commission inquiries may include a reference image, so they arrive as multipart form data.
    if (route === "/api/commission" && contentType.includes("multipart/form-data")) {
      const length = Number(request.headers.get("Content-Length") ?? 0);
      if (length > MAX_FORM_BYTES) {
        return json({ error: "too_large" }, 413);
      }

      let form: FormData;
      try {
        form = await request.formData();
      } catch {
        return json({ error: "invalid_body" }, 400);
      }

      const body: Record<string, unknown> = {};
      for (const [key, value] of form.entries()) {
        if (typeof value === "string") body[key] = value;
      }

      // Honeypot: bots fill it in, people never see it. Pretend it worked.
      if (typeof body.website === "string" && body.website.trim()) {
        return json({ ok: true });
      }

      let attachment: Attachment | null = null;
      const file = form.get("image");
      if (file instanceof File && file.size > 0) {
        if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
          return json({ error: "invalid_file" }, 400);
        }
        if (file.size > MAX_UPLOAD_BYTES) {
          return json({ error: "file_too_large" }, 413);
        }
        attachment = {
          filename: safeFilename(file.name, "reference-image"),
          content: toBase64(await file.arrayBuffer()),
        };
      }

      return handleCommission(body, attachment, url, env);
    }

    if (!contentType.includes("application/json")) {
      return json({ error: "unsupported_media_type" }, 415);
    }

    let raw: string;
    try {
      raw = await request.text();
    } catch {
      return json({ error: "invalid_body" }, 400);
    }

    if (raw.length > MAX_JSON_BYTES) {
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
      ? handleCommission(body, null, url, env)
      : handleInquiry(body, url, env);
  },
};
