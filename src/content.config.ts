/**
 * Content collections. Every CMS field (public/admin/config.yml, phase 1) must have a matching
 * rule here, so bad content fails the build and the preview, never production.
 *
 * i18n layout (Sveltia `multiple_files`, default locale omitted from the file name):
 *   proyectos/<slug>/index.md      Spanish (default), full entry
 *   proyectos/<slug>/index.en.md   English: translated fields, plus copies of the rest
 *   ajustes/<name>.yml / <name>.en.yml
 * Non-translated fields use `i18n: duplicate` in the CMS, so the English file repeats them.
 * The English schemas only validate the translated fields and ignore the rest.
 */
import { defineCollection, type SchemaContext } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

import {
  CATEGORIES,
  COVER_SHAPES,
  DESCRIPTION_MAX,
  FOCUS,
  GALLERY_PARTS,
  TYPES,
} from './lib/options';
import { videoSource } from './lib/video';

const VIDEO_URL =
  /^https:\/\/(?:(?:www\.)?youtube\.com\/(?:watch\?v=|embed\/|shorts\/)[\w-]{11}|youtu\.be\/[\w-]{11}|(?:www\.)?vimeo\.com\/\d+|player\.vimeo\.com\/video\/\d+)(?:[?&#].*)?$/;

const text = z.string().trim().min(1);

/**
 * An optional text field. The CMS writes an emptied field as `''` (an English description that
 * was never translated, say), which counts as missing: the page falls back to Spanish and the
 * build warns instead of failing.
 */
function optional<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema.optional(),
  );
}
const videoUrl = z.string().regex(VIDEO_URL, 'Must be a YouTube or Vimeo video URL');

/** A link or a pasted embed code, read by `src/lib/video.ts`. */
const videoPaste = z
  .string()
  .trim()
  .min(1)
  .transform((pasted, ctx) => {
    const source = videoSource(pasted);
    if (!source) {
      ctx.addIssue({
        code: 'custom',
        message: 'Must be an https link to the video, or the embed code (<iframe src="https://…">)',
      });
      return z.NEVER;
    }
    return source;
  });

/**
 * A thumbnail. Not a GIF: a still is what this is, and Astro would turn an animated one into a
 * moving thumbnail (docs/plan-medios-mixtos.md § 4.1).
 */
function still(image: SchemaContext['image']) {
  return image().refine((poster) => poster.format !== 'gif', 'The thumbnail cannot be a GIF');
}

/** Keeps the path without extension as the id: `111-documental/index.en` → `111-documental/en`. */
function localizedId({ entry }: { entry: string }): string {
  const [path = entry, locale] = entry
    .replace(/\.(md|ya?ml)$/, '')
    .replace(/\/index(?=\.|$)/, '')
    .split('.');
  return locale ? `${path}/${locale}` : path;
}

const proyectos = defineCollection({
  loader: glob({
    base: './src/content/proyectos',
    pattern: ['*/index.md'],
    generateId: localizedId,
  }),
  schema: ({ image }) =>
    z.object({
      title: text,
      /* One of the groups in ajustes/proyectos.yml; groupProjects() fails the build otherwise. */
      group: text,
      type: z.enum(TYPES),
      categories: z.array(z.enum(CATEGORIES)).default([]),
      quote: optional(text),
      description: text.max(DESCRIPTION_MAX),
      credits: z.array(z.object({ role: text, name: text, url: z.url().optional() })).default([]),
      cover: image(),
      coverShape: z.enum(COVER_SHAPES).default('auto'),
      coverFocus: z.enum(FOCUS).default('center'),
      featuredVideo: z
        .object({
          source: videoPaste,
          title: optional(text),
          poster: still(image).optional(),
        })
        .superRefine(({ source, poster }, ctx) => {
          // A plain link brings no player and no thumbnail: the poster is all the page can show.
          if (source.kind === 'link' && !poster) {
            ctx.addIssue({
              code: 'custom',
              path: ['poster'],
              message: `A link to ${source.host} needs a thumbnail (only YouTube has its own)`,
            });
          }
        })
        .optional(),
      /*
       * Photos, loops and videos in one list, in the order the editor puts them (Sveltia `types`,
       * docs/plan-medios-mixtos.md § 3). `part` says which section each one goes to.
       */
      gallery: z
        .array(
          z.discriminatedUnion('type', [
            z.object({
              type: z.literal('foto'),
              image: image(),
              part: z.enum(GALLERY_PARTS).default('fotos'),
              focus: z.enum(FOCUS).default('center'),
              alt: text,
            }),
            z.object({
              type: z.literal('loop'),
              /* A file next to the entry; src/lib/loops.ts finds it and checks its weight. */
              video: z.string().regex(/^[^/]+\.(mp4|webm)$/i, 'Must be an .mp4 or .webm file'),
              /*
               * Required: it gives the collage the loop's proportions, shows while the video
               * loads and with reduced motion, and is what a paused loop rests on.
               */
              poster: still(image),
              part: z.enum(GALLERY_PARTS).default('fotos'),
              focus: z.enum(FOCUS).default('center'),
              alt: text,
            }),
            z.object({
              type: z.literal('video'),
              url: videoUrl,
              /* What a screen reader calls it; "<project> — Vídeo n" when there is none. */
              title: optional(text),
              /* YouTube has a thumbnail of its own; a Vimeo video without one gets the player. */
              poster: still(image).optional(),
              part: z.enum(GALLERY_PARTS).default('videos'),
            }),
          ]),
        )
        .default([]),
      collageSeed: z.number().int().nonnegative().default(0),
      order: z.number().int(),
      inDice: z.boolean().default(true),
      visible: z.boolean().default(true),
      date: z.coerce.date(),
    }),
});

