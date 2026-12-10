import InquiryForm from "@/components/InquiryForm";
import { getSettings, getWork } from "@/lib/data";

export const revalidate = 60;
export const metadata = { title: "Contact" };

/** The end of the wall: a big hello on the left, the note on the right. */
export default async function Contact({ searchParams }: { searchParams: Promise<{ work?: string }> }) {
  const { work } = await searchParams;
  const [s, w] = await Promise.all([getSettings(), work ? getWork(work) : Promise.resolve(null)]);
  return (
    <section className="fullpage wallpage noscroll">
      <div className="page-grid">
        <div className="self-center fade-in">
          <p className="kicker">contact</p>
          <h1 className="font-serif text-[clamp(56px,9vw,160px)] leading-[0.86] tracking-tight mt-5">
            Say <em className="text-[var(--accent)]">hello.</em>
          </h1>
          <p className="mt-8 max-w-md text-[15px] leading-relaxed text-[var(--ink)]/80">
            For available works, commissions and studio visits. Katie replies to every note herself.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {s.contact_email ? <a href={`mailto:${s.contact_email}`} className="pill">{s.contact_email}</a> : null}
            {s.instagram ? <a href={s.instagram} target="_blank" rel="noreferrer" className="pill">instagram</a> : null}
          </div>
        </div>
        <div className="self-center w-full max-w-xl justify-self-end fade-in" style={{ animationDelay: "150ms" }}>
          <div className="note-card">
            <InquiryForm workSlug={w?.slug} workTitle={w?.title} />
          </div>
        </div>
      </div>
    </section>
  );
}
