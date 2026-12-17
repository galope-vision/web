# 0014 · A random collage arrangement on each visit

- Status: Accepted
- Date: 2026-12-17

## Context

With one arrangement per project (ADR 0005), a project's collage looks the same on every visit.
Galope asked for the collages to change: four or five layouts per project, one of them on each
visit (decided 2026-12-17, over rotating while the page is open and over hand-drawn templates).

## Decision

- The build still computes everything (`collageVariants()` in `src/lib/collage.ts`): five
  arrangements per collage, from the seed and from the seed plus a counter, identical ones
  dropped. It applies to the project page and to each project's collage on the projects list;
  the pile of covers keeps its one.
- The HTML carries the first arrangement as CSS custom properties, as before, and the others
  as compact JSON in `data-layouts`. An inline script right after the collage picks one with
  `Math.random()` and writes its numbers over the first, before the images' entrance, so
  nothing visibly jumps. A per-project collage of the list is cloned from a `<template>`, and
  its script runs when it is put into the page.
- Each arrangement also draws its own grid (decided 2026-12-17): column widths within 25 % of
  an even share and row heights within 20 %, and a margin of its own on each side of every
  image, 4–10 % of the cell (0–4 % on the collage's own edges), so the gaps are uneven, the
  edges do not line up and there is air between the photos. For a day the images overlapped a
  little; Galope found it read as one solid collage and asked for air instead.
- Nothing is kept free under the dice any more: it sits over
  the photos, so the top row has no black hole (decided the same day). Squarish images may
  take 2×2 cells and two spare cells keep eight images on three rows, so the photos stay big
  and the collage fills its height. In «Menos info» the pinned title,
  Más Info and VOLVER get a lane of their own down the left side of the whole page
  (`--size-less-lane`), instead of free cells in the first screen of the collage, which only
  kept them clear until the page scrolled. Hovering a photo dims the others with a black veil,
  as on the pile of covers, rather than with opacity.
- Without JavaScript the first arrangement shows. `collageSeed` still reshuffles: it changes all
  five.

## Consequences

- A few hundred bytes more per collage, and a tiny script per collage.
- The box's aspect can differ between arrangements, so the content under a project's collage
  starts lower or higher from visit to visit. The script runs before the first paint, so it is
  not a layout shift.
- `sizes` takes the widest an image is in any arrangement, so a visit never gets a blurry one.
- The preview cannot show "the" collage of a project any more: reloading shows the others.
