import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import InquiryForm from "@/components/InquiryForm";
import Reveal from "@/components/Reveal";
import { site } from "@/lib/site";
import { getWork, priceLabel, works } from "@/lib/works";

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams() {
  return works.map((work) => ({ slug: work.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const work = getWork(slug);
  if (!work) return {};

  return {
    title: `${work.title} — ${site.name}`,
    description: work.description,
    openGraph: {
      title: `${work.title} — ${site.name}`,
      description: work.description,
      images: [{ url: `/works/${work.slug}-art.jpg`, alt: work.title }],
    },
  };
}

export default async function WorkPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const work = getWork(slug);
  if (!work) notFound();

  return (
    <main className="relative min-h-dvh px-[clamp(16px,4vw,64px)] pb-24 pt-24 sm:pt-28">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start lg:gap-16">
        <Reveal className="lg:sticky lg:top-28">
          <div className="flex items-center justify-center rounded-sm bg-[color-mix(in_oklab,var(--ink),transparent_94%)] p-4 sm:p-8">
            <img
              src={`/works/${work.slug}-art.jpg`}
              alt={work.title}
              width={work.w}
              height={work.h}
              className="max-h-[72dvh] w-auto max-w-full object-contain shadow-[0_24px_60px_-28px_rgba(0,0,0,0.45)]"
            />
          </div>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-[var(--muted)] transition hover:text-[var(--ink)]"
          >
            <span aria-hidden="true">←</span> Back to the wall
          </Link>
        </Reveal>

        <Reveal delay={0.08}>
          <p className="kicker">{work.kind === "light" ? "light work" : "painting"}</p>
          <h1 className="mt-3 font-serif text-[clamp(44px,7vw,84px)] leading-[0.92] tracking-tight">
            {work.title}
          </h1>
          <p className="mt-4 text-[12px] uppercase tracking-[0.18em] text-[var(--muted)]">
            {priceLabel(work)}
          </p>
          <p className="mt-6 max-w-prose text-[16px] leading-relaxed text-[var(--ink)]/80">
            {work.description}
          </p>

          <dl className="mt-5 space-y-1.5 text-[13px] leading-relaxed">
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
                Dimensions
              </dt>
              <dd className="text-[var(--ink)]/75">{work.dimensions}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
                Medium
              </dt>
              <dd className="text-[var(--ink)]/75">{work.medium}</dd>
            </div>
          </dl>

          <div className="mt-8 border-t border-[var(--line)] pt-8">
            <p className="kicker">inquire</p>
            <h2 className="mt-2 font-serif text-[clamp(26px,3vw,38px)] leading-none">
              Ask about this work.
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--muted)]">
              Send a quick note and Katie will reply directly.
            </p>
            <InquiryForm work={work} />
          </div>
        </Reveal>
      </div>
    </main>
  );
}
