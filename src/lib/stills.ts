/**
 * The still frame of an animated GIF (docs/plan-medios-mixtos.md § 4.2).
 *
 * Astro publishes a GIF as an animated WebP, and its image API has no way to ask for one frame:
 * its sharp service always opens every frame, and a JPEG or PNG of them comes out as a strip of
 * frames stacked one on top of the other. So the first frame is taken here, with sharp directly
 * (`pages: 1`), and served from `/_stills/`. It is what a visitor who asked for reduced motion
 * sees, and what a paused GIF shows.
 *
 * The file name carries a hash of the GIF, so a GIF replaced under the same name gets a new
 * still and no browser keeps the old one. Pages work the name out with `stillUrl`; the
 * integration in src/integrations/stills.ts writes the files (into `dist/` on a build) and
 * serves them (in `astro dev`), both from the same `stillName`.
 */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import sharp from 'sharp';

export const STILLS_DIR = '_stills';

/**
 * The largest GIF the site takes (decided 2026-12-04, docs/plan-medios-mixtos.md § 4.3). The CMS
 * stops a larger upload; this stops one that reached the repository some other way.
 */
export const GIF_MAX = 10 * 1024 * 1024;

/** Never larger than this on its long side: the viewer's largest animated size. */
export const STILL_MAX = 1600;

/** `foto-3.gif` → `foto-3.<hash of the file>.webp`. */
export function stillName(file: string): string {
  const hash = createHash('sha256')
    .update(new Uint8Array(readFileSync(file)))
    .digest('hex')
    .slice(0, 12);
  return `${basename(file).replace(/\.gif$/i, '')}.${hash}.webp`;
}

/**
 * Where the still of an image is served, or `undefined` when the image is not a GIF.
 *
 * Astro gives every local image a non-enumerable `fsPath`, the file it came from; that is what
 * the hash is taken of, so the name matches the one the integration writes.
 */
export function stillUrl(image: ImageMetadata): string | undefined {
  if (image.format !== 'gif') return undefined;
  const { fsPath } = image as ImageMetadata & { fsPath?: string };
  if (!fsPath) throw new Error(`No source file for the GIF ${image.src}: cannot take its still.`);
  const megabytes = statSync(fsPath).size / 1024 / 1024;
  if (megabytes > GIF_MAX / 1024 / 1024) {
    throw new Error(
      `${fsPath} weighs ${megabytes.toFixed(1)} MB; a GIF can weigh 10 MB at most. ` +
        'Export it as a shorter or smaller GIF, or as an MP4 loop.',
    );
  }
  return `/${STILLS_DIR}/${stillName(fsPath)}`;
}

/** The first frame of a GIF, as a WebP no larger than `STILL_MAX`. */
export async function still(file: string): Promise<Uint8Array> {
  const buffer = await sharp(file, { pages: 1 })
    .resize(STILL_MAX, STILL_MAX, { fit: 'inside', withoutEnlargement: true })
    .webp()
    .toBuffer();
  /* Copied into a plain Uint8Array: sharp's Buffer and Node's own types disagree. */
  return new Uint8Array(buffer);
}
