export type WorkKind = "painting" | "light";

export type Work = {
  slug: string;
  title: string;
  kind: WorkKind;
  /** Artwork crop dimensions, used to keep the aspect ratio on the wall. */
  w: number;
  h: number;
  price: number | null;
  forSale: boolean;
  /** Physical size in inches, height first. */
  heightIn: number;
  widthIn: number;
  medium: string;
  description: string;
};

const PAINT_MEDIUM = "Canvas";
const LIGHT_MEDIUM =
  "Canvas with a double-layered backing, a diffusion layer and integrated lights, so it can glow and turn on and off.";

/**
 * The glow works open the wall, then the paintings follow (the wall's two halves).
 * The list repeats endlessly, so the last painting wraps back around to Golden Hour.
 */
export const works: Work[] = [
  {
    slug: "glow-i",
    title: "Golden Hour",
    kind: "light",
    w: 417,
    h: 1130,
    price: 3900,
    forSale: true,
    heightIn: 60,
    widthIn: 22,
    medium: LIGHT_MEDIUM,
    description: "A tall column of warm yellow inside a soft ember-red edge, lit from behind.",
  },
  {
    slug: "glow-ii",
    title: "Pink Matter",
    kind: "light",
    w: 446,
    h: 1137,
    price: 3400,
    forSale: true,
    heightIn: 60,
    widthIn: 24,
    medium: LIGHT_MEDIUM,
    description: "Ribbons of neon pink and dusty blue move through a tall panel, lit from behind.",
  },
  {
    slug: "glow-iii",
    title: "Afterglow",
    kind: "light",
    w: 322,
    h: 753,
    price: 4500,
    forSale: true,
    heightIn: 48,
    widthIn: 20,
    medium: LIGHT_MEDIUM,
    description: "A tall panel that burns from a golden core to magenta and violet at its edges, lit from behind.",
  },
  {
    slug: "orbit",
    title: "Orbit",
    kind: "painting",
    w: 1058,
    h: 1208,
    price: null,
    forSale: false,
    heightIn: 64,
    widthIn: 54,
    medium: PAINT_MEDIUM,
    description:
      "Loops and drips of oxblood, tangerine and lilac circle each other across a pale ground, held together by one dark vertical line.",
  },
  {
    slug: "spritz",
    title: "Spritz",
    kind: "painting",
    w: 943,
    h: 1137,
    price: null,
    forSale: false,
    heightIn: 44,
    widthIn: 36,
    medium: PAINT_MEDIUM,
    description:
      "A towering spritz, a blossom tree in full pink and two small figures, painted with a playful sense of scale.",
  },
  {
    slug: "tide",
    title: "Tide",
    kind: "painting",
    w: 667,
    h: 484,
    price: 4200,
    forSale: true,
    heightIn: 44,
    widthIn: 60,
    medium: PAINT_MEDIUM,
    description:
      "Long blue currents drift across a white field, loose and calm, like a tide line on wet sand.",
  },
  {
    slug: "drift",
    title: "Drift",
    kind: "painting",
    w: 1008,
    h: 1127,
    price: 5700,
    forSale: true,
    heightIn: 64,
    widthIn: 56,
    medium: PAINT_MEDIUM,
    description:
      "Thousands of fine lines in apricot, rose and powder blue swirl into a soft, shimmering field.",
  },
  {
    slug: "pools",
    title: "Pools",
    kind: "painting",
    w: 775,
    h: 385,
    price: 6400,
    forSale: true,
    heightIn: 42,
    widthIn: 84,
    medium: PAINT_MEDIUM,
    description:
      "Deep cobalt pools and pale blue eddies ripple out from a ringed centre, like water seen from above.",
  },
];

export function getWork(slug: string): Work | undefined {
  return works.find((work) => work.slug === slug);
}

/** Prices are hidden for now: every work for sale reads "Inquire". Set to true to show them. */
export const SHOW_PRICES = false;

export function priceLabel(work: Pick<Work, "price" | "forSale">): string {
  if (!work.forSale) return "Not for sale";
  return SHOW_PRICES && work.price ? `$${work.price.toLocaleString("en-US")}` : "Inquire";
}

/** Size in inches, height × width. */
export function dimensionsLabel(work: Pick<Work, "heightIn" | "widthIn">): string {
  return `${work.heightIn} × ${work.widthIn} in`;
}

export type PlacedWork = Work & {
  index: number;
  /** Centre of the piece, in world units. The row is centred on x = 0. */
  x: number;
  width: number;
  height: number;
};

