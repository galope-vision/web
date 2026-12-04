/**
 * An animated GIF as the pages show it (docs/plan-medios-mixtos.md § 4.2): one animated WebP,
 * in a single width, and its still frame (src/lib/stills.ts).
 *
 * A single width, not the two to four a photo gets: each one is a whole animation, so every
 * extra width multiplies the weight on the server and the time of the build, for a gain a GIF
 * hardly shows. Kept apart from src/lib/stills.ts, which the build's own integration imports
 * and which therefore cannot reach `astro:assets`.
 */
import { getImage } from 'astro:assets';
import { stillUrl } from './stills';

export interface Gif {
  /** The animated WebP. */
  src: string;
  /** Its first frame. It also names the GIF, so pausing one pauses every copy of it. */
  still: string;
}

/** `undefined` for anything but a GIF. `width` is the widest the GIF is shown at. */
export async function gif(image: ImageMetadata, width: number): Promise<Gif | undefined> {
  const still = stillUrl(image);
  if (!still) return undefined;
  const animated = await getImage({
    src: image,
    width: Math.min(width, image.width),
    format: 'webp',
  });
  return { src: animated.src, still };
}
