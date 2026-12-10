const base = process.env.NEXT_PUBLIC_SUPABASE_URL;

/** A file in the public `works` bucket. Safe on the server and in the browser. */
export const imageUrl = (path: string) => `${base}/storage/v1/object/public/works/${path}`;

/** A light work's pre-rendered glow (the light behind it): "halo" sits just around the panel, "wash" spreads across the
 *  wall. Soft images with their own transparent falloff, made from the art itself, named <slug>-halo.webp / -wash.webp. */
export const glowUrl = (slug: string, part: "halo" | "wash") => imageUrl(`${slug}-${part}.webp`);
