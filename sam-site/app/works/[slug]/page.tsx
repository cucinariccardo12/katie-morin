import Link from "next/link";
import { notFound } from "next/navigation";
import InquiryForm from "@/components/InquiryForm";
import WorkViewer, { type View } from "@/components/WorkViewer";
import { getWork, getWorks, imageUrl, priceLabel, statusLabel } from "@/lib/data";
import { glowUrl } from "@/lib/img";

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getWorks()).map((w) => ({ slug: w.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const w = await getWork((await params).slug);
  return w ? { title: w.title, openGraph: { images: [imageUrl(w.art_path ?? w.image_path)] } } : {};
}

/** One screen, no scrolling: thumbnails on the left of the image, the title and price as plain text beneath it. */
export default async function WorkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [w, all] = await Promise.all([getWork(slug), getWorks()]);
  if (!w) notFound();
  const i = all.findIndex((x) => x.slug === w.slug);
  const prev = all[(i - 1 + all.length) % all.length];
  const next = all[(i + 1) % all.length];
  const light = w.kind === "light";

  const paths = [w.art_path ?? w.image_path, w.room_path, w.image_path].filter((p): p is string => !!p);
  const views: View[] = [...new Set(paths)].map((p, k) => ({
    src: imageUrl(p),
    alt: k === 0 ? w.title : `${w.title}, ${light ? "lit, in the room" : "in the room"}`,
    art: p === w.art_path,
  }));

  const details = [w.medium, w.dimensions, w.year].filter(Boolean);

  return (
    <section className="fullpage noscroll work-page">
      <div className="work-grid">
        <WorkViewer views={views} light={light} halo={glowUrl(w.slug, "halo")} />
        <aside className="work-side fade-in">
          <p className="kicker">{light ? "light work" : "painting"}</p>
          <h1 className="font-serif text-[clamp(38px,3.8vw,64px)] leading-[0.95] tracking-tight mt-1">{w.title}</h1>
          <p className="mt-3 text-[15px]">{w.status === "available" && w.price ? priceLabel(w.price) : statusLabel[w.status]}</p>
          {details.length ? <p className="mt-1 text-[13px] text-[var(--muted)]">{details.join(" · ")}</p> : null}
          {w.description ? <p className="mt-5 text-[15px] leading-relaxed text-[var(--ink)]/80 line-clamp-5">{w.description}</p> : null}
          <div className="mt-6">
            <InquiryForm workSlug={w.slug} workTitle={w.title} compact />
          </div>
          <nav className="mt-6 flex justify-between gap-4 text-[13px] text-[var(--muted)]">
            <Link href={`/works/${prev.slug}`} className="hover:text-[var(--ink)]">← {prev.title}</Link>
            <Link href={`/works/${next.slug}`} className="hover:text-[var(--ink)]">{next.title} →</Link>
          </nav>
        </aside>
      </div>
    </section>
  );
}
