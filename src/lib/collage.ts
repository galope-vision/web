/**
 * The collage: random positions inside a pattern, decided at build time (ADR 0005,
 * docs/spec.md § 7).
 *
 * Images go on cells of the page grid — four columns wide, two on a narrow screen. Each one
 * takes a single cell or, depending on its shape, a double one: two cells tall for a tall image,
 * two wide for a wide one. Which images get the double size and where everything lands is
 * random, and among the arrangements that fit, the one that leaves fewest cells empty wins, so
 * the images fill the grid instead of floating in it. Every image fills its whole area, minus a
 * gutter, cropped from its `focus`. The areas never share a cell: a random grid, as in the
 * «PROYECTOS» page of the Figma.
 *
 * The grid is not a ruled one, though. Each arrangement draws its own column widths and row
 * heights around the even ones, and every side of every image draws its own margin, so the
 * gaps come out uneven, there is air between the photos and the edges do not line up: prints
 * on a table more than one solid collage. Nothing is kept free
 * under the dice: it sits over the photos, as the nav does.
 *
 * Everything here is pure and deterministic: the same seed and the same images always give the
 * same layout, so the build, the preview and production cannot disagree, and there is no
 * client-side layout work and no layout shift. An editor who dislikes an arrangement changes
 * "Mezclar collage" (`collageSeed`) in the CMS and sees the next one in the preview.
 */
import type { CoverShape, Focus } from './options';

/** At most this many images; the rest live only in the Fotos and Proceso sections. */
export const MAX_IMAGES = 8;

/**
 * The margin an image keeps on each side, as a share of the cell on that side: the even one of
 * the fixed composition, and the most a side may fall short of its cell in an arrangement.
 */
const GUTTER = 0.04;

/**
 * The most an inner side may fall short of its cell, as a share of the cell. Each inner side
 * draws its margin between `GUTTER` and this, so there is always air between two photos and
 * how much varies: it should read as prints laid out on a table, not one solid collage.
 */
const AIR = 0.1;

/**
 * How far a column may stray from an even share of the width, and a row from an even share of
 * the height, either way. Kept modest: a track that strays too far crops its images hard.
 */
const COLUMN_SPREAD = 0.25;
const ROW_SPREAD = 0.2;

/** How many draws of column widths to try before keeping even ones. */
const TRACK_ATTEMPTS = 50;

/** How likely an image is to get its bigger size on each try. */
const DOUBLE = 0.6;

/** How many arrangements to try before keeping the one that fills the most cells. */
const ATTEMPTS = 200;

export interface CollageImage {
  /** Width ÷ height. Decides whether the image may take a tall or a wide double cell. */
  aspect: number;
  /** For a cover on the projects list: the shape the editor chose for it, if any. */
  shape?: CoverShape;
}

/** One image as the component renders it. The algorithm itself only needs the shape. */
export interface CollageItem {
  image: ImageMetadata;
  alt: string;
  focus: Focus;
  /** Where the image leads, if it is a link (the covers on the projects list). */
  href?: string;
  /** The link's accessible name; the image itself stays decorative. */
  label?: string;
  /** For a cover on the projects list: the shape the editor chose for it (`coverShape`). */
  shape?: CoverShape;
  /** Its position in the full-screen viewer (Viewer.astro), on a project page. */
  viewer?: number;
  /**
   * A loop (LoopVideo.astro) rather than a photo: the file's URL and name. `image` is then its
   * poster, which gives the cell its shape and shows until the video plays.
   */
  loop?: { src: string; file: string };
  /**
   * The name of the pause button a GIF or a loop gets, on a project page. Without it the image
   * gets none (the per-project collages of the list, which only show while a row is pointed at).
   */
  pause?: string;
}

