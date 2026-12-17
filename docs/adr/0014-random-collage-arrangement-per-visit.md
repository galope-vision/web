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
  image, between 1 and 3.5 times the old gutter, so the gaps are uneven and the edges do not
  line up. The draws that would bring an image under the dice, the title or the Más Info and
  VOLVER buttons are rejected. Images still never overlap, and never come closer than on the
  even grid.
- Without JavaScript the first arrangement shows. `collageSeed` still reshuffles: it changes all
  five.

## Consequences

- A few hundred bytes more per collage, and a tiny script per collage.
- The box's aspect can differ between arrangements, so the content under a project's collage
  starts lower or higher from visit to visit. The script runs before the first paint, so it is
  not a layout shift.
- `sizes` takes the widest an image is in any arrangement, so a visit never gets a blurry one.
- The preview cannot show "the" collage of a project any more: reloading shows the others.
