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
      {/* The intro sits in the empty wall above and to the left of the first painting. */}
      <div className="gallery-intro pointer-events-none absolute left-[clamp(16px,3vw,40px)] top-[clamp(66px,7vh,88px)] z-20">
        <h1 className="max-w-[15ch] font-serif text-[clamp(30px,5vw,56px)] leading-[0.95] tracking-tight">
          Paintings in color <em className="text-[var(--accent)]">and light.</em>
        </h1>
        <p className="intro-commission mt-2 max-w-[34ch] text-[11px] leading-relaxed text-[var(--ink)]/75 sm:mt-3 sm:text-[13px]">
          Want to commission a custom piece?{" "}
          <Link
            href="/commission"
            className="pointer-events-auto underline decoration-[var(--line)] underline-offset-4 transition hover:text-[var(--ink)]"
          >
            Send an inquiry
          </Link>
          .
        </p>
        <p className="intro-blurb mt-2 max-w-[34ch] text-[12px] leading-relaxed text-[var(--ink)]/75 sm:mt-4 sm:text-[15px]">
          Katie Morin paints in saturated color and light.
          <span className="hidden sm:inline">
            {" "}
            Her work moves between glowing gradient panels, flowing abstract fields and the
            occasional figure.
          </span>
        </p>
        <p className="intro-contact mt-2 text-[9px] uppercase tracking-[0.2em] text-[var(--muted)] sm:mt-4 sm:text-[10px] sm:tracking-[0.22em]">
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
