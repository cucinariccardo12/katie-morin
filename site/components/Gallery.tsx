"use client";

import dynamic from "next/dynamic";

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
      <GalleryClient />
    </section>
  );
}
