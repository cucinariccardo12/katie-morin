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
  /** Physical size, in feet (width × height). */
  dimensions: string;
  medium: string;
  description: string;
};

const PAINT_MEDIUM = "Flashe paint on canvas";
const LIGHT_MEDIUM =
  "Flashe paint on canvas with a double-layered backing, a diffusion layer and integrated lights, so it can glow and turn on and off.";

/** Paintings first, then the light works (the wall's two halves). */
export const works: Work[] = [
  {
    slug: "orbit",
    title: "Orbit",
    kind: "painting",
    w: 1058,
    h: 1208,
    price: null,
    forSale: false,
    dimensions: "5 × 6 ft",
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
    dimensions: "3 × 4 ft",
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
    dimensions: "5 × 4 ft",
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
    dimensions: "5 × 6 ft",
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
    dimensions: "7 × 3 ft",
    medium: PAINT_MEDIUM,
    description:
      "Deep cobalt pools and pale blue eddies ripple out from a ringed centre, like water seen from above.",
  },
  {
    slug: "glow-i",
    title: "Glow I",
    kind: "light",
    w: 417,
    h: 1130,
    price: 3900,
    forSale: true,
    dimensions: "2 × 5 ft",
    medium: LIGHT_MEDIUM,
    description: "A tall column of warm yellow inside a soft ember-red edge, lit from behind.",
  },
  {
    slug: "glow-ii",
    title: "Glow II",
    kind: "light",
    w: 446,
    h: 1137,
    price: 3400,
    forSale: true,
    dimensions: "2 × 5 ft",
    medium: LIGHT_MEDIUM,
    description: "Ribbons of neon pink and dusty blue move through a tall panel, lit from behind.",
  },
  {
    slug: "glow-iii",
    title: "Glow III",
    kind: "light",
    w: 322,
    h: 753,
    price: 4500,
    forSale: true,
    dimensions: "2 × 5 ft",
    medium: LIGHT_MEDIUM,
    description: "A tall panel that burns from a golden core to magenta and violet at its edges, lit from behind.",
  },
];

export function getWork(slug: string): Work | undefined {
  return works.find((work) => work.slug === slug);
}

export function priceLabel(work: Pick<Work, "price" | "forSale">): string {
  if (!work.forSale) return "Not for sale";
  return work.price ? `$${work.price.toLocaleString("en-US")}` : "Enquire";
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
  minX: number;
  maxX: number;
  /** Point halfway between the last painting and the first light work. */
  door: number;
  firstLight: number;
  firstLightX: number;
};

const PANEL_HEIGHT = 2.1;
const GAP = 0.55;
/** A tighter gap on phones, so the next piece peeks in at the right edge. */
export const MOBILE_GAP = 0.18;

/** Hang the works in one row, at a common height, keeping each artwork's aspect ratio. */
export function buildLayout(gap = GAP): Layout {
  let x = 0;
  const placed: PlacedWork[] = works.map((work, index) => {
    const height = PANEL_HEIGHT;
    const width = (work.w / work.h) * height;
    const piece = { ...work, index, x: x + width / 2, width, height };
    x += width + gap;
    return piece;
  });

  const total = x - gap;
  const shift = total / 2;
  for (const piece of placed) piece.x -= shift;

  const firstLight = placed.findIndex((p) => p.kind === "light");
  const door = (placed[firstLight - 1].x + placed[firstLight].x) / 2;

  return {
    placed,
    total,
    minX: placed[0].x,
    maxX: placed[placed.length - 1].x,
    door,
    firstLight,
    firstLightX: placed[firstLight].x,
  };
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
