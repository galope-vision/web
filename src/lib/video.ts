/**
 * Video sources: what an editor pastes into a video field, and what the site makes of it.
 *
 * An editor pastes whatever the platform gave them — the address of the video, or the embed code
 * from its Share → Embed menu (`<iframe src="…">`). Only the `src` of that code is ever read: the
 * code itself never reaches the page, so a pasted snippet cannot bring scripts or trackers with
 * it. Two outcomes:
 *
 * - `embed`: a platform this file knows how to embed (YouTube and Vimeo, in their privacy
 *   variants, because the site has no cookie banner). The page shows a facade and loads the
 *   player on click (FeaturedVideo.astro).
 * - `link`: any other https address. The page shows a poster that opens it in a new tab.
 *
 * Adding a platform means adding a provider below, once its embed URL and its privacy options
 * have been checked (docs/plan-medios-mixtos.md § 6).
 */

export type Provider = 'youtube' | 'vimeo';

export type VideoSource =
  | {
      kind: 'embed';
      provider: Provider;
      id: string;
      /** The player, ready for an iframe. */
      embed: string;
      /** The video on its own site: where the facade goes without JavaScript. */
      watch: string;
    }
  | { kind: 'link'; url: string; host: string };

const YOUTUBE =
  /^https:\/\/(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?:[?&#/].*)?$/;
const VIMEO = /^https:\/\/(?:www\.)?(?:vimeo\.com|player\.vimeo\.com\/video)\/(\d+)(?:[?&#/].*)?$/;

/** The `src` of a pasted `<iframe>`, or the text as it came when it is not one. */
function unwrap(pasted: string): string {
  const text = pasted.trim();
  if (!text.startsWith('<')) return text;
  const src = /<iframe\b[^>]*?\ssrc\s*=\s*(["'])(.*?)\1/i.exec(text)?.[2];
  return (src ?? '').replaceAll('&amp;', '&').trim();
}

/**
 * What a pasted link or embed code is, or `undefined` when it is neither an https address nor an
 * `<iframe>` with one. The schema turns `undefined` into a build error.
 */
export function videoSource(pasted: string): VideoSource | undefined {
  const address = unwrap(pasted);

  const youtube = YOUTUBE.exec(address)?.[1];
  if (youtube) {
    return {
      kind: 'embed',
      provider: 'youtube',
      id: youtube,
      embed: `https://www.youtube-nocookie.com/embed/${youtube}`,
      watch: `https://www.youtube.com/watch?v=${youtube}`,
    };
  }

  const vimeo = VIMEO.exec(address)?.[1];
  if (vimeo) {
    return {
      kind: 'embed',
      provider: 'vimeo',
      id: vimeo,
      embed: `https://player.vimeo.com/video/${vimeo}?dnt=1`,
      watch: `https://vimeo.com/${vimeo}`,
    };
  }

  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:') return undefined;
  return { kind: 'link', url: url.href, host: url.hostname.replace(/^www\./, '') };
}

/** Two sources are the same video when they embed the same player or point at the same page. */
export function sameVideo(a: VideoSource, b: VideoSource): boolean {
  if (a.kind === 'embed' && b.kind === 'embed') return a.embed === b.embed;
  if (a.kind === 'link' && b.kind === 'link') return a.url === b.url;
  return false;
}
