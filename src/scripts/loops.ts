/**
 * Plays the loops (LoopVideo.astro) only while someone can see them.
 *
 * A loop plays when it is on screen, the tab is visible, nobody asked for reduced motion and
 * its pause button has not been pressed (`data-paused`, set by PauseButton.astro). It is
 * paused otherwise, so a page with several loops never decodes video nobody is looking at
 * (CLAUDE.md: pause animations off-screen and when the tab is hidden).
 *
 * Something on screen but not shown counts as off screen: a closed viewer, and anything inside
 * `data-offstage` — the per-project collages of the projects list, which sit at opacity 0 over
 * the general one until their row is pointed at. Those collages are also cloned in later, from
 * a `<template>`, so loops that turn up after load are picked up too.
 */
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const visible = new Set<HTMLVideoElement>();

/** Whether a loop should be moving right now. */
function shouldPlay(video: HTMLVideoElement): boolean {
  return (
    visible.has(video) &&
    !document.hidden &&
    !reduced.matches &&
    video.dataset.paused === undefined &&
    !video.closest('dialog:not([open]), [data-offstage]')
  );
}

/** Plays or pauses one loop to match `shouldPlay`. */
export function update(video: HTMLVideoElement): void {
  if (shouldPlay(video)) {
    /* A browser may still refuse (data saver, for one): the poster stays, which is fine. */
    video.play().catch(() => undefined);
  } else if (!video.paused) {
    video.pause();
  }
}

function updateAll(): void {
  for (const video of document.querySelectorAll<HTMLVideoElement>('video[data-loop]')) {
    update(video);
  }
}

const observer = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const video = target as HTMLVideoElement;
    if (isIntersecting) visible.add(video);
    else visible.delete(video);
    update(video);
  }
});

const watched = new WeakSet<HTMLVideoElement>();

/** Starts watching every loop on the page that is not watched yet. */
function watch(): void {
  for (const video of document.querySelectorAll<HTMLVideoElement>('video[data-loop]')) {
    if (watched.has(video)) continue;
    watched.add(video);
    observer.observe(video);
  }
}

watch();

new MutationObserver(() => {
  watch();
  updateAll();
}).observe(document.body, {
  subtree: true,
  childList: true,
  attributeFilter: ['data-offstage'],
});

document.addEventListener('visibilitychange', updateAll);
reduced.addEventListener('change', updateAll);
