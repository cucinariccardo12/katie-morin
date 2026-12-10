import type { Metadata } from "next";
import "@fontsource-variable/inter-tight";
import "@fontsource/instrument-serif";
import "@fontsource/instrument-serif/400-italic.css";
import "./globals.css";
import Header from "@/components/Header";
import { modeScript } from "@/lib/mode";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL("https://katie-morin.com"),
  title: `${site.name} — Art`,
  description: site.tagline,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-mode="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: modeScript }} />
      </head>
      <body>
        <Header />
        {children}
      </body>
    </html>
  );
}
