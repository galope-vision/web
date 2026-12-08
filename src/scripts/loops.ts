/**
 * Plays the loops (LoopVideo.astro) only while someone can see them.
 *
 * A loop plays when it is on screen, the tab is visible, nobody asked for reduced motion and
 * its pause button has not been pressed (`data-paused`, set by ProjectSections.astro). It is
 * paused otherwise, so a page with several loops never decodes video nobody is looking at
 * (CLAUDE.md: pause animations off-screen and when the tab is hidden).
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
    !video.closest('dialog:not([open])')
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

for (const video of document.querySelectorAll<HTMLVideoElement>('video[data-loop]')) {
  observer.observe(video);
}

document.addEventListener('visibilitychange', updateAll);
reduced.addEventListener('change', updateAll);