export type Layout = {
  placed: PlacedWork[];
  total: number;
  gap: number;
  /** Distance after which the whole row repeats, including the seam gap. */
  period: number;
  minX: number;
  maxX: number;
  /** First painting (Orbit), where the room lights come up. */
  firstPainting: number;
  firstPaintingX: number;
  /** Centre of the glow trio, where the wall opens. */
  glowX: number;
  /** Midpoint between the last glow and the first painting. */
  dawn: number;
  /** Midpoint between the last painting and the next copy's first glow (the loop seam). */
  dusk: number;
};

const PANEL_HEIGHT = 2.1;
const GAP = 0.55;
/** Tighter spacing between the three glow works, so the opening trio reads as one cluster. */
export const GLOW_GAP = 0.32;
/** A tighter gap on phones, so the next piece peeks in at the right edge. */
export const MOBILE_GAP = 0.18;

/** Hang the works in one row, at a common height, keeping each artwork's aspect ratio. */
export function buildLayout(gap = GAP, glowGap = GLOW_GAP): Layout {
  let x = 0;
  const placed: PlacedWork[] = works.map((work, index) => {
    const height = PANEL_HEIGHT;
    const width = (work.w / work.h) * height;
    const piece = { ...work, index, x: x + width / 2, width, height };
    // The three glow works sit closer together than the paintings that follow them.
    x += width + (index < 2 ? glowGap : gap);
    return piece;
  });

  const total = x - gap;
  const shift = total / 2;
  for (const piece of placed) piece.x -= shift;

  const minX = placed[0].x;
  const maxX = placed[placed.length - 1].x;
  const period = total + gap;

  const firstPainting = placed.findIndex((p) => p.kind === "painting");
  const lastGlow = placed[firstPainting - 1];
  const first = placed[0];
  const last = placed[placed.length - 1];
  const glowX = (first.x - first.width / 2 + lastGlow.x + lastGlow.width / 2) / 2;
  // Doorways sit in the gaps between works, not under the works themselves.
  const dawn =
    (lastGlow.x + lastGlow.width / 2 + placed[firstPainting].x - placed[firstPainting].width / 2) /
    2;
  // The seam: the midpoint of the gap between the last painting and the next copy of Golden Hour.
  const dusk = (last.x + last.width / 2 + (first.x + period - first.width / 2)) / 2;

  return {
    placed,
    total,
    gap,
    period,
    minX,
    maxX,
    firstPainting,
    firstPaintingX: placed[firstPainting].x,
    glowX,
    dawn,
    dusk,
  };
}

/** Fold an unbounded wall position back into one copy of the row. */
export function wrapX(x: number, layout: Pick<Layout, "minX" | "period">): number {
  const d = (x - layout.minX) % layout.period;
  return layout.minX + (d < 0 ? d + layout.period : d);
}

/** How far around the loop a position is, measured from the opening (Golden Hour). */
export function loopPhase(x: number, layout: Pick<Layout, "minX" | "period">): number {
  return wrapX(x, layout) - layout.minX;
}

/** Shortest signed distance from `from` to `to`, following the loop. */
export function loopDelta(
  from: number,
  to: number,
  layout: Pick<Layout, "minX" | "period">,
): number {
  const d = (to - from) % layout.period;
  const wrapped = d < 0 ? d + layout.period : d;
  return wrapped > layout.period / 2 ? wrapped - layout.period : wrapped;
}

/**
 * The last work (Pools) sits right where the loop folds back into the glow room. Fade it out as
 * the camera crosses the seam so only the glows are on screen at the opening; walking back left
 * through the seam brings it in again.
 */
export function lastPieceOpacity(phase: number, layout: Layout): number {
  const dawnPhase = layout.dawn - layout.minX;
  const duskPhase = layout.dusk - layout.minX;
  if (phase < dawnPhase) return 0;
  if (phase <= duskPhase) return 1;
  const span = Math.max(0.001, layout.period - duskPhase);
  const t = Math.min(1, Math.max(0, (phase - duskPhase) / span));
  return 1 - t * t * (3 - 2 * t);
}

/** Point on the wall the camera is walking to. */
export type Pos = {
  x: number;
  target: number;
  /** Set when the wall itself flipped the lights, so the mode effect does not jump. */
  auto: boolean;
  /** True while a switch-driven walk is in progress, so the doorway does not flip the lights back. */
  gliding: boolean;
  /** Ignore a work click just after a drag. */
  suppressUntil: number;
};
