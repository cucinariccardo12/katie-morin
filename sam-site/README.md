# Katie Morin Art

Portfolio site. Next.js 16 + Tailwind 4. Content lives in Supabase: tables `works`, `settings`, `inquiries`; images in the public `works` storage bucket. Pages revalidate every 60s, so edits in Supabase show up within a minute.

Needs three environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`.

Run locally: `npm install`, then `npm run dev`.