/** Where one image ends up, in percentages of the collage box. */
export interface Placement {
  /** Index into the images that were passed in. */
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CollageLayout {
  /** Four columns, used from 48rem up. */
  wide: Placement[];
  /** Two columns, used below 48rem. */
  narrow: Placement[];
  /** Four columns across the whole screen, for a project page in its "Menos info" state. */
  full: Placement[];
  /** Width ÷ height of the collage box, so the page can reserve its height. */
  wideAspect: number;
  narrowAspect: number;
  fullAspect: number;
  /** True when no arrangement placed every image and the fixed composition was used instead. */
  fallback: boolean;
}

interface Cell {
  column: number;
  row: number;
}

interface Size {
  columns: number;
  rows: number;
}

interface Pattern {
  columns: number;
  /** Width ÷ height of one cell. */
  cellAspect: number;
  /** Cells an image may not take, as a function of how many rows the pattern ended up with. */
  reserve: (rows: number) => Cell[];
  /**
   * Cells more than the images need, for the doubles to take, so the collage keeps the height
   * it was drawn for.
   */
  spare: number;
  /**
   * Whether a draw of column widths (shares of 1, left to right) still keeps the reserved
   * places clear of what sits over them. Without it any draw goes.
   */
  accepts?: (columns: number[]) => boolean;
}

/** The share of the width the first `count` columns take. */
function upTo(columns: number[], count: number): number {
  return columns.slice(0, count).reduce((total, width) => total + width, 0);
}

/*
 * From 48rem up the collage sits to the right of the info panel, as in the Figma. The dice is
 * pinned to the middle of the viewport, over the photos: nothing is kept free under it, or it
 * left a black hole in the top row. The logo lives in its own row at the bottom of the shell
 * (src/layouts/Base.astro), below the collage rather than over it.
 *
 * The cell is 1.12 : 1 so that three rows fill the room the design gives the collage at
 * 1366 × 768: about 990 × 655 between the panel, the header and the logo. Eight images take
 * three rows thanks to two spare cells, which the doubles fill.
 */
const WIDE: Pattern = {
  columns: 4,
  cellAspect: 1.12,
  reserve: () => [],
  spare: 2,
};

/*
 * A project page with its panel folded away ("Menos info", from 48rem up): the collage spans the
 * screen, as in the «menos info» frames of the Figma, except for a lane down the left side that
 * the pinned title, Más Info and VOLVER keep for themselves all the way down the page
 * (ProjectDetail.astro), so no photo ever passes under them. The dice sits over the photos. The
 * cell is 1.25 : 1 so three rows fill about 1170 × 700, the screen right of the lane and below
 * the nav row at 1366 × 768.
 */
const FULL: Pattern = {
  columns: 4,
  cellAspect: 1.25,
  reserve: () => [],
  spare: 2,
};

/*
 * The same two, for a project page with a main video above the collage (FeaturedVideo.astro).
 * The video starts below the dice and the title, so the collage's top row is clear of both and
 * keeping it free would only leave a hole under the video. The buttons' corner stays reserved.
 */
const WIDE_OPEN: Pattern = { ...WIDE, spare: 0 };
const FULL_OPEN: Pattern = { ...FULL, spare: 0 };

/* Below 48rem the dice sits above the content instead of over it, so nothing is reserved. */
const NARROW: Pattern = {
  columns: 2,
  cellAspect: 1,
  reserve: () => [],
  spare: 0,
};

const SINGLE: Size = { columns: 1, rows: 1 };

/**
 * The bigger size an image may take, by shape: two cells tall, two wide, or, for a squarish
 * one, two by two.
 */
function doubleOf(aspect: number): Size {
  if (aspect < 0.9) return { columns: 1, rows: 2 };
  if (aspect > 1.15) return { columns: 2, rows: 1 };
  return { columns: 2, rows: 2 };
}

/** FNV-1a, so that a slug and a number become one number to seed the generator with. */
function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

/** mulberry32: small, fast, and good enough for deciding where a photograph goes. */
function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const a = result[index];
    const b = result[other];
    if (a !== undefined && b !== undefined) {
      result[index] = b;
      result[other] = a;
    }
  }
  return result;
}

interface Footprint extends Cell, Size {
  index: number;
}

/**
 * Puts every image on free cells, or gives up. Origins are tried in a shuffled order, so the
 * same images land somewhere else with every seed; a footprint may not leave the pattern, cover
 * a reserved cell or touch one already taken. Double sizes go first, while there is room for
 * them.
 */
