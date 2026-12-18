# CLAUDE.md — GALOPE website

Context file for Claude Code sessions. Read it fully before doing anything.
The full spec (in Spanish) lives in `docs/spec.md`. If this file and the spec disagree, ask.

## Project

Portfolio website for **GALOPE**, a creative duo from Buenos Aires that makes music-related
audiovisual work (videoclips, documentaries, visualizers, live sessions, graphic design).
The client must be able to publish content on their own, with no developer involved.

- Owner/developer: Caro (repo admin). Client: Galope (content editors).
- All infrastructure accounts (GitHub, Cloudflare, DonWeb, GoDaddy) belong to Galope.
- Budget: everything on free tiers.

## Stack

- **Astro** (latest stable), TypeScript `strict`, static output only (`output: 'static'`).
- **Sveltia CMS** (Decap-compatible, Git-based) at `/admin`, loaded from CDN. GitHub backend,
  `publish_mode: editorial_workflow` (drafts live in `cms/*` branches). Publishing squash-merges the
  draft's PR; when CI is still running, the CMS turns on auto-merge and waits, so the
  repository needs "Allow auto-merge" enabled.
  `admin/index.html` drops cached files with no text before loading the CMS (ADR 0013).
- **Auth**: Cloudflare Worker running `sveltia-cms-auth` (GitHub OAuth App owned by Galope).
- **i18n**: Spanish (default, no prefix) and English (`/en/`). English content is machine-translated
  in the CMS (Sveltia + Google Gemini free tier, key owned by Galope, stored in the editor's browser,
  never in the repo) and saved as editable text. Never translate at build time. UI strings live in a code
  dictionary. Missing English falls back to Spanish (build warns, does not fail).
- **Hosting**: DonWeb shared hosting (Apache, static files only). Deployed by GitHub Actions via
  FTPS (`SamKirkland/FTP-Deploy-Action`). The domain is registered at GoDaddy, but its DNS is
  delegated to DonWeb (`ns1`/`ns2.donweb.com`), because DonWeb only issues its free certificate
  for domains whose nameservers are theirs (ADR 0007).
- **Previews**: Cloudflare Pages — one preview per CMS draft branch and per code PR. `noindex`.
- **Analytics**: Cloudflare Web Analytics (production only, no cookies) plus Google Tag Manager
  (production only, `PUBLIC_GTM_ID` set by the deploy; its tags may set cookies, ADR 0008).
- **Motion**: Motion (motion.dev), imported as `motion/mini` and using **only `animate`**.
  `inView` and `stagger` turned out to cost 22 KB gzip between them — the full entry point is
  25.6 KB against 3.7 KB for `mini` — so they are ours: an `IntersectionObserver` and an index
  multiplication, both in `src/scripts/motion.ts`. Idle drift in pure CSS. Parallax in our own
  TS, same file.

`sharp` is a declared dependency (it came with Astro already), used only for the first frame of
animated GIFs (ADR 0010).

Never add a server runtime, database, SSR adapter or paid service.

## Repo layout

```
.github/workflows/   ci.yml (PRs), preview.yml (cms/* + PRs), deploy.yml (main → DonWeb)
public/admin/        index.html, config.yml (Sveltia), preview styles
public/fonts/        final web fonts (woff2)
public/img/          images served as they are (logo-galope.svg, dado/: the dice's frames)
public/.htaccess     https, caching, 404
src/content/         proyectos/<slug>/index.md + images · ajustes/general.yml, home.yml, proyectos.yml
src/content.config.ts  Zod schemas mirroring every CMS field
src/styles/          tokens.css (ONLY place for colors/type/spacing/motion values), global.css
src/components/      Header, LocaleSwitch, Dice, Logo, Placeholder, GoogleTagManager, Collage,
                     ProjectList, ProjectPanel, ProjectDetail, ProjectSections, VideoEmbed,
                     FeaturedVideo, VideoFacade, GifImage, LoopVideo, PauseButton, Viewer, …
src/lib/             collage.ts (seeded layout), i18n.ts (locales, routes, dictionaries),
                     video.ts (what a pasted video link or embed code is),
                     content.ts (content per locale, Spanish fallback), options.ts (option keys),
                     tokens.ts (reads tokens.css for /estilos), entrance.ts (entrance animation values),
                     gif.ts + stills.ts (animated GIFs and their still frames, ADR 0010),
                     loops.ts (the MP4/WebM files of Loop items, ADR 0011)
src/integrations/    stills.ts (writes and serves the GIF still frames under /_stills/)
src/scripts/         motion.ts, loops.ts (plays loops only while in sight)
src/pages/           index, proyectos/index, proyectos/[slug], info, contacto, estilos, 404
                     en/ mirrors them in English (index, projects, info, contact)
docs/                spec.md, adr/, cms-auth-setup.md, guia-carga.md (client guide, Spanish)
```

## Content model (summary)

