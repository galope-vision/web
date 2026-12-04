/**
 * Writes and serves the still frames of the GIFs in the content (src/lib/stills.ts).
 *
 * On a build every GIF under `src/content` gets its still in `dist/_stills/`, whether a page
 * used it or not: there are few of them, and it keeps this from depending on the order pages
 * are rendered in. In `astro dev` the stills are made on request, so a GIF added while the
 * server runs works without a restart.
 */
import { globSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { STILLS_DIR, still, stillName } from '../lib/stills';

/** Every GIF in the content, by the name of its still. */
function gifs(root: string): Map<string, string> {
  const files = globSync('src/content/**/*.{gif,GIF}', { cwd: root }).map((file) =>
    resolve(root, file),
  );
  return new Map(files.map((file) => [stillName(file), file]));
}

export default function stills(): AstroIntegration {
  let root = '';
  return {
    name: 'galope:stills',
    hooks: {
      'astro:config:done': ({ config }) => {
        root = fileURLToPath(config.root);
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use(`/${STILLS_DIR}/`, (request, response, next) => {
          const name = decodeURIComponent((request.url ?? '').replace(/^\/|\?.*$/g, ''));
          const file = gifs(root).get(name);
          if (!file) {
            next();
            return;
          }
          still(file).then(
            (buffer) => {
              response.setHeader('Content-Type', 'image/webp');
              response.end(buffer);
            },
            (error: unknown) => next(error),
          );
        });
      },
      'astro:build:done': async ({ dir, logger }) => {
        const out = join(fileURLToPath(dir), STILLS_DIR);
        const all = gifs(root);
        if (all.size === 0) return;
        await mkdir(out, { recursive: true });
        await Promise.all(
          [...all].map(async ([name, file]) => writeFile(join(out, name), await still(file))),
        );
        logger.info(`${all.size} GIF still frame(s) written to /${STILLS_DIR}/`);
      },
    },
  };
}