/** English translations. Items are matched to the Spanish entry by position. */
const proyectosEn = defineCollection({
  loader: glob({
    base: './src/content/proyectos',
    pattern: ['*/index.en.md'],
    generateId: localizedId,
  }),
  schema: z.looseObject({
    quote: optional(text),
    featuredVideo: z.looseObject({ title: optional(text) }).optional(),
    description: optional(text.max(DESCRIPTION_MAX)),
    credits: z.array(z.looseObject({ role: optional(text) })).optional(),
    gallery: z.array(z.looseObject({ alt: optional(text), title: optional(text) })).optional(),
  }),
});

/** Info text with highlighted phrases; each phrase must appear in the text. */
function infoSchema<T extends z.ZodType>(highlightImage: T) {
  return z
    .object({
      text,
      highlights: z.array(z.object({ phrase: text, image: highlightImage, alt: text })),
    })
    .superRefine(({ text: body, highlights }, ctx) => {
      highlights.forEach(({ phrase }, index) => {
        if (!body.includes(phrase)) {
          ctx.addIssue({
            code: 'custom',
            path: ['highlights', index, 'phrase'],
            message: `"${phrase}" does not appear in the info text`,
          });
        }
      });
    });
}

/** One collection per settings file; `name` is the file name without extension. */
function settingsLoader(name: string, locale?: 'en') {
  return glob({
    base: './src/content/ajustes',
    pattern: locale ? `${name}.${locale}.yml` : `${name}.yml`,
    generateId: localizedId,
  });
}

const general = defineCollection({
  loader: settingsLoader('general'),
  schema: ({ image }) =>
    z.object({
      info: infoSchema(image()),
      email: z.email(),
      socials: z.array(z.object({ label: text, url: z.url() })).default([]),
      seo: z.object({ title: text, description: text.max(160) }),
      shareImage: image(),
    }),
});

const generalEn = defineCollection({
  loader: settingsLoader('general', 'en'),
  schema: z.looseObject({
    info: infoSchema(z.unknown()).optional(),
    seo: z.looseObject({ title: optional(text), description: optional(text.max(160)) }).optional(),
  }),
});

const home = defineCollection({
  loader: settingsLoader('home'),
  schema: ({ image }) =>
    z.object({
      images: z.array(z.object({ image: image(), alt: text })).min(1),
      featuredVideo: videoUrl.optional(),
    }),
});

const homeEn = defineCollection({
  loader: settingsLoader('home', 'en'),
  schema: z.looseObject({
    images: z.array(z.looseObject({ alt: optional(text) })).optional(),
  }),
});

/**
 * `ajustes/proyectos.yml`: the groups of the projects list, in the order it shows them. Editors
 * add, rename and reorder them in the CMS (ADR 0012). Only the Spanish file is read; the CMS
 * writes the same list to `proyectos.en.yml` (`i18n: duplicate`).
 */
const listado = defineCollection({
  loader: settingsLoader('proyectos'),
  schema: z.object({
    groups: z
      .array(z.object({ name: text }))
      .min(1)
      .refine((groups) => new Set(groups.map(({ name }) => name)).size === groups.length, {
        message: 'Two groups have the same name',
      }),
  }),
});

export const collections = {
  proyectos,
  proyectosEn,
  general,
  generalEn,
  home,
  homeEn,
  listado,
};