`proyectos` (folder collection, `path: {{slug}}/index`, images stored next to the entry):
title · group (relation to ajustes/proyectos.yml) · type (select) · categories (multi-select) · quote (optional) ·
description (≤ ~600 chars) · credits (list of {role, name, url (optional)}) · cover (image) · coverShape (auto|vertical|square|horizontal, default auto: the
cover's shape in the pile on /proyectos) · coverFocus (focus of the cover there, default center) ·
featuredVideo (optional {source: link or pasted embed code, title (optional), poster (optional
image, not a GIF; required for a link that is not YouTube/Vimeo)}, read by `src/lib/video.ts`) ·
gallery (list of items with `type`: foto {image (may be an animated GIF, ≤ 10 MB), part, focus: center|top|bottom|left|right,
alt (required)} or video {url (YouTube/Vimeo, validated), title (optional), poster (optional, not a
GIF), part}, or loop {video (an .mp4/.webm next to the entry, ≤ 8 MB), poster (required, not a
GIF), part, focus, alt}; part: fotos|videos|proceso) · collageSeed (number, default 0) · order (number) ·
inDice (bool) · visible (bool, default true) · date.
Translated fields: quote, description, credit roles, alt texts, video titles (gallery and main). `type` and `categories` store
keys whose ES/EN labels live in the code dictionary; `group` stores a group name, not translated. Titles and names are not translated.

`ajustes/general.yml`: info text + highlights ({phrase, image, alt}; each phrase must appear verbatim
in the text), email, socials,
SEO defaults, default share image.
`ajustes/home.yml`: random home images, optional featured video.
`ajustes/proyectos.yml`: the groups of the projects list, in order ({name}); editors add, rename
and reorder them (ADR 0012). A project whose group is not there fails the build.

Every CMS field must have a matching Zod rule so bad content fails the build (and the preview),
never production. The project "count" shown in the UI is computed (images + video), not stored.

## Pages

Design source: Figma `landing-web-2026`, pages named **[actualizado]** (older pages are obsolete).
Every page: nav row on top (`PROYECTOS · INFO · CONTACTO · ES/EN`, one per grid column; active one
red + underlined), the dice top-center under the nav, the GALOPE logo (SVG) bottom-center.
The dice is the design team's rendered animation (frames cut from their export, not rebuilt
in CSS, to keep the texture): it rolls all the time on the holding page (animated WebP). In the nav
it is fixed at the top (sticky under the nav on mobile), rolls once after load and then follows the
scroll, frame by frame, forwards down/right and backwards up/left (a sprite sheet on a canvas).
On click it spins and navigates to a random project from the `inDice` pool (client-side random).
- Projects list: grouped by `group`, title + (type); the covers sit to the right of the list,
  never under it (below it on mobile), as a pile: every cover, filling the column from the nav
  to the logo, each side 8 % past its cell to 6 % short of it, so some overlap a little and
  some leave air, on a grid of up to five uneven columns where about a third of the covers
  take two rows, so they come upright, square and wide; one of five arrangements at random per
  visit (`pileVariants()` in `collage.ts`), dimmed by a black veil rather than by opacity; hover/focus on a row fades in that
  project's collage (200 ms) and the pile out.
- Project detail: info panel on the left, pinned while scrolling from 48rem up; the main video
  (if any: a facade that loads the YouTube/Vimeo player on click, or a poster linking out),
  collage and the Fotos/Vídeos/Proceso sections in the right column, never under the text (one column on
  mobile). Panel: title, description, "Partes del proyecto" links that scroll to their sections
  (the one being read turns red), credits, and at its foot Más/Menos Info above VOLVER. Menos
  Info folds the details away with an opacity/transform animation, and from 48rem up the
  collage switches to a third, wider layout (each photo travels to its new place). The title and
  actions stay pinned on the left, in a lane (`--size-less-lane`) the whole page keeps clear, so
  no photo, video or section ever passes under text.
- Info: the highlight images overlap in a small stepped grid on the right; hovering/focusing a
  highlighted word brings its image to the front (straightened, 1.03) and dims the rest to 60%.
See `docs/spec.md` for each page.

## Collage

Seeded, constrained random layout computed at build time (`src/lib/collage.ts`); the only JS picks
one of its precomputed arrangements (ADR 0014):
- Cells on the 4-column grid (2 columns on mobile). Nothing is kept free under the dice: it sits
  over the photos. In «Menos info» the pinned title and buttons get a lane of their own on the
  left, down the whole page, so nothing scrolls under them.
