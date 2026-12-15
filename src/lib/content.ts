/**
 * Reading content in one locale.
 *
 * Sveltia saves the English version of an entry in its own file (`index.en.md`,
 * `general.en.yml`) with only the translated fields filled in. When a field has no English
 * text yet, the page shows the Spanish one: the build warns and does not fail, so a missing
 * translation never blocks publishing.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { DEFAULT_LOCALE, type Locale } from './i18n';
import type { CollageItem } from './collage';
import { loopUrl } from './loops';

const warned = new Set<string>();

/** The translation when there is one, the Spanish text otherwise. Warns once per field. */
export function fallback<T>(translated: T | null | undefined, spanish: T, field: string): T {
  if (translated !== null && translated !== undefined && translated !== '') return translated;
  if (!warned.has(field)) {
    warned.add(field);
    console.warn(`[i18n] No English for "${field}" yet — showing the Spanish text.`);
  }
  return spanish;
}

type General = CollectionEntry<'general'>['data'];

/** `ajustes/general.yml`: info text, contact details and the SEO defaults. */
export async function getGeneral(locale: Locale): Promise<General> {
  const [entry] = await getCollection('general');
  if (!entry) throw new Error('Missing src/content/ajustes/general.yml');
  const es = entry.data;
  if (locale === DEFAULT_LOCALE) return es;

  const [translation] = await getCollection('generalEn');
  const en = translation?.data;

  return {
    ...es,
    info: {
      text: fallback(en?.info?.text, es.info.text, 'general.info.text'),
      highlights: es.info.highlights.map((highlight, index) => {
        const translated = en?.info?.highlights[index];
        const field = `general.info.highlights[${index}]`;
        return {
          ...highlight,
          phrase: fallback(translated?.phrase, highlight.phrase, `${field}.phrase`),
          alt: fallback(translated?.alt, highlight.alt, `${field}.alt`),
        };
      }),
    },
    seo: {
      title: fallback(en?.seo?.title, es.seo.title, 'general.seo.title'),
      description: fallback(en?.seo?.description, es.seo.description, 'general.seo.description'),
    },
  };
}

/* Projects. */

type ProjectEntry = CollectionEntry<'proyectos'>;
type ProjectTranslation = CollectionEntry<'proyectosEn'>['data'];
export type ProjectData = ProjectEntry['data'];
export type GalleryItem = ProjectData['gallery'][number];
export type GalleryFoto = Extract<GalleryItem, { type: 'foto' }>;
export type GalleryLoop = Extract<GalleryItem, { type: 'loop' }>;
export type GalleryVideo = Extract<GalleryItem, { type: 'video' }>;

/** The photos of a gallery, in order: what the collage and the full-screen viewer show. */
export function galleryPhotos(gallery: GalleryItem[]): GalleryFoto[] {
  return gallery.filter((item): item is GalleryFoto => item.type === 'foto');
}

export interface Project {
  /** The folder under `src/content/proyectos`, which is also the URL slug. */
  slug: string;
  data: ProjectData;
}

/**
 * One of the Fotos / Vídeos / Proceso parts of a project, as the panel links to it. `id` is the
 * id of the section further down the page, so the link and the section cannot drift apart.
 */
export interface ProjectPart {
  id: 'fotos' | 'videos' | 'proceso';
  label: string;
}

/** A group and the projects in it, as the list renders them (docs/spec.md § 5.2). */
export interface ProjectGroup {
  group: string;
  projects: Project[];
}

/** The translated fields of a project; everything else is the Spanish entry as it stands. */
function translate(entry: ProjectEntry, en: ProjectTranslation | undefined): ProjectData {
  const es = entry.data;
  const field = (name: string): string => `proyectos/${entry.id}.${name}`;

  return {
    ...es,
    quote: es.quote === undefined ? undefined : fallback(en?.quote, es.quote, field('quote')),
    description: fallback(en?.description, es.description, field('description')),
    featuredVideo: es.featuredVideo && {
      ...es.featuredVideo,
      title:
        es.featuredVideo.title === undefined
          ? undefined
          : fallback(
              en?.featuredVideo?.title,
              es.featuredVideo.title,
              field('featuredVideo.title'),
            ),
    },
    credits: es.credits.map((credit, index) => ({
      ...credit,
      role: fallback(en?.credits?.[index]?.role, credit.role, field(`credits[${index}].role`)),
    })),
    gallery: es.gallery.map((item, index) => {
      const translated = en?.gallery?.[index];
      const name = field(`gallery[${index}]`);
      if (item.type === 'foto' || item.type === 'loop') {
        return { ...item, alt: fallback(translated?.alt, item.alt, `${name}.alt`) };
      }
      return {
        ...item,
        title:
          item.title === undefined
            ? undefined
            : fallback(translated?.title, item.title, `${name}.title`),
      };
    }),
  };
}

