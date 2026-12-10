> **Note:** this guide is for the original Supabase-backed site, which is now kept in `sam-site/`.
> The current site in `site/` is a new Next.js + React Three Fiber build with a small Cloudflare Worker inquiry endpoint — see `site/README.md`.

# Katie Morin Art: how to put the site online

This folder contains everything the site needs.

- `site/`: the website code
- `database/setup.sql`: sets up the database with your artworks, text and the contact form
- `images/`: the 27 images the site uses

It takes about 20 minutes. You need two free accounts: **Supabase** (stores your content) and **Vercel** (hosts the site). You also need **Node.js** installed on your computer (download the LTS version from nodejs.org).

---

## 1. Set up Supabase (your content)

1. Go to supabase.com, sign up, and click **New project**. Name it `katie-morin-art`. Save the database password somewhere safe.
2. When the project is ready, open **SQL Editor** in the left sidebar. Open `database/setup.sql` in a text editor, copy everything, paste it in and click **Run**. It should say "Success".
3. Open **Storage** in the left sidebar. You'll see a bucket called `works`. Open it, click **Upload files**, and select all 27 files from the `images` folder. Upload them straight into the bucket, not into a subfolder.
4. Open **Project Settings → API** (on some versions this is under **Data API** or **API Keys**). Copy two things into a note:
   - **Project URL**, which looks like `https://xxxxxxxx.supabase.co`
   - **anon public** key, a long string. If you only see a "publishable" key, use that.

## 2. Put the site on Vercel (hosting)

1. Go to vercel.com and sign up.
2. On your computer, open **Terminal** (Mac) or **PowerShell** (Windows) and go into the `site` folder. Type `cd `, with a space after it, then drag the `site` folder into the window and press Enter.
3. Run:
   ```
   npx vercel link
   ```
   Log in when it asks. Answer **no** to "link to an existing project", accept the suggested name (or type `katiemorinart`), and accept the defaults for everything else.
4. On vercel.com, open the new project and go to **Settings → Environment Variables**. Add these three, ticking all environments:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | the Project URL from step 1.4 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the anon key from step 1.4 |
   | `NEXT_PUBLIC_SITE_URL` | your web address, e.g. `https://katiemorin.com` (if you don't have one yet, use `https://katiemorinart.vercel.app`) |

5. Back in Terminal, run:
   ```
   npx vercel --prod
   ```
   When it finishes, it prints your live link. Open it and check your work shows up.

## 3. Connect your own domain (optional)

In Vercel, open the project and go to **Settings → Domains**. Add your domain, then copy the DNS records Vercel shows you into your domain provider (GoDaddy, Squarespace, etc.). Once it works, set `NEXT_PUBLIC_SITE_URL` to that domain and run `npx vercel --prod` again.

---

## Day to day

- **Edit artworks and text:** in Supabase, go to **Table Editor**. The `works` table has your pieces (title, description, price, status, order). The `settings` table has your name, tagline, About text, contact email and Instagram. Changes appear on the site within a minute, with no redeploy.
- **Add a new work:** upload its image to the `works` bucket in Storage, then add a row in `works` with `image_path` set to the file name.
- **Contact form messages:** these arrive in the `inquiries` table in Supabase, not in your email inbox. Check it regularly.

## Things to update before you share the site

- **About text:** it's still placeholder text. Edit `about` in the `settings` table.
- **Prices:** all the prices are placeholders. Set the real ones in the `price` column of `works` (whole dollars, e.g. `3500`). Leave it empty to hide the price.
- **Contact email and Instagram:** both are blank, so they don't show yet. Fill them in under `settings`. For Instagram, use the full link, e.g. `https://instagram.com/yourname`.
