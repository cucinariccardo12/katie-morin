import Link from "next/link";
import type { CSSProperties } from "react";
import PullNext from "@/components/PullNext";
import { getSettings, getWorks, imageUrl } from "@/lib/data";
import { glowUrl } from "@/lib/img";

export const revalidate = 60;
export const metadata = { title: "About" };

/** The next stretch of the same wall: her words on the left, one piece hung on the right (a painting with the lights
 *  on, a light work with them off). Keep scrolling and Contact opens. */
export default async function About() {
  const [s, works] = await Promise.all([getSettings(), getWorks()]);
  const pick = (slugs: string[], kind: "painting" | "light") => {
    const chosen = slugs.map((sl) => works.find((w) => w.slug === sl)).filter((w): w is NonNullable<typeof w> => !!w);
    return chosen.length ? chosen : works.filter((w) => w.kind === kind).slice(0, 3);
  };
  const paintings = pick(["spritz", "orbit", "drift"], "painting");
  const lights = pick(["glow-iii", "glow-i", "glow-iv"], "light");
  const heights = ["h-[44vh]", "h-[54vh]", "h-[40vh]"];
  const paras = (s.about || "").split(/\n\s*\n/).filter(Boolean);
  const [lead, ...rest] = paras;

  return (
    <section className="fullpage wallpage noscroll">
      <div className="page-grid">
        <div className="self-center fade-in">
          <p className="kicker">about</p>
          <h1 className="font-serif text-[clamp(40px,5.4vw,92px)] leading-[0.95] tracking-tight mt-5 max-w-[14ch]">
            Paintings in color <em className="text-[var(--accent)]">and light.</em>
          </h1>
          <div className="mt-8 grid gap-4 max-w-md text-[15px] leading-relaxed text-[var(--ink)]/80">
            {lead ? <p>{lead}</p> : null}
            {rest.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/" className="pill">see the works</Link>
            <Link href="/contact" className="pill pill-accent">get in touch</Link>
          </div>
        </div>
        <div className="hung-wrap fade-in" style={{ animationDelay: "150ms" }}>
          <div className="salon salon-paintings">
            {paintings.map((w, k) => (
              <Link key={w.slug} href={`/works/${w.slug}`} className={`hung ${heights[k % 3]}`} style={{ "--i": k } as CSSProperties}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl(w.art_path ?? w.image_path)} alt={w.title} />
              </Link>
            ))}
          </div>
          <div className="salon salon-lights">
            {lights.map((w, k) => (
              <Link
                key={w.slug}
                href={`/works/${w.slug}`}
                className={`hung sl ${heights[(k + 1) % 3]}`}
                style={{ "--i": k, "--halo": `url(${glowUrl(w.slug, "halo")})`, "--wash": `url(${glowUrl(w.slug, "wash")})` } as CSSProperties}
              >
                <span className="wash" />
                <span className="halo" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl(w.art_path ?? w.image_path)} alt={w.title} />
              </Link>
            ))}
          </div>
        </div>
      </div>
      <PullNext href="/contact" />
    </section>
  );
}
