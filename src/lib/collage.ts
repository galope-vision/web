/**
 * The collage: random positions inside a pattern, decided at build time (ADR 0005,
 * docs/spec.md § 7).
 *
 * Images go on cells of the page grid — four columns wide, two on a narrow screen. Each one
 * takes a single cell or, depending on its shape, a double one: two cells tall for a tall image,
 * two wide for a wide one. Which images get the double size and where everything lands is
 * random, and among the arrangements that fit, the one that leaves fewest cells empty wins, so
 * the images fill the grid instead of floating in it. Every image fills its whole area, minus a
 * gutter, cropped from its `focus`. The areas never share a cell, so images never overlap: a
 * random grid, as in the «PROYECTOS» page of the Figma.
 *
 * The grid is not a ruled one, though. Each arrangement draws its own column widths and row
 * heights around the even ones, and every image keeps a different margin on each side, so the
 * gaps come out uneven and the edges of neighbouring images do not quite line up.
 *
 * Everything here is pure and deterministic: the same seed and the same images always give the
 * same layout, so the build, the preview and production cannot disagree, and there is no
 * client-side layout work and no layout shift. An editor who dislikes an arrangement changes
 * "Mezclar collage" (`collageSeed`) in the CMS and sees the next one in the preview.
 */
import type { Focus } from './options';

/** At most this many images; the rest live only in the Fotos and Proceso sections. */
export const MAX_IMAGES = 8;

/**
 * The margin every area keeps on each side, as a share of one cell. Two neighbours are at least
 * twice this apart, which leaves room for the idle drift (±6 px) and the hover (scale 1.03)
 * without either one making an image touch the next.
 */
const GUTTER = 0.04;

/**
 * The most an image's margin on one side may be, as a multiple of `GUTTER`. Each side draws its
 * own between the two, which is what puts the gaps out of line.
 */
const GUTTER_SPREAD = 3.5;

/**
 * How far a column may stray from an even share of the width, and a row from an even share of
 * the height, either way. Kept modest: a track that strays too far crops its images hard.
 */
const COLUMN_SPREAD = 0.25;
const ROW_SPREAD = 0.2;

/** How many draws of column widths to try before keeping even ones. */
const TRACK_ATTEMPTS = 50;

/** How likely a tall or wide image is to get the double size on each try. */
const DOUBLE = 0.6;

/** How many arrangements to try before keeping the one that fills the most cells. */
const ATTEMPTS = 200;

