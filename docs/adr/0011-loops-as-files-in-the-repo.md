# 0011 · Short loops as video files in the repository

- Status: Accepted
- Date: 2026-12-08

## Context

Galope wants short moving pieces among a project's photos (docs/plan-medios-mixtos.md). A GIF
weighs five to ten times what the same loop weighs as an MP4 (ADR 0010). Long videos already
live on YouTube or Vimeo. Hosting is static (DonWeb), and previews are on Cloudflare Pages,
which takes at most 25 MiB per file. GitHub rejects files over 100 MB, and the CMS cannot use
Git LFS.

## Decision

- A **Loop** gallery item is an MP4 or WebM next to the project's entry, uploaded from the CMS,
  of **8 MB at most**, with a **required poster** (decided 2026-12-04).
- Taking the poster from the video in the build would need `ffmpeg`, a new dependency also
  in CI, so the editor uploads it.
- `src/lib/loops.ts` imports every such file as a URL, so Vite publishes it under `/_astro/`
  with a hash. The build fails when a named file is missing or too heavy.
- `<video muted loop playsinline preload="none">` shows the poster until the loop is on screen.
  src/scripts/loops.ts plays it only while it is in sight, with the tab visible, without reduced
  motion and unpaused.
- Each loop has its own pause button (WCAG 2.2.2), as GIFs do.

## Consequences

- Every loop stays in the repository's history for good, even after it is deleted. The 8 MB cap
  keeps that in check, and so does the guide, which tells Galope to export short and small.
- Anything long stays on YouTube or Vimeo.