function place(
  sizes: Size[],
  pattern: Pattern,
  rows: number,
  random: () => number,
  /* Fill from the top left instead, which packs a grid full of doubles that chance misses. */
  inOrder = false,
): Footprint[] {
  const taken = new Set<string>();
  const key = (column: number, row: number): string => `${column},${row}`;

  for (const cell of pattern.reserve(rows)) taken.add(key(cell.column, cell.row));

  const origins: Cell[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < pattern.columns; column += 1) origins.push({ column, row });
  }

  const order = sizes
    .map((size, index) => ({ size, index }))
    .sort((a, b) => b.size.columns * b.size.rows - a.size.columns * a.size.rows);

  const placed: Footprint[] = [];
  let free = rows * pattern.columns - taken.size;

  const spotFor = (size: Size): Cell | undefined =>
    (inOrder ? origins : shuffle(origins, random)).find(({ column, row }) => {
      if (column + size.columns > pattern.columns || row + size.rows > rows) return false;
      for (let dx = 0; dx < size.columns; dx += 1) {
        for (let dy = 0; dy < size.rows; dy += 1) {
          if (taken.has(key(column + dx, row + dy))) return false;
        }
      }
      return true;
    });

  for (const [position, { size: wanted, index }] of order.entries()) {
    /*
     * A double size only goes in if it leaves a cell for every image still to come and finds
     * room; otherwise the image takes a single cell, so an arrangement never fails for having
     * been too generous early on.
     */
    const left = order.length - position - 1;
    const roomy = free - wanted.columns * wanted.rows >= left;
    const doubleSpot = roomy && wanted !== SINGLE ? spotFor(wanted) : undefined;
    const size = doubleSpot ? wanted : SINGLE;
    const spot = doubleSpot ?? spotFor(SINGLE);

    if (!spot) return [];
    free -= size.columns * size.rows;

    for (let dx = 0; dx < size.columns; dx += 1) {
      for (let dy = 0; dy < size.rows; dy += 1) {
        taken.add(key(spot.column + dx, spot.row + dy));
      }
    }
    placed.push({ ...spot, ...size, index });
  }

  return placed;
}

/** The range a margin is drawn from, on an inner side and on a side on the box's edge. */
interface Margins {
  inner?: [number, number];
  outer?: [number, number];
}

/** Where each column or row starts and how wide it is, as shares of the box. */
interface Tracks {
  columns: number[];
  rows: number[];
}

/** `count` shares of 1, each within `spread` of an even one. */
function uneven(count: number, spread: number, random: () => number): number[] {
  const raw = Array.from({ length: count }, () => 1 + (random() * 2 - 1) * spread);
  const total = raw.reduce((sum, value) => sum + value, 0);
  return raw.map((value) => value / total);
}

/** Column widths and row heights for one arrangement, or even ones when no draw is accepted. */
function tracksFor(pattern: Pattern, rows: number, random: () => number): Tracks {
  const even = Array<number>(pattern.columns).fill(1 / pattern.columns);
  let columns = even;
  for (let attempt = 0; attempt < TRACK_ATTEMPTS; attempt += 1) {
    const drawn = uneven(pattern.columns, COLUMN_SPREAD, random);
    if (!pattern.accepts || pattern.accepts(drawn)) {
      columns = drawn;
      break;
    }
  }
  return { columns, rows: uneven(rows, ROW_SPREAD, random) };
}

function evenTracks(pattern: Pattern, rows: number): Tracks {
  return {
    columns: Array<number>(pattern.columns).fill(1 / pattern.columns),
    rows: Array<number>(rows).fill(1 / rows),
  };
}

/**
 * Cells to percentages: every image fills its area, minus a margin on each side. The margin
 * is a share of the cell on that side. With `random`, each inner side draws its own, from
 * `GUTTER` to `AIR`, and each side on the edge of the collage from flush to `GUTTER`, so the
 * photos never touch and the collage still reaches its edges. Without it, every side keeps
 * `GUTTER`. The pile of covers passes ranges of its own, which may be negative: past the cell.
 */
