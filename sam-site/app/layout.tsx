import type { Metadata } from "next";
import "@fontsource-variable/inter-tight";
import "@fontsource/instrument-serif";
import "@fontsource/instrument-serif/400-italic.css";
import "./globals.css";
import Link from "next/link";
import { getSettings } from "@/lib/data";
import { modeScript } from "@/lib/mode";
import LightSwitch from "@/components/LightSwitch";
import RouteFade from "@/components/RouteFade";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const name = s.artist_name || "Katie Morin";
  return {
    title: { default: `${name} — Art`, template: `%s — ${name}` },
    description: s.tagline || "Paintings in color and light.",
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://katiemorinart.vercel.app"),
    // The wall in one picture: paintings with the lights on, the light works glowing with them off.
    openGraph: { title: `${name} — Art`, description: s.tagline, type: "website", images: [{ url: "/og.png", width: 1200, height: 630, alt: `${name}: paintings and light works` }] },
    twitter: { card: "summary_large_image", title: `${name} — Art`, description: s.tagline, images: ["/og.png"] },
  };
}

export const revalidate = 60;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const name = s.artist_name || "Katie Morin";
  return (
    <html lang="en" data-mode="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: modeScript }} />
      </head>
      <body className="min-h-dvh flex flex-col">
        <RouteFade />
        <header className="site-header sticky top-0 z-20 bg-[var(--wall)] transition-colors duration-1000">
          <div className="w-full px-[clamp(16px,2.6vw,40px)] h-16 flex items-center justify-between">
            <Link href="/" className="font-serif text-2xl leading-none tracking-tight">{name}</Link>
            <nav className="flex items-center gap-6 text-sm">
              <Link href="/about" className="hover:opacity-60 transition">About</Link>
              <Link href="/contact" className="hover:opacity-60 transition">Contact</Link>
              {s.instagram ? <a href={s.instagram} target="_blank" rel="noreferrer" className="hover:opacity-60 transition">Instagram</a> : null}
              <LightSwitch />
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
