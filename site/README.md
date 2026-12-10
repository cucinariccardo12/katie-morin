# Katie Morin — new site

A one-screen, scrollable gallery wall built with **Next.js 16**, **React Three Fiber** and **Framer Motion**.

The wall is one continuous row of paintings, then a breath, then the light works. Walk along it by scrolling, dragging or using the arrow keys. Flick the light switch (or press **L**) and the room goes dark: the paintings fade, and the light works switch on and glow.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

```bash
npm run build   # static build → out/
npm run preview # serve the build locally in the Workers runtime
npm run deploy  # build + deploy to Cloudflare Workers
```

No environment variables or database are needed — all content is in the repo.

## Deploying to Cloudflare

This is a fully static site, so it uses **Workers Static Assets** (no OpenNext adapter needed):

1. Log in once: `npx wrangler login` (or set `CLOUDFLARE_API_TOKEN` in CI).
2. `npm run deploy` — runs `next build` and then `wrangler deploy`.

`wrangler.jsonc` points at `./out`, so the Worker only serves files. For Workers Builds, set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.

### Cloudflare Pages alternative
If you prefer Pages: build command `npm run build`, output directory `out`, then
`npx wrangler pages deploy out --project-name katie-morin-art`.

## How it's put together

```
app/
  layout.tsx          fonts, header, early light-mode script
  page.tsx            renders the gallery
  globals.css         the two rooms (light/dark) + small utilities
components/
  Gallery.tsx         client-only entry (the 3D scene needs the browser)
  GalleryClient.tsx   scroll/drag/keyboard input, overlay, doorway light flip
  Scene.tsx           the 3D wall: panels, frames, glow, camera
  Header.tsx          name, Info button, light switch
  LightSwitch.tsx     the switch + L shortcut
  InfoModal.tsx       about/contact overlay
lib/
  works.ts            the 9 works + wall layout maths
  mode.ts             lights on/off state (persisted, shared by header & scene)
  site.ts             name, tagline, about text, contact
public/works/         the 27 images from the original site
```

### The images
- Paintings and light works use `<slug>-art.jpg` as the image on the panel.
- Each light work also uses `<slug>-halo.webp` (light around the panel) and `<slug>-wash.webp` (light spread across the wall).
- Everything is in `public/works/`, so URLs look like `/works/orbit-art.jpg`.

### Changing the works
Edit `lib/works.ts`. `kind` must be `"painting"` or `"light"`; the wall places all paintings first, then all light works. `w`/`h` are the artwork's pixel dimensions (they set the panel's shape). Add the matching images to `public/works/`.

## Deploying
The site is fully static and needs no server-side env. It deploys to Cloudflare Workers Static Assets out of the box (`npm run deploy`), and can also go on Pages, Vercel or any static host.

## The old site
The previous Supabase-backed site is preserved in `../sam-site/`.