function toPlacements(
  footprints: Footprint[],
  tracks: Tracks,
  random?: () => number,
  { inner = [GUTTER, AIR], outer = [0, GUTTER] }: Margins = {},
): Placement[] {
  const margin = (onEdge: boolean): number => {
    if (!random) return GUTTER;
    const [least, most] = onEdge ? outer : inner;
    return least + random() * (most - least);
  };
  const lastColumn = tracks.columns.length;
  const lastRow = tracks.rows.length;

  return footprints.map(({ index, column, row, columns, rows: tall }) => {
    const left = upTo(tracks.columns, column) * 100;
    const right = upTo(tracks.columns, column + columns) * 100;
    const top = upTo(tracks.rows, row) * 100;
    const bottom = upTo(tracks.rows, row + tall) * 100;
    const firstWidth = (tracks.columns[column] ?? 0) * 100;
    const lastWidth = (tracks.columns[column + columns - 1] ?? 0) * 100;
    const firstHeight = (tracks.rows[row] ?? 0) * 100;
    const lastHeight = (tracks.rows[row + tall - 1] ?? 0) * 100;

    const x = left + margin(column === 0) * firstWidth;
    const y = top + margin(row === 0) * firstHeight;
    return {
      index,
      x,
      y,
      width: right - margin(column + columns === lastColumn) * lastWidth - x,
      height: bottom - margin(row + tall === lastRow) * lastHeight - y,
    };
  });
}

/** True when every image is inside the box and has a size. */
function withinLimits(placements: Placement[]): boolean {
  const epsilon = 1e-6;
  return placements.every(
    ({ x, y, width, height }) =>
      width > 0 &&
      height > 0 &&
      x >= -epsilon &&
      y >= -epsilon &&
      x + width <= 100 + epsilon &&
      y + height <= 100 + epsilon,
  );
}

/**
 * Just enough rows for every image to have a cell of its own, plus the pattern's spare cells.
 * No spare row: the bigger sizes are what takes up the room left over, so the grid comes out
 * full rather than gappy.
 */
function rowsFor(count: number, pattern: Pattern): number {
  const reserved = pattern.reserve(0).length + pattern.spare;
  return Math.max(1, Math.ceil((count + reserved) / pattern.columns));
}

/**
 * The fixed composition, used when no arrangement places every image. Single cells, in the
 * order the images came in — it is the thing that must never look broken, not the thing that
 * must look exciting.
 *
 * PROVISIONAL: the spec calls for the fixed composition from Figma. This stands in for it until
 * that composition is available, and it satisfies every limit by construction.
 */
function fixed(count: number, pattern: Pattern): { placements: Placement[]; rows: number } {
  const rows = rowsFor(count, pattern);
  const footprints = place(Array<Size>(count).fill(SINGLE), pattern, rows, generator(0));

  if (footprints.length === 0) {
    /* Even single cells did not fit: fall back to plain stacked rows. */
    const cellHeight = 100 / Math.max(count, 1);
    return {
      rows: Math.max(count, 1),
      placements: Array.from({ length: count }, (_, index) => ({
        index,
        x: 0,
        y: index * cellHeight,
        width: 100,
        height: cellHeight,
      })),
    };
  }

  return { rows, placements: toPlacements(footprints, evenTracks(pattern, rows)) };
}

interface Attempt {
  placements: Placement[];
  rows: number;
  fallback: boolean;
}

/**
 * Tries random choices of double sizes and positions and keeps the arrangement that covers the
 * most cells, stopping early once one covers them all.
 */
function layOut(aspects: number[], pattern: Pattern, seed: number): Attempt {
  const rows = rowsFor(aspects.length, pattern);
  const free = rows * pattern.columns - pattern.reserve(rows).length;
  const random = generator(seed);

  let best: { footprints: Footprint[]; cells: number } | undefined;

  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const sizes = aspects.map((aspect) => {
      return random() < DOUBLE ? doubleOf(aspect) : SINGLE;
    });

    const footprints = place(sizes, pattern, rows, random);
    if (footprints.length === 0) continue;

    const cells = footprints.reduce((total, { columns, rows: tall }) => total + columns * tall, 0);
    if (!best || cells > best.cells) best = { footprints, cells };
    if (cells >= free) break;
  }

  if (best) {
    /* A generator of its own, so the tracks do not change which arrangement the seed picks. */
    const shape = generator(seed ^ 0x9e3779b9);
    const placements = toPlacements(best.footprints, tracksFor(pattern, rows, shape), shape);
    if (withinLimits(placements)) return { placements, rows, fallback: false };
  }

  const { placements, rows: fixedRows } = fixed(aspects.length, pattern);
  return { placements, rows: fixedRows, fallback: true };
}

