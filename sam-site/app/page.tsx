import Room, { type HangWork } from "@/components/Room";
import { getSettings, getWorks, imageUrl, priceLabel } from "@/lib/data";

export const revalidate = 60;

/** The whole home page is the room: one screen, no scrolling. */
export default async function Home() {
  const [works, s] = await Promise.all([getWorks(), getSettings()]);
  const hang: HangWork[] = works.map((w) => ({
    slug: w.slug,
    title: w.title,
    kind: w.kind,
    src: imageUrl(w.art_path ?? w.image_path),
    w: w.art_width ?? w.width ?? 1,
    h: w.art_height ?? w.height ?? 1,
    year: w.year,
    price: priceLabel(w.price),
  }));
  return <Room works={hang} name={s.artist_name || "Katie Morin"} />;
}
