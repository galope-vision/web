/**
 * Content option keys, shared by the Zod schemas (`src/content.config.ts`) and the label
 * dictionary (`src/lib/i18n.ts`). The CMS stores the key, never the label, so the Spanish and
 * English names of an option live in the code and never go through machine translation.
 *
 * The groups are not here: editors manage them in Ajustes › Listado de proyectos
 * (`ajustes/proyectos.yml`, ADR 0012).
 */
export const TYPES = [
  'videoclip',
  'documental',
  'visualizer',
  'sesion-en-vivo',
  'diseno-grafico',
  'cortometraje',
  'spots',
  'show-en-vivo',
] as const;
export const CATEGORIES = TYPES;
export const GALLERY_PARTS = ['fotos', 'videos', 'proceso'] as const;
export const FOCUS = ['center', 'top', 'bottom', 'left', 'right'] as const;
/** The shape a project's cover takes in the pile on /proyectos; `auto` leaves it to chance. */
export const COVER_SHAPES = ['auto', 'vertical', 'square', 'horizontal'] as const;
export const DESCRIPTION_MAX = 600;

export type ProjectType = (typeof TYPES)[number];
export type Category = (typeof CATEGORIES)[number];
export type GalleryPart = (typeof GALLERY_PARTS)[number];
export type Focus = (typeof FOCUS)[number];
export type CoverShape = (typeof COVER_SHAPES)[number];