/**
 * The collage for one set of images.
 *
 * `seed` is the slug plus the entry's `collageSeed`, so the same project always gets the same
 * arrangement and an editor can ask for another one by changing the number. `openTop` is for a
 * collage with something above it that already keeps the dice and the title clear.
 */
export function collage(
  images: CollageImage[],
  seed: string,
  { openTop = false }: { openTop?: boolean } = {},
): CollageLayout {
  const aspects = images.slice(0, MAX_IMAGES).map((image) => image.aspect);

  if (aspects.length === 0) {
    return {
      wide: [],
      narrow: [],
      full: [],
      wideAspect: 1,
      narrowAspect: 1,
      fullAspect: 1,
      fallback: false,
    };
  }

  const start = hash(seed);
  const wide = layOut(aspects, openTop ? WIDE_OPEN : WIDE, start);
  const narrow = layOut(aspects, NARROW, start);
  const full = layOut(aspects, openTop ? FULL_OPEN : FULL, start);

  return {
    wide: wide.placements,
    narrow: narrow.placements,
    full: full.placements,
    wideAspect: (WIDE.columns * WIDE.cellAspect) / wide.rows,
    narrowAspect: (NARROW.columns * NARROW.cellAspect) / narrow.rows,
    fullAspect: (FULL.columns * FULL.cellAspect) / full.rows,
    fallback: wide.fallback || narrow.fallback || full.fallback,
  };
}

/*
 * A collage comes in a handful of arrangements, and each visit to the page shows one of them at
 * random (src/components/Collage.astro), so a project looks a little different every time it
 * is opened. They are all still decided here, at build time: the visitor's browser only picks
 * one, and the build, the preview and production all offer the same set.
 */

/** How many arrangements each collage offers. */
export const LAYOUT_VARIANTS = 5;

/** A cheap fingerprint of an arrangement, to keep two identical ones out of the same set. */
function signature(layout: CollageLayout): string {
  return [layout.wide, layout.narrow, layout.full]
    .map((placements) =>
      placements.map(({ index, x, y, width, height }) =>
        [index, x, y, width, height].map((value) => value.toFixed(2)).join(':'),
      ),
    )
    .join('|');
}

/**
 * The arrangements of one collage. The first is the one the seed alone gives — what a visitor
 * with no JavaScript sees, and the same one `collage()` returns — and the others come from the
 * seed with a counter after it. A set of few images may not have five different arrangements
 * in it; then it offers fewer rather than the same one twice.
 */
export function collageVariants(
  images: CollageImage[],
  seed: string,
  options: { openTop?: boolean } = {},
): CollageLayout[] {
  const first = collage(images, seed, options);
  const variants = [first];
  const seen = new Set([signature(first)]);

  for (
    let attempt = 1;
    variants.length < LAYOUT_VARIANTS && attempt < LAYOUT_VARIANTS * 4;
    attempt += 1
  ) {
    const variant = collage(images, `${seed}~${attempt}`, options);
    const key = signature(variant);
    if (seen.has(key)) continue;
    seen.add(key);
    variants.push(variant);
  }

  return variants;
}

/*
 * The covers on the projects list (src/components/ProjectList.astro): every project's cover, all
 * of them, from the top of the column (the height of the dice) to the logo.
 *
 * The box is cut into rows of cells, as many cells as covers; the rows that come up short take
 * wider cells, so the cells tile the box exactly. Each side of each cover then draws its own
 * edge, a little past its cell or a little short of it, so some covers overlap their
 * neighbours a bit and others leave some air, and no edges line up: a loose pile of prints
 * that still fills the column. Unlike a project's collage, here they may overlap.
 */

/**
 * How far an inner side of a cover lands from its cell's edge, as a share of the cell: negative
 * is past it, over the neighbour, positive is short of it, leaving air.
 */
const PILE_AIR: [number, number] = [-0.08, 0.06];

/**
 * How far a cover's cell may stray from an even share of its row, and a row from an even share
 * of the height, either way. Wider than a project's collage, so the covers come in visibly
 * different shapes: some tall, some wide, some square.
 */
const PILE_COLUMN_SPREAD = 0.35;
const PILE_ROW_SPREAD = 0.3;

