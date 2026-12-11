# Katie Morin — new site

A one-screen, scrollable gallery wall built with **Next.js 16**, **React Three Fiber** and **Framer Motion**.

The wall opens on the three glow works in the dark: each flickers twice and stays on, one after another. Once all three are lit, their halos bloom on in order. Walk into the paintings and the room lights come up over them. The row repeats endlessly in both directions, so scrolling past either end loops back around; the last painting (Pools) fades out at the seam so the opening only shows the glow works. Walk along it by scrolling, dragging or using the arrow keys. Flick the light switch (or press **L**) and the room goes dark: the paintings fade, and the light works switch on and glow. Click any work to open its page and send an inquiry, or use **Send an inquiry** in the intro to commission a custom piece.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

The forms need the Cloudflare Worker endpoints, so use `npm run preview` to test them locally:

```bash
npm run build    # static pages → out/
npm run preview  # build + serve pages, /api/inquiry and /api/commission in the Workers runtime
npm run deploy   # build + deploy to Cloudflare Workers
```

## The inquiry forms

Each work has a page at `/works/<slug>` with a short form, and `/commission` has a form for custom pieces. Both post to a small Worker in `worker/index.ts` that sends the message through [Resend](https://resend.com): `/api/inquiry` for a specific work and `/api/commission` for a commission. The commission endpoint accepts `multipart/form-data` so the form can attach an optional reference image.

The commission form asks for the piece type (Classic or Light Painting), height and width in inches, a shipping or pickup location, and a description of the design. You can also attach an optional reference image (JPG, PNG, WebP, GIF, AVIF or HEIC, up to 8 MB) and it is delivered with the email. Pickup and hand delivery are available in New York City.

1. Create a Resend account and verify `katie-morin.com`.
2. Create an API key.
3. Store the key as a **secret** (not a plain variable):

```bash
npx wrangler secret put RESEND_API_KEY
```

If you added `RESEND_API_KEY` under `vars` in the Cloudflare dashboard, move it to **Secrets** instead — plain variables are visible in the dashboard and config.

4. Set the addresses (as Worker variables in the Cloudflare dashboard, or in `.dev.vars` locally):

```
CONTACT_TO=katieemorinn@gmail.com
INQUIRY_FROM=Katie Morin Website <website@katie-morin.com>
```

For local previews, copy `.dev.vars.example` to `.dev.vars` and fill it in. `.dev.vars` is gitignored.

`INQUIRY_FROM` must use a domain verified in Resend. `onboarding@resend.dev` only works for testing and only sends to your own Resend account email. If `RESEND_API_KEY` is missing, both forms fall back to a `mailto:` link so the address is still usable.

The endpoints validate the fields, limit body/field sizes, strip header newlines, check the request origin, and use a hidden honeypot. For heavier spam, add Cloudflare Turnstile to the forms and verify the token in the Worker.

### If sending fails

- **503 `not_configured`** — `RESEND_API_KEY` is missing from the deployed Worker.
- **502 `send_failed`** — the Worker reached Resend, but Resend rejected the message. Check **Resend → Logs** for the exact reason. The usual causes are:
  - `INQUIRY_FROM` uses a domain that is not verified (or the Worker is falling back to `onboarding@resend.dev` and `CONTACT_TO` is not the Resend account owner).
  - The API key is invalid, revoked, or belongs to a different Resend account.
  - The API key was pasted with quotes or extra characters.

The Worker now logs Resend’s response body to the Cloudflare logs, so `npx wrangler tail` (or the dashboard’s real-time logs) will show the rejected request.

## Security

The pages are static: no database, no cookies, no analytics, and no third-party requests at runtime. Fonts are bundled, and the only client storage is the light/dark preference in `localStorage`.

The only server-side code is `POST /api/inquiry` and `POST /api/commission`, which hold the Resend key as a Worker secret and never expose it to the browser. They do not read or store submissions beyond forwarding the email.

`public/_headers` adds security headers (CSP, HSTS, `nosniff`, frame denial, referrer and permissions policies) on Cloudflare. Content changes require a new build, so there is no upload or admin surface.

## Deploying to Cloudflare

The site uses **Workers Static Assets** plus one small Worker endpoint (no OpenNext adapter needed):

1. Log in once: `npx wrangler login` (or set `CLOUDFLARE_API_TOKEN` in CI).
2. `npm run deploy` — runs `next build` and then `wrangler deploy`.

`wrangler.jsonc` serves `./out` as assets and runs `worker/index.ts` for `/api/inquiry` and `/api/commission`. For Workers Builds, set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.

### Custom domain
`wrangler.jsonc` already declares `katie-morin.com` and `www.katie-morin.com` as custom domains, so `npm run deploy` attaches them automatically (Cloudflare creates the DNS records and certificate). The zone must be active on the same Cloudflare account.

You can also do it in the dashboard: **Workers & Pages → katie-morin → Settings → Domains & Routes → Add → Custom domain**, then enter `katie-morin.com`. If you don't want `www` serving a duplicate copy, attach only the apex domain and add a Redirect Rule from `www.katie-morin.com/*` to `https://katie-morin.com/$1`.

### Cloudflare Pages alternative
The Worker endpoint would need to become a Pages Function. The simplest path is to stay on Workers.

## How it's put together

```
app/
  layout.tsx          fonts, header, early room-mode script
  page.tsx            renders the gallery
  works/[slug]/       one statically generated page per work
  commission/         the custom-piece inquiry page
  globals.css         the two rooms (light/dark), form fields, utilities
components/
  Gallery.tsx         the intro note + client-only entry (the 3D scene needs the browser)
  GalleryClient.tsx   scroll/drag/keyboard input, overlay, loop + glow/painting light flip
  Scene.tsx           the looping 3D wall: wrapped canvases, glow ignition, camera, click-to-open
  Header.tsx          name and light switch
  LightSwitch.tsx     the switch + L shortcut
  InquiryForm.tsx     the form on each work page
  CommissionForm.tsx  the custom-piece form
  Reveal.tsx          small fade-up wrapper
lib/
  works.ts            the 8 works, prices, availability + wall layout maths
  mode.ts             lights on/off state (persisted, shared by header & scene)
  site.ts             name, tagline, about text, contact email
worker/
  index.ts            POST /api/inquiry and /api/commission → Resend; serves assets otherwise
public/works/         artwork images
```

### The images
- Paintings and light works use `<slug>-art.jpg` as the image on the panel.
- Each light work also uses `<slug>-halo.webp` (light around the panel) and `<slug>-wash.webp` (light spread across the wall).
- Everything is in `public/works/`, so URLs look like `/works/orbit-art.jpg`.

### Changing the works
Edit `lib/works.ts`. `kind` must be `"painting"` or `"light"`; the wall opens with the light works (Golden Hour, Pink Matter and Afterglow, in array order), then places the paintings. `w`/`h` are the artwork crop's pixel dimensions (they set the panel's shape). `heightIn`/`widthIn` are the physical size in inches (height × width), and `medium` is shown on the work page. `price` is a number or `null`, shown only while `SHOW_PRICES` is `true` (it is `false` for now, so every work for sale reads **Inquire**); `forSale: false` shows **Not for sale** and keeps the inquiry form. Add or replace matching images in `public/works/`.

## The old site
The previous Supabase-backed site is preserved in `../sam-site/`.
