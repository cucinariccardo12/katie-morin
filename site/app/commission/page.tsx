import type { Metadata } from "next";
import Link from "next/link";
import CommissionForm from "@/components/CommissionForm";
import LightsOn from "@/components/LightsOn";
import Reveal from "@/components/Reveal";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `Commission a piece — ${site.name}`,
  description:
    "Commission a custom painting or light work from Katie Morin. Tell her the size, delivery location and the style you have in mind.",
};

export default function CommissionPage() {
  return (
    <main className="relative min-h-dvh px-[clamp(16px,4vw,64px)] pb-24 pt-24 sm:pt-28">
      <LightsOn />
      <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-16">
        <Reveal>
          <p className="kicker">commissions</p>
          <h1 className="mt-3 font-serif text-[clamp(44px,7vw,84px)] leading-[0.92] tracking-tight">
            A piece made <em className="text-[var(--accent)]">for you.</em>
          </h1>
          <p className="mt-5 max-w-prose text-[16px] leading-relaxed text-[var(--ink)]/80">
            Tell Katie what you have in mind — a painting, a glowing light work, or something in
            between. She’ll reply by email with ideas, timing and a quote.
          </p>
          <p className="mt-4 max-w-prose text-[14px] leading-relaxed text-[var(--muted)]">
            Each piece is priced to order based on size and detail. As a rough guide, commissions
            range from about $800 to $6,400.
          </p>
          <p className="mt-4 max-w-prose text-[14px] leading-relaxed text-[var(--muted)]">
            Pickup or hand delivery is available in New York City. For other locations, include the
            delivery city and we’ll work out shipping.
          </p>
          <p className="mt-4 max-w-prose text-[14px] leading-relaxed text-[var(--muted)]">
            Light works are on canvas with a double-layered backing, a diffusion layer and
            integrated lights, so the finished piece can glow and turn on and off.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-[var(--muted)] transition hover:text-[var(--ink)]"
          >
            <span aria-hidden="true">←</span> Back to the wall
          </Link>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="rounded-3xl border border-[var(--line)] bg-[color-mix(in_oklab,var(--ink),transparent_97%)] p-6 sm:p-8">
            <h2 className="font-serif text-[clamp(26px,3vw,38px)] leading-none">
              Tell me about the piece.
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--muted)]">
              A few details are enough to start.
            </p>
            <CommissionForm />
          </div>
        </Reveal>
      </div>
    </main>
  );
}
