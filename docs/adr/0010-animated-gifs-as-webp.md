# 0010 · Animated GIFs as WebP, with a still frame from sharp

- Status: Accepted
- Date: 2026-12-04

## Context

Galope wants GIFs among a project's photos (docs/plan-medios-mixtos.md). Astro takes a GIF as
an image and its sharp service opens every frame, so a WebP output stays animated. Two things
it cannot do:

- Give the first frame alone. Asking it for JPEG or PNG gives a strip of all the frames stacked
  up. Reduced motion and a pause button (WCAG 2.2.2) both need a still image.
- Keep the weight down. Every `srcset` width is a whole animation.

## Decision

- A GIF is a Foto like any other, up to 10 MB. The CMS stops a larger upload and the build
  fails on one.
- Pages show it as **one animated WebP, in a single width** (src/lib/gif.ts), not the two to
  four widths a photo gets.
- Its **first frame** is taken with sharp directly (`pages: 1`). Pages use a content-hashed
  name (src/lib/stills.ts), and an integration writes the files to `dist/_stills/`, or serves
  them in `astro dev` (src/integrations/stills.ts).
- `sharp` becomes a declared dependency. It was already installed, because Astro brings it, so
  it adds no weight.
- With `prefers-reduced-motion: reduce`, a `<picture>` source picks the still, with no script.
  The pause button in the sections points every copy of the GIF at the still.

## Consequences

- `cover`, thumbnails and posters still refuse GIFs, so nothing ever asks for a JPEG or PNG of
  one.
- The 10 MB limit, and the plan's Loop type (MP4), cover what a GIF should not be: anything
  long or large.