/** The most a cover falls short of the box on one of its outer sides, as a share of its cell. */
const PILE_EDGE = 0.03;

export interface PileLayout {
  /** Four columns, used from 48rem up. */
  wide: Placement[];
  /** Two columns, used below 48rem. */
  narrow: Placement[];
  /** Stacking order of each image, by index: 1 is at the bottom of the pile. */
  layers: number[];
  /** Width ÷ height of the two-column box; the wide one takes the height of its column. */
  narrowAspect: number;
}

function pileOf(count: number, columns: number, random: () => number): Placement[] {
  const rows = Math.max(1, Math.ceil(count / columns));
  /* Which rows come up short, and by how many: spread at random, one cell each. */
  const perRow = Array<number>(rows).fill(columns);
  const short = shuffle(
    Array.from({ length: rows }, (_, row) => row),
    random,
  ).slice(0, rows * columns - count);
  for (const row of short) perRow[row] = (perRow[row] ?? columns) - 1;

  const cells: { x: number; y: number; width: number; height: number }[] = [];
  const heights = uneven(rows, PILE_ROW_SPREAD, random);
  let top = 0;
  perRow.forEach((inRow, row) => {
    const height = (heights[row] ?? 1 / rows) * 100;
    const widths = uneven(inRow, PILE_COLUMN_SPREAD, random);
    let left = 0;
    for (const share of widths) {
      cells.push({ x: left, y: top, width: share * 100, height });
      left += share * 100;
    }
    top += height;
  });

  const lastRow = rows - 1;
  const margin = (outer: boolean): number => {
    const [least, most] = outer ? [0, PILE_EDGE] : PILE_AIR;
    return least + random() * (most - least);
  };

  /* Which cover lands in which cell: shuffled, so the list's order does not show. */
  const owners = shuffle(
    cells.map((_, index) => index),
    random,
  );

  let row = 0;
  let before = 0;
  const placements = cells.map((cell, index) => {
    /* Which row this cell is in, and whether it is the first or last of it. */
    while (index >= before + (perRow[row] ?? columns)) {
      before += perRow[row] ?? columns;
      row += 1;
    }
    const first = index === before;
    const last = index === before + (perRow[row] ?? columns) - 1;

    const x = cell.x + margin(first) * cell.width;
    const y = cell.y + margin(row === 0) * cell.height;
    return {
      index,
      x,
      y,
      width: cell.x + cell.width - margin(last) * cell.width - x,
      height: cell.y + cell.height - margin(row === lastRow) * cell.height - y,
    };
  });
  return placements.map((placement, cell) => ({ ...placement, index: owners[cell] ?? cell }));
}

/**
 * From 48rem up the covers go on a grid of their own, with as many columns as keep its cells
 * about square in the column (fewer for a short catalogue, more when many covers take two
 * cells). A cover takes one cell,
 * which comes out about square, two rows (upright) or two columns (wide). The editor picks
 * that shape per project in the CMS (`coverShape`); the covers left on «Al azar» get whatever
 * fills the grid, about a third of them a double size, upright more often than wide. Placed like
 * a project's collage (`place()`), and then given the pile's loose edges. A set that does not
 * fit falls back to the plain rows of `pileOf()`.
 */
const PILE_COLUMNS = 7;

/** Width ÷ height of the column the covers fill, at 1366 × 768: about 950 × 664. */
const PILE_BOX_ASPECT = 1.43;

/** About this share of the covers left to chance take a double size. */
const PILE_DOUBLE = 0.35;

/** How likely a cover left to chance that grows is to grow upright rather than wide. */
const PILE_UPRIGHT = 0.65;

const TALL: Size = { columns: 1, rows: 2 };
const BROAD: Size = { columns: 2, rows: 1 };

/** How many columns a grid of about `cells` cells gets so that the cells come out square. */
function pileColumns(cells: number): number {
  return Math.max(2, Math.min(PILE_COLUMNS, Math.round(Math.sqrt(cells * PILE_BOX_ASPECT))));
}

const SHAPE_SIZE: Record<Exclude<CoverShape, 'auto'>, Size> = {
  vertical: TALL,
  square: SINGLE,
  horizontal: BROAD,
};