- Columns and rows of uneven size, drawn per arrangement, and every side of every image draws
  its own margin, 4–10 % of the cell (0–4 % on the collage's own edges), so the gaps are uneven
  and there is air between the photos: it should not read as one solid collage (ADR 0014). Images
  never overlap. Hover dims the others with a black veil, not opacity.
- One area per image: a single cell, or a bigger one (tall for tall images, wide for wide ones,
  2×2 for squarish ones), chosen at random; the arrangement that leaves fewest cells empty wins.
  Spare cells keep three rows for eight images, so the collage fills the height (cropped by
  `focus`; the «PROYECTOS» page of the Figma).
- Seed = slug + `collageSeed`. Each collage offers 5 arrangements (the seed, then the seed plus a
  counter); every visit shows one at random, picked by an inline script before paint. With no JS,
  the first. Editors bump `collageSeed` to get a new set of five.
- If no seed meets the constraints, fall back to the fixed Figma composition. Never ship a broken collage.
- Max 8 images (photos, GIFs included, and at most 3 loops, from `gallery`, in order; a loop is laid
  out by its poster; YouTube/Vimeo videos never enter the collage); the rest only appear in the
  Fotos/Vídeos/Proceso sections. A GIF or a loop gets a pause button (on hover/focus, always on touch).
- `object-fit: cover`, `object-position` from `focus`.

## Motion rules

- Animate only `transform` and `opacity`.
- Entrance: opacity 0→1, translateY 24px→0, scale .96→1, rotate ±1.5°→0; 600 ms, 80 ms stagger, ease-out, on `inView`.
- Idle drift: ±6 px / ±0.6°, 8–12 s loop, deterministic per-index offset (no `Math.random` in CSS setup).
- Parallax: depth 0.2–1, max 12 px, lerped, disabled on touch devices.
- Image hover: target scale 1.03 on top, siblings 60% opacity, 250 ms.
- Projects list collage swap: 200 ms fade. Info grid: active image to the front, others at 60%.
- Everything triggered by hover is also triggered by keyboard focus.
- `prefers-reduced-motion: reduce` → no drift, no parallax, entrance = fade only.
- Pause animations off-screen and when the tab is hidden.
- Target: Lighthouse Performance ≥ 90 on mobile with the collage animated.

## Design tokens

All visual values come from `src/styles/tokens.css` (`--color-*`, `--font-*`, `--fs-*`,
`--space-*`, `--ease-*`, `--dur-*`). Never hardcode a color, font, size or duration in a component.
Target values (Figma [actualizado], applied in phase 2): black `#000000` background, red `#C42626`
accent, light `#E6E6E6` text, image placeholder `#786E5B` at 70% (real photos at 100%); Baskerville Bold/Regular at
13 and 16 px (Libre Baskerville fallback); logo is a vectorized SVG; grid of 4 columns, 9 px
margins, 18 px gutters. Red text uses `--color-accent-text` (`#D93A3A`, 4.62:1); the brand
red `#C42626` is for the logo, the dice and other non-text (ADR 0006).

## Working rules (mandatory)

- **Language**: everything in the repo is English (code, comments, commits, branches, PRs, issues,
  README, ADRs). Client-facing text (site copy, CMS labels/hints, `docs/guia-carga.md`) is Spanish.
- **Never commit or push to `main`.** One task = one branch = one PR. Caro reviews and merges.
- **Branches**: `type/short-kebab-description` (e.g. `feat/collage-template-b`).
  Types: feat, fix, refactor, perf, style, docs, test, build, ci, chore. `cms/*` belongs to the CMS: never touch it.
- **Commits**: Conventional Commits 1.0, imperative, subject ≤ 72 chars, e.g. `feat(collage): add template B layout`.
  Scopes: cms, content, collage, motion, layout, design, i18n, a11y, seo, deploy, deps. Extra type `content` is reserved for CMS commits.
- **PRs**: title = squash commit message (Conventional Commits). Squash and merge only.
  Keep PRs small (< ~400 changed lines). Fill the PR template: What / Why / How to test /
  Screenshots or video (required for visual changes) / Checklist. Add `Closes #<issue>`.
- **Before opening a PR**: run `npm run check` and `npm run build`; both must pass.
- Check every visual change at mobile width and with `prefers-reduced-motion`.
- Accessibility: required alt text, visible focus, keyboard support for list, dice and gallery.
- No secrets in the repo. Document env vars in `.env.example`.
- Record significant decisions as short ADRs in `docs/adr/NNNN-title.md`.
- Ask before adding any dependency not listed in this file.
- Update this file when a phase closes or a decision changes.

## Commands

```
npm run dev       # local dev server (the CMS is at /admin/index.html, not /admin/)
npm run build     # static build to dist/ (also validates content)
npm run preview   # serve dist/
npm run check     # astro check + eslint + prettier --check
npm run format    # prettier --write
```

## Phases (tag at the end of each)

0 Setup v0.1.0 · 1 CMS, content & i18n v0.2.0 · 2 Structure, real tokens & static pages v0.3.0 ·
3 Projects & collage v0.4.0 · 4 Motion v0.5.0 · 5 Previews & extras v0.6.0 ·
6 Production on DonWeb v0.9.0 · 7 Final content & handoff v1.0.0.

Status: phase 0 closed (v0.1.0, 2026-11-10). Next: phase 1.

## Open decisions (do not assume — ask Caro)

- Home layout of the random images/video. Fotos/Vídeos/Proceso section design.
- Search page and contact form: in or out. Whether the dice excludes the current project.
- Mobile design (default: our own adaptation).
- Cookie consent banner for the GTM tags, and which Google account owns the container.
- Whether the editor pane needs custom preview templates (Sveltia supports them through
  `registerPreviewTemplate`; none are registered yet).