export interface CollageImage {
  /** Width ÷ height. Decides whether the image may take a tall or a wide double cell. */
  aspect: number;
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
 * From 48rem up the collage sits to the right of the info panel, as in the Figma, and the dice
 * is pinned to the middle of the viewport. Where that lands in the collage depends on the
 * width of the screen: in the first column on a narrow one, the second on a wide one (at 1366
 * it covers x = 629–720, which is the second column of a collage starting at 380). Both are
 * kept free in the top row. The logo lives in its own row at the bottom of the shell
 * (src/layouts/Base.astro), below the collage rather than over it.
 *
 * The cell is 1.12 : 1 so that three rows — eight images plus the two reserved cells — fill the
 * room the design gives the collage at 1366 × 768: about 990 × 655 between the panel, the
 * header and the logo.
 */
const WIDE: Pattern = {
  columns: 4,
  cellAspect: 1.12,
  reserve: () => [
    { column: 0, row: 0 },
    { column: 1, row: 0 },
  ],
  /* The two free cells must still reach the middle of the collage, where the dice may be. */
  accepts: (columns) => upTo(columns, 2) >= 0.5,
};

/*
 * A project page with its panel folded away ("Menos info", from 48rem up): the collage spans the
 * whole screen, as in the «menos info» frames of the Figma, and what is left of the panel sits
 * over it. Kept free: the title in the top-left cell, the dice over the middle of the top row
 * (the line between the second and third columns, at any width), and Más Info with VOLVER in
 * the bottom-left cell. The cell is 1.43 : 1 so three rows fill about 1333 × 700, the screen
 * below the nav row at 1366 × 768.
 */
const FULL: Pattern = {
  columns: 4,
  cellAspect: 1.43,
  reserve: (rows) => [
    { column: 0, row: 0 },
    { column: 1, row: 0 },
    { column: 2, row: 0 },
    { column: 0, row: Math.max(rows - 1, 0) },
  ],
  /*
   * The first column keeps at least its even share, for the title and the buttons, and the
   * free top row reaches well past the middle of the screen, where the dice is.
   */
  accepts: (columns) => upTo(columns, 1) >= 0.25 && upTo(columns, 3) >= 0.6,
};

/*
 * The same two, for a project page with a main video above the collage (FeaturedVideo.astro).
 * The video starts below the dice and the title, so the collage's top row is clear of both and
 * keeping it free would only leave a hole under the video. The buttons' corner stays reserved.
 */
const WIDE_OPEN: Pattern = { ...WIDE, reserve: () => [], accepts: undefined };
const FULL_OPEN: Pattern = {
  ...FULL,
  reserve: (rows) => [{ column: 0, row: Math.max(rows - 1, 0) }],
  accepts: (columns) => upTo(columns, 1) >= 0.25,
};

/* Below 48rem the dice sits above the content instead of over it, so nothing is reserved. */
const NARROW: Pattern = {
  columns: 2,
  cellAspect: 1,
  reserve: () => [],
};

const SINGLE: Size = { columns: 1, rows: 1 };

/** The double size an image may take, by shape, or none for a squarish one. */
function doubleOf(aspect: number): Size | undefined {
  if (aspect < 0.9) return { columns: 1, rows: 2 };
  if (aspect > 1.15) return { columns: 2, rows: 1 };
  return undefined;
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
function place(sizes: Size[], pattern: Pattern, rows: number, random: () => number): Footprint[] {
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
    shuffle(origins, random).find(({ column, row }) => {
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
 * Cells to percentages: every image fills its area, minus a margin on each side. The margin is
 * a share of the cell on that side, and with `random` each side draws its own, between
 * `GUTTER` and `GUTTER_SPREAD` times it, so two images are never closer than they were on the
 * even grid but the gaps between them vary.
 */
function toPlacements(footprints: Footprint[], tracks: Tracks, random?: () => number): Placement[] {
  const margin = (): number => GUTTER * (random ? 1 + random() * (GUTTER_SPREAD - 1) : 1);

  return footprints.map(({ index, column, row, columns, rows: tall }) => {
    const left = upTo(tracks.columns, column) * 100;
    const right = upTo(tracks.columns, column + columns) * 100;
    const top = upTo(tracks.rows, row) * 100;
    const bottom = upTo(tracks.rows, row + tall) * 100;
    const firstWidth = (tracks.columns[column] ?? 0) * 100;
    const lastWidth = (tracks.columns[column + columns - 1] ?? 0) * 100;
    const firstHeight = (tracks.rows[row] ?? 0) * 100;
    const lastHeight = (tracks.rows[row + tall - 1] ?? 0) * 100;

    const x = left + margin() * firstWidth;
    const y = top + margin() * firstHeight;
    return {
      index,
      x,
      y,
      width: right - margin() * lastWidth - x,
      height: bottom - margin() * lastHeight - y,
    };
  });
}

/** True when two placements share any area. By construction they never do; this checks it. */
function overlaps(a: Placement, b: Placement): boolean {
  const epsilon = 1e-6;
  return (
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > epsilon &&
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > epsilon
  );
}

function withinLimits(placements: Placement[]): boolean {
  for (let i = 0; i < placements.length; i += 1) {
    for (let j = i + 1; j < placements.length; j += 1) {
      const a = placements[i];
      const b = placements[j];
      if (a && b && overlaps(a, b)) return false;
    }
  }
  return true;
}

/**
 * Just enough rows for every image to have a cell of its own. No spare row: the double sizes
 * are what takes up the room left over, so the grid comes out full rather than gappy.
 */
function rowsFor(count: number, pattern: Pattern): number {
  const reserved = pattern.reserve(0).length;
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
      const double = doubleOf(aspect);
      return double && random() < DOUBLE ? double : SINGLE;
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
 * The covers on the projects list (src/components/ProjectList.astro) are not a collage of
 * separate prints but a pile of them: every project's cover, all of them, overlapping so that
 * no black shows between them, from the top of the column (the height of the dice) to the logo.
 *
 * The box is cut into rows of cells, as many cells as covers; the rows that come up short take
 * wider cells, so the cells tile the box exactly. Each cover is then grown past its cell and
 * nudged off its centre, and the order they are stacked in is shuffled. Grown by more than
 * twice the nudge, a cover always still covers its whole cell, so the box comes out covered
 * whatever the seed; the growth is what makes the neighbours overlap, like prints on a table.
 */

/** How much bigger than its cell a cover is, as a share of the cell. */
const PILE_GROWTH = 0.4;

/** How far off its cell's centre a cover may land, as a share of the cell, either way. */
const PILE_NUDGE = 0.12;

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
  const height = 100 / rows;
  perRow.forEach((inRow, row) => {
    const width = 100 / inRow;
    for (let column = 0; column < inRow; column += 1) {
      cells.push({ x: column * width, y: row * height, width, height });
    }
  });

  const clamp = (value: number, size: number): number => Math.min(Math.max(value, 0), 100 - size);
  const nudge = (): number => (random() * 2 - 1) * PILE_NUDGE;

  return shuffle(
    cells.map((_, index) => index),
    random,
  ).map((cellIndex, index) => {
    const cell = cells[cellIndex] ?? { x: 0, y: 0, width: 100, height: 100 };
    const width = Math.min(cell.width * (1 + PILE_GROWTH), 100);
    const tall = Math.min(cell.height * (1 + PILE_GROWTH), 100);
    const centreX = cell.x + cell.width * (0.5 + nudge());
    const centreY = cell.y + cell.height * (0.5 + nudge());
    return {
      index,
      x: clamp(centreX - width / 2, width),
      y: clamp(centreY - tall / 2, tall),
      width,
      height: tall,
    };
  });
}

/** The pile of covers for the projects list. Every image goes in: there is no maximum. */
export function pile(images: CollageImage[], seed: string): PileLayout {
  const count = images.length;
  if (count === 0) return { wide: [], narrow: [], layers: [], narrowAspect: 1 };

  const random = generator(hash(seed));
  const wide = pileOf(count, WIDE.columns, random);
  const narrow = pileOf(count, NARROW.columns, random);
  const layers = shuffle(
    Array.from({ length: count }, (_, index) => index + 1),
    random,
  );
  const narrowRows = Math.ceil(count / NARROW.columns);

  return { wide, narrow, layers, narrowAspect: (NARROW.columns * NARROW.cellAspect) / narrowRows };
}
