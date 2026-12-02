/**
 * Keeps the browser from offering our images and videos for saving (meeting of 2026-12-02):
 * no right-click menu on them and no dragging them to the desktop. The CSS half — no long-press
 * sheet on iOS, no selection, no drag in WebKit and Blink — is in src/styles/global.css.
 *
 * One pair of listeners on the document rather than one per image, so it also covers images
 * added later, such as the viewer's or a project collage cloned on the projects list.
 *
 * Only the menu and the drag are stopped. A click, a middle-click or Ctrl/⌘-click on a cover
 * still follows its link, and the keyboard is never involved: a focused link opened with the
 * context-menu key gets its menu, because the event's target is then the link, not the image.
 *
 * This is a deterrent, not protection: the files are public URLs, and devtools, "view source"
 * or a screenshot still get them.
 */
const MEDIA = 'img, video, picture';

function isMedia(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(MEDIA) !== null;
}

export function protectMedia(): void {
  for (const type of ['contextmenu', 'dragstart'] as const) {
    document.addEventListener(type, (event) => {
      if (isMedia(event.target)) event.preventDefault();
    });
  }
}
