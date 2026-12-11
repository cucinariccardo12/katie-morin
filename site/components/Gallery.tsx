"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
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
      {/* The intro sits in the empty wall above and to the left of the opening glow works. */}
      <div className="gallery-intro pointer-events-none absolute left-[var(--page-x)] top-[clamp(66px,7vh,88px)] z-20">
        <h1 className="max-w-[15ch] font-serif text-[clamp(30px,5vw,56px)] leading-[0.95] tracking-tight">
          Paintings in color <em className="text-[var(--accent)]">and light.</em>
        </h1>
        <p className="intro-blurb mt-2 max-w-[26ch] text-[12px] leading-relaxed text-[var(--ink)]/75 sm:mt-4 sm:text-[15px]">
          <span className="sm:hidden">Double-layered paintings and abstract large works.</span>
          <span className="hidden sm:inline">
            Katie Morin paints on canvas. Her unique double-layered paintings light up and glow,
            moving between saturated abstract fields and the occasional figure.
          </span>
        </p>
        <div className="intro-commission mt-2 flex flex-wrap items-center gap-x-2 gap-y-2 sm:mt-4">
          <span className="text-[11px] leading-relaxed text-[var(--ink)]/75 sm:text-[13px]">
            Want to commission a custom piece?
          </span>
          <Link
            href="/commission"
            className="pointer-events-auto inline-flex items-center rounded-full bg-[var(--accent)] px-3 py-1.5 text-[9px] font-medium uppercase tracking-[0.14em] text-[#2c1a23] transition hover:opacity-90 sm:px-3.5 sm:text-[10px]"
          >
            Send an inquiry
          </Link>
        </div>
        <p className="intro-contact mt-2 text-[9px] uppercase tracking-[0.2em] text-[var(--muted)] sm:mt-4 sm:text-[10px] sm:tracking-[0.22em]">
          <a
            href={`mailto:${site.email}`}
            className="pointer-events-auto transition hover:text-[var(--ink)]"
          >
            {site.email}
          </a>
          <span className="intro-contact-dot mx-2 text-[var(--line)]">·</span>
          <span className="intro-contact-hint">click a work to inquire</span>
        </p>
      </div>

      <GalleryClient />
    </section>
  );
}