function pileGrid(shapes: CoverShape[], random: () => number): Placement[] {
  const count = shapes.length;
  const chosen = shapes.map((shape) => (shape === 'auto' ? undefined : SHAPE_SIZE[shape]));
  const fixedCells = chosen.reduce(
    (total, size) => total + (size ? size.columns * size.rows : 0),
    0,
  );
  const free = chosen.filter((size) => !size).length;
  const columns = pileColumns(fixedCells + free * (1 + PILE_DOUBLE));
  const pattern: Pattern = { columns, cellAspect: 1, reserve: () => [], spare: 0 };

  /*
   * Enough rows for every cover and about a third of the free ones grown, then as few as still
   * let the free covers fill what is left: each of them can take one cell or two.
   */
  let rows = Math.max(2, Math.ceil((fixedCells + free * (1 + PILE_DOUBLE)) / columns));
  while (
    rows > 2 &&
    rows * columns - fixedCells > free * 2 &&
    (rows - 1) * columns >= fixedCells + free
  )
    rows -= 1;
  while (rows * columns - fixedCells < free) rows += 1;

  /*
   * The shapes the editor chose may not fit the rows worked out above (two-row covers need
   * rows in pairs), so up to two more rows are tried before giving up on the grid.
   */
  let best: { footprints: Footprint[]; cells: number; rows: number } | undefined;
  for (let extra = 0; extra <= 2 && !best; extra += 1) {
    const height = rows + extra;
    const grow = Math.min(free, Math.max(0, height * columns - fixedCells - free));
    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const growing = new Set(
        shuffle(
          chosen.flatMap((size, index) => (size ? [] : [index])),
          random,
        ).slice(0, grow),
      );
      const sizes = chosen.map(
        (size, index) =>
          size ?? (growing.has(index) ? (random() < PILE_UPRIGHT ? TALL : BROAD) : SINGLE),
      );
      const footprints = place(sizes, pattern, height, random, attempt % 2 === 1);
      if (footprints.length !== count) continue;
      /* A cover the editor gave a shape must keep it; `place()` shrinks one it finds no room for. */
      const kept = footprints.every(({ index, columns: wide, rows: tall }) => {
        const wanted = chosen[index];
        return !wanted || (wanted.columns === wide && wanted.rows === tall);
      });
      if (!kept) continue;
      const cells = footprints.reduce(
        (total, { columns: wide, rows: tall }) => total + wide * tall,
        0,
      );
      if (!best || cells > best.cells) best = { footprints, cells, rows: height };
      if (cells === height * columns) break;
    }
  }

  if (!best) return pileOf(count, WIDE.columns, random);
  const tracks = {
    columns: uneven(columns, COLUMN_SPREAD, random),
    rows: uneven(best.rows, ROW_SPREAD, random),
  };
  return toPlacements(best.footprints, tracks, random, {
    inner: PILE_AIR,
    outer: [0, PILE_EDGE],
  });
}

/** The pile of covers for the projects list. Every image goes in: there is no maximum. */
export function pile(images: CollageImage[], seed: string): PileLayout {
  const count = images.length;
  if (count === 0) return { wide: [], narrow: [], layers: [], narrowAspect: 1 };

  const random = generator(hash(seed));
  const wide = pileGrid(
    images.map((image) => image.shape ?? 'auto'),
    random,
  );
  const narrow = pileOf(count, NARROW.columns, random);
  const layers = shuffle(
    Array.from({ length: count }, (_, index) => index + 1),
    random,
  );
  const narrowRows = Math.ceil(count / NARROW.columns);

  return { wide, narrow, layers, narrowAspect: (NARROW.columns * NARROW.cellAspect) / narrowRows };
}

/**
 * The arrangements of the pile, one of which each visit shows, as with a project's collage: the
 * seed's, then the seed with a counter after it. They keep the first one's stacking order.
 */
export function pileVariants(images: CollageImage[], seed: string): PileLayout[] {
  const first = pile(images, seed);
  const others = Array.from({ length: LAYOUT_VARIANTS - 1 }, (_, attempt) => ({
    ...pile(images, `${seed}~${attempt + 1}`),
    layers: first.layers,
  }));
  return images.length === 0 ? [first] : [first, ...others];
}