/**
 * Every project with `visible: true`, in one locale, sorted by `order`.
 *
 * The English entry lives in its own file and is matched by slug, not by position: the loader
 * ids are `<slug>` for Spanish and `<slug>/en` for English.
 */
export async function getProjects(locale: Locale): Promise<Project[]> {
  const entries = await getCollection('proyectos');
  const translations = locale === DEFAULT_LOCALE ? [] : await getCollection('proyectosEn');
  const bySlug = new Map(translations.map((entry) => [entry.id.replace(/\/en$/, ''), entry.data]));

  return entries
    .filter((entry) => entry.data.visible)
    .map((entry) => ({
      slug: entry.id,
      data: locale === DEFAULT_LOCALE ? entry.data : translate(entry, bySlug.get(entry.id)),
    }))
    .sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

/**
 * The groups editors set in Ajustes › Listado de proyectos (`ajustes/proyectos.yml`), in the
 * order the list shows them.
 */
export async function getGroups(): Promise<string[]> {
  const [entry] = await getCollection('listado');
  if (!entry) throw new Error('Missing src/content/ajustes/proyectos.yml');
  return entry.data.groups.map(({ name }) => name);
}

/**
 * Projects split into `groups`, in that order. A project whose group is not among them (one
 * renamed or deleted in the CMS) fails the build, so the preview shows it and production never
 * loses the project. A group with no visible project is left out rather than rendered empty.
 */
export function groupProjects(projects: Project[], groups: readonly string[]): ProjectGroup[] {
  const lost = projects.filter(({ data }) => !groups.includes(data.group));
  if (lost.length) {
    const list = lost.map(({ slug, data }) => `${slug} ("${data.group}")`).join(', ');
    throw new Error(
      `Projects in a group that is not in Ajustes › Listado de proyectos: ${list}. ` +
        'Add the group there or move the projects to another one.',
    );
  }
  return groups
    .map((group) => ({
      group,
      projects: projects.filter((project) => project.data.group === group),
    }))
    .filter(({ projects: inGroup }) => inGroup.length > 0);
}

/**
 * A description cut to fit a `<meta name="description">`. A project description is allowed up
 * to `DESCRIPTION_MAX` characters, which is far longer than a search result shows, so the page
 * trims it on a word boundary rather than letting the engine cut it mid-word.
 */
export function excerpt(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:—-]$/, '')}…`;
}

/**
 * How many loops a collage plays at once (decided 2026-12-04, docs/plan-medios-mixtos.md § 8):
 * each one is a video decoding on a phone, next to the drift and the parallax. Further loops
 * stay in their sections.
 */
export const MAX_COLLAGE_LOOPS = 3;

/**
 * What of a gallery goes into the collage, in order: the photos (GIFs included) and the first
 * `MAX_COLLAGE_LOOPS` loops. YouTube and Vimeo videos stay out: an iframe cannot be cropped to a
 * cell and weighs far more than a photo. Generic so the project page can run its own list
 * through it and know which viewer entry each image of the collage opens.
 */
export function collageMedia<T extends { type: string }>(items: T[]): T[] {
  let loops = 0;
  return items.filter((item) => {
    if (item.type === 'foto') return true;
    if (item.type !== 'loop') return false;
    loops += 1;
    return loops <= MAX_COLLAGE_LOOPS;
  });
}

/**
 * The images a project puts in its collage (`collageMedia`), and the cover when there are none
 * yet, so a project still has something behind its name. A loop is laid out by its poster,
 * which is what shows until it plays.
 *
 * They carry no alt text. On a project page every one of them is listed again in the sections
 * below with its real alt; on the list, the names of the projects are the text and the collage
 * is the backdrop. Either way a screen reader should meet each photograph once at most.
 */
export function collageItems(project: Project): CollageItem[] {
  const { gallery, cover } = project.data;
  const media = collageMedia(gallery).flatMap((item): CollageItem[] => {
    if (item.type === 'foto') return [{ image: item.image, alt: '', focus: item.focus }];
    if (item.type !== 'loop') return [];
    const loop = { src: loopUrl(project.slug, item.video), file: item.video };
    return [{ image: item.poster, alt: '', focus: item.focus, loop }];
  });
  if (media.length > 0) return media;
  return [{ image: cover, alt: '', focus: 'center' }];
}

/** The slug plus `collageSeed`: the same project always gets the same arrangement. */
export function collageSeed(project: Project): string {
  return `${project.slug}-${project.data.collageSeed}`;
}
