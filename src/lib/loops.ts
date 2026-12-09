/**
 * The video files of the Loop items (docs/plan-medios-mixtos.md § 6).
 *
 * Astro only publishes a file next to an entry when something imports it, and a loop is named
 * in the entry's frontmatter, not imported. So every MP4 and WebM under the projects is imported
 * here as a URL: Vite copies each one to `/_astro/` with a hash in its name, cached for a year
 * like the rest, and a loop's file name is looked up in that list.
 */
import { statSync } from 'node:fs';
import { join } from 'node:path';

/** The largest loop the site takes (decided 2026-12-04, docs/plan-medios-mixtos.md § 4.3). */
export const LOOP_MAX = 8 * 1024 * 1024;

const FILES = import.meta.glob<string>('/src/content/proyectos/*/*.{mp4,webm,MP4,WEBM}', {
  query: '?url',
  import: 'default',
  eager: true,
});

/**
 * Where the file of a project's loop is served. The build fails, naming the project and the
 * file, when the file is missing or weighs more than `LOOP_MAX`.
 */
export function loopUrl(slug: string, file: string): string {
  const path = `/src/content/proyectos/${slug}/${file}`;
  const url = FILES[path];
  if (!url) {
    throw new Error(`The loop "${file}" of the project "${slug}" is not in its folder (${path}).`);
  }
  const megabytes = statSync(join(process.cwd(), path)).size / 1024 / 1024;
  if (megabytes > LOOP_MAX / 1024 / 1024) {
    throw new Error(
      `The loop "${file}" of "${slug}" weighs ${megabytes.toFixed(1)} MB; a loop can weigh 8 MB ` +
        'at most. Export it shorter, smaller or at a lower bitrate (docs/plan-medios-mixtos.md § 4.2).',
    );
  }
  return url;
}

/** The MIME type of a loop's file, for its `<source>`. */
export function loopType(file: string): string {
  return /\.webm$/i.test(file) ? 'video/webm' : 'video/mp4';
}
