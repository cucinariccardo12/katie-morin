"use client";

import dynamic from "next/dynamic";
import { site } from "@/lib/site";

const GalleryClient = dynamic(() => import("./GalleryClient"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center">
      <p className="font-serif text-lg italic text-[var(--muted)]">lighting the room…</p>
    </div>
  ),
});

export default function Gallery() {
  return (
    <section
      aria-label="The gallery wall. Scroll, drag or use the arrow keys to walk along it."
      className="relative h-dvh w-full overflow-hidden"
    >
      {/* A quiet line above the paintings: the tagline, contact and how to open a work. */}
      <div className="gallery-info pointer-events-none absolute inset-x-0 top-[clamp(74px,11vh,112px)] z-20 px-[clamp(16px,3vw,40px)] text-center">
        <p className="kicker">{site.tagline}</p>
        <p className="mt-1.5 text-[10px] uppercase tracking-[0.22em] text-[var(--muted)]">
          <a
            href={`mailto:${site.email}`}
            className="pointer-events-auto transition hover:text-[var(--ink)]"
          >
            {site.email}
          </a>
          <span className="mx-2 text-[var(--line)]">·</span>
          <span>click a work to inquire</span>
        </p>
      </div>

      <GalleryClient />
    </section>
  );
}
