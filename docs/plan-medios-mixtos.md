# Plan: fotos, loops y videos mezclados en un proyecto

- Estado: **aprobada** por Caro el 2026-12-04. Faltan las respuestas de Galope (§ 8, 1–5).
- Avance (2026-12-09): pasos 0–2 hechos (#83, #84, #85). Paso 3 en #86 (GIF) y #88 (Loop); paso 4 en
  #89 (loops en el collage), apilados en ese orden y esperando revisión. Falta el paso 5.
  Faltan 2b (GIF), 3 (Loop), 4 y 5; las decisiones 6–11 ya están tomadas.
- Fecha: 2026-12-02
- Origen: reunión con Galope del 2026-12-02 («nice to have»). Caso de referencia: el proyecto
  **111** (`src/content/proyectos/111/`), donde lo más importante es el video.

## 1. Qué pide Galope y qué hay hoy

Galope quiere que un proyecto pueda mezclar **fotos, GIF/loops y videos**, con **un video
principal arriba**.

Hoy (`src/content.config.ts`, `public/admin/config.yml`):

- `gallery` es una lista de **solo imágenes**, cada una con `part: fotos | proceso`, `focus` y
  `alt` 🌐.
- `videos` es una lista aparte de URLs de YouTube/Vimeo, que va siempre a la sección Vídeos
  (`ProjectSections.astro`), con iframes `loading="lazy"` (`VideoEmbed.astro`).
- Un MP4 o un GIF no tienen dónde entrar. Un GIF subido como imagen pasaría el esquema
  (`image()` acepta GIF), pero ver § 4.
- El 111 tiene 11 fotos y 9 videos de YouTube (6 visualizers + 3 videoclips). Los videos
  quedan al final de la página, después de las 11 fotos: justo lo contrario de lo que importa.

## 2. Propuesta en una línea

1. Un campo nuevo, **«Video principal»**, que se muestra arriba de todo en la página del
   proyecto. Acepta **un link o un código para embeber** (el `<iframe>` que da YouTube, Vimeo,
   etc.). Si es de una plataforma que sabemos embeber, se ve como fachada (miniatura + botón de
   play) que carga el reproductor recién al hacer clic; si no, como una miniatura que lleva al
   video en otra pestaña (§ 6).
2. La galería pasa a ser **una sola lista con tres tipos de elemento** — **Foto**, **Loop**
   (MP4/WebM corto, sin sonido) y **Video** (YouTube/Vimeo) — en el orden que elige el editor,
   con las listas de tipos variables de Sveltia (`types`).
3. Cada elemento lleva su **sección** (`part: fotos | videos | proceso`), con un valor por
   defecto según el tipo. Así se mantienen las tres «Partes del proyecto» de la spec (§ 5.3) y,
   al mismo tiempo, se puede meter un loop o un video entre las fotos si Galope quiere mezclar.
4. **GIF: sí**, como una Foto más (sin campo nuevo para el editor). Astro lo publica como
   **WebP animado**, más liviano que el GIF, y el sitio le saca el primer cuadro para pausarlo y
   para movimiento reducido (§ 4). Con un tope de tamaño. Para loops largos o en alta, la guía
   recomienda MP4 (tipo Loop), que pesa 5 a 10 veces menos, pero no es obligatorio.
5. El campo `videos` desaparece: sus URLs se migran a la galería como elementos de tipo Video.

La propuesta de partida del pedido se mantiene casi entera; los cambios son el `part` común a
los tres tipos (en vez de una sección Vídeos aparte), la fachada también en la sección Vídeos,
el GIF dentro de Foto y el video principal que acepta cualquier link o código de embebido.

## 3. Modelo de contenido

### 3.1 Zod (`src/content.config.ts`)

Boceto, no código final:

```ts
// src/lib/options.ts
export const GALLERY_PARTS = ['fotos', 'videos', 'proceso'] as const; // hoy: fotos | proceso

// src/content.config.ts
const LOOP_FILE = /\.(mp4|webm)$/i;

/** Posters and thumbnails must be still: a GIF there would be a moving "still" frame. */
const still = (image: ImageFn) =>
  image().refine((img) => img.format !== 'gif', 'A poster cannot be a GIF');

const fotoItem = (image: ImageFn) =>
  z.object({
    type: z.literal('foto'),
    image: image(), // JPEG, PNG, WebP, AVIF… or an animated GIF (§ 4)
    part: z.enum(GALLERY_PARTS).default('fotos'),
    focus: z.enum(FOCUS).default('center'),
    alt: text,
  });

const loopItem = (image: ImageFn) =>
  z.object({
    type: z.literal('loop'),
    video: z.string().regex(LOOP_FILE, 'Must be an .mp4 or .webm file'),
    // Required: gives the collage the aspect ratio, is what shows before the video loads and
    // with reduced motion, and is what the viewer opens on.
    poster: still(image),
    part: z.enum(GALLERY_PARTS).default('fotos'),
    focus: z.enum(FOCUS).default('center'),
    alt: text,
  });

const videoItem = (image: ImageFn) =>
  z.object({
    type: z.literal('video'),
    url: videoUrl,
    title: text.optional(), // 🌐 e.g. "Visualizer 3"; falls back to "<title> — Vídeo n"
    poster: still(image).optional(), // needed for Vimeo, optional for YouTube (§ 6)
    part: z.enum(GALLERY_PARTS).default('videos'),
  });

// in proyectos.schema
featuredVideo: z
  .object({
    // A URL, or the embed code a platform gives (`<iframe src="…">`): `toVideoSource` takes the
    // `src` out of the code and returns { kind: 'embed', provider, src } for a platform we know
    // how to embed, or { kind: 'link', url } for any other https URL (§ 6).
    source: z.string().trim().transform(toVideoSource),
    title: text.optional(),
    poster: still(image).optional(),
  })
  .superRefine(({ source, poster }, ctx) => {
    // A plain link has no player and no thumbnail of its own: it needs a poster to show.
    if (source.kind === 'link' && !poster) ctx.addIssue({ code: 'custom', path: ['poster'], message: '…' });
  })
  .optional(),
gallery: z
  .array(z.discriminatedUnion('type', [fotoItem(image), loopItem(image), videoItem(image)]))
  .default([]),
// `videos` is removed (migrated, § 9)
```

Además, en el build (no en Zod, porque Zod no ve el disco):

- El archivo de cada loop tiene que existir al lado del `index.md`; si no, el build falla con
  el nombre del proyecto y del archivo.
- Ningún loop puede pasar de **8 MB** ni ningún GIF de **10 MB** (ver § 4.3). El build falla
  si pasa.

El esquema inglés (`proyectosEn`) suma `title` del video principal y de los videos, y sigue
emparejando los elementos de la galería **por posición**, como hoy:

```ts
featuredVideo: z.looseObject({ title: text.optional() }).optional(),
gallery: z.array(z.looseObject({ alt: text.optional(), title: text.optional() })).optional(),
```

`translate()` en `src/lib/content.ts` agrega esos dos campos al mismo patrón de `fallback`.

### 3.2 Sveltia (`public/admin/config.yml`)

```yaml
- name: featuredVideo
  label: Video principal
  widget: object
  required: false
  i18n: duplicate
  hint: Se muestra arriba de todo en la página del proyecto. Si está, no se repite más abajo.
  fields:
    - name: source
      label: Link o código para embeber
      widget: text # multi-line: an <iframe> code is long
      hint: >-
        Pegá el link del video o el código para insertar que da la plataforma (en YouTube:
        Compartir → Insertar). Si la plataforma no se puede embeber, el video se abre en otra
        pestaña.
    - { name: title, label: Título, widget: string, required: false, i18n: true }
    - name: poster
      label: Miniatura
      widget: image
      required: false
      hint: >-
        Para YouTube se usa la del video si la dejás vacía. Para cualquier otra plataforma es
        obligatoria.

- name: gallery
  label: Galería
  label_singular: Elemento
  widget: list
  required: false
  i18n: duplicate
  # typeKey defaults to `type`, which is what the Zod discriminated union reads.
  types:
    - name: foto
      label: Foto
      summary: 'Foto · {{fields.alt}}'
      fields:
        - name: image
          label: Imagen o GIF
          widget: image
          hint: Puede ser un GIF animado (hasta 10 MB). Para algo más largo, usá un Loop.
          # max_file_size: 10 MB, through `media_libraries` on this field (syntax to verify, § 10)
        - { name: part, label: Sección, widget: select, default: fotos, options: [...] }
        - { name: focus, label: Recorte, widget: select, default: center, options: [...] }
        - { name: alt, label: Texto alternativo, widget: string, i18n: true }
    - name: loop
      label: Loop (video corto, sin sonido)
      description: Un MP4 de pocos segundos que se repite solo. Pesa mucho menos que un GIF.
      summary: 'Loop · {{fields.alt}}'
      fields:
        - name: video
          label: Archivo de video
          widget: file
          accept: video/mp4,video/webm,.mp4,.webm
          # max_file_size: 8 MB, through `media_libraries` on this field (syntax to verify, § 10)
        - { name: poster, label: Imagen fija (primer cuadro), widget: image }
        - { name: part, label: Sección, widget: select, default: fotos, options: [...] }
        - { name: focus, label: Recorte, widget: select, default: center, options: [...] }
        - { name: alt, label: Texto alternativo, widget: string, i18n: true }
    - name: video
      label: Video de YouTube o Vimeo
      summary: 'Video · {{fields.title}}'
      fields:
        - { name: url, label: Link, widget: string, type: url, pattern: [...] }
        - { name: title, label: Título, widget: string, required: false, i18n: true }
        - { name: poster, label: Miniatura, widget: image, required: false }
        - { name: part, label: Sección, widget: select, default: videos, options: [...] }
```

Lo que confirma la documentación de Sveltia (`/docs/fields/list`, `/docs/fields/file`,
`/docs/media`):

- `types` es una lista de `{ name, label, description, hint, summary, fields }`; cada elemento
  se guarda con `type: <name>` (la clave se cambia con `typeKey`). `summary` puede ir por tipo.
- El widget File acepta `accept` (MIME o extensiones) y lo valida.
- El tamaño máximo se pone con `max_file_size` (en bytes) dentro de `media_libraries`, global
  o por campo. Por defecto no hay límite.
- Las transformaciones de imagen del CMS **suben los GIF animados tal cual**, sin convertir ni
  achicar.
- El backend de GitHub **no soporta Git LFS**.

Lo que no estaba documentado se probó en el paso 0, con Sveltia en modo repositorio local:

- `type` se guarda en `index.md` **y** en `index.en.md`. El inglés guarda, por elemento,
  `type`, `image`/`url` y los campos traducidos (`alt`, `title`), emparejados por posición.
- Un elemento sin `type` se muestra como «tipo desconocido» y no se puede editar: la migración
  es obligatoria.
- `max_file_size` por campo, dentro de `media_libraries`, valida contra el schema de Sveltia.

## 4. GIF, loops y peso

### 4.1 Qué pasa con un GIF (probado con sharp 0.35.5, el que usa Astro)

- Sveltia lo sube sin tocarlo: sus transformaciones no convierten ni achican GIF animados.
- Astro lo acepta (`image()` incluye `gif`) y su servicio sharp lo abre con `pages: -1`, o sea
  **con todos los cuadros**. Con la salida por defecto (WebP) cada tamaño del `srcset` sale como
  **WebP animado**, con todos sus cuadros y más liviano que el GIF. Esto ya funciona hoy sin
  tocar nada.
- **Trampa:** si se le pide JPEG o PNG, sharp devuelve **una tira vertical con todos los
  cuadros apilados** (un GIF de 3 cuadros de 200 × 100 sale de 100 × 150 al achicarlo a 100 de
  ancho). Ningún componente fuerza JPEG/PNG hoy, pero un GIF como `cover` o como imagen para
  compartir quedaría así: por eso `cover`, las miniaturas y los posters siguen sin aceptar GIF.
- El primer cuadro solo se obtiene pidiéndoselo a sharp directamente (`pages: 1`), que la API de
  imágenes de Astro no deja.
- Aun en WebP, un GIF largo pesa varias veces más que el mismo loop en MP4 H.264. Un GIF de 5 s
  a 720 px suele andar entre 10 y 30 MB; el MP4 equivalente, entre 1 y 3 MB.

### 4.2 Recomendación

- **Foto acepta GIF**, hasta 10 MB. En el collage y las secciones se usa el WebP animado de
  Astro, en **un solo ancho** (no 2–4), para no multiplicar peso ni tiempo de build. El visor
  lo abre igual que a una foto.
- **Pausa y movimiento reducido:** el GIF no se puede pausar. En el build, un paso chico saca el
  primer cuadro con sharp (`pages: 1`) y lo guarda como imagen fija; el botón de pausa y
  `prefers-reduced-motion` cambian el GIF por ese cuadro. Usar sharp directamente pide
  declararlo en `package.json`: **ya está instalado** porque Astro lo trae, así que no suma
  peso, pero `CLAUDE.md` pide preguntar antes (decisión 6, § 8). Sin eso, la alternativa es un
  campo «Imagen fija» opcional en Foto, que el editor tendría que cargar a mano.
- **Tipo Loop = MP4 (H.264) o WebM, sin audio**, para lo que sea más largo o en alta, mostrado
  con `<video autoplay muted loop playsinline preload="none" poster="…">`.
- Guía para Galope (`docs/guia-carga.md`): un GIF chico va directo como Foto. Si pasa de 10 MB,
  exportarlo como MP4 desde Premiere/Resolve: H.264, 720 px del lado largo (1080 como mucho),
  3–10 s, sin pista de audio, CRF ~26–28 / ~2–4 Mbps (o convertir el GIF con HandBrake o
  `ffmpeg -i in.gif -movflags +faststart -pix_fmt yuv420p -an out.mp4`).

### 4.3 Límites

| Dónde                       | Límite                                                  | Consecuencia                                                                |
| --------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------- |
| Cloudflare Pages (previews) | 25 MiB por archivo                                      | Un archivo más grande rompe el deploy del preview                           |
| GitHub                      | 50 MB avisa, 100 MB rechaza; sin LFS desde el CMS       | Un video largo ni siquiera se puede guardar                                 |
| Repo                        | Hoy `src/content/proyectos` pesa 78 MB                  | Cada loop queda en la historia de git para siempre, aunque después se borre |
| DonWeb                      | Cuota de disco del plan (a confirmar) y subida por FTPS | El deploy es incremental: un loop se sube una vez                           |
| CMS                         | `max_file_size` por campo                               | Lo frena antes de subir, con un mensaje                                     |

Propuesta: **8 MB por loop y 10 MB por GIF**, en el CMS y en el build. Con eso entra holgado
cualquier loop razonable y queda lejos del límite de Cloudflare. Los videos largos (videoclips, documentales)
siguen en YouTube/Vimeo, nunca en el repo.

Apache sirve MP4 con soporte de rangos (`Range`), que Safari necesita. En `public/.htaccess`
habría que sumar `ExpiresByType video/mp4` y `video/webm` (y un `AddType` dentro de
`<IfModule mod_mime.c>` por las dudas).

## 5. Cómo se ve la página del 111

### 5.1 Desde 48rem, «Más info»

```
 PROYECTOS            INFO              CONTACTO               ES/EN
                              [dado]
┌──────────────┐  ┌──────────────────────────────────────────────────┐
│ 111          │  │                                                  │
│              │  │      VIDEO PRINCIPAL (16:9, ancho de columna)    │
│ Primer       │  │      miniatura + ▶  →  iframe al hacer clic      │
│ proyecto...  │  │                                                  │
│              │  └──────────────────────────────────────────────────┘
│ Partes del   │  ┌────────┬────────┬────────┬────────┐
│ proyecto     │  │ foto   │ LOOP   │ foto   │ foto   │  collage: fotos y
│ Fotos        │  │        │ (mudo) ├────────┴────────┤  loops, máx. 8,
│ Vídeos       │  ├────────┴────────┤ foto            │  sin videos de YouTube
│ Proceso      │  │ foto            │                 │
│              │  └─────────────────┴─────────────────┘
│ Créditos ... │  Fotos     foto · foto · loop · foto ...   (orden del editor)
│              │  Vídeos    ▶ Visualizer 1 · ▶ Visualizer 2 · ... (fachadas)
│ Menos Info   │  Proceso   ...
│ VOLVER       │
└──────────────┘                    GALOPE
```

### 5.2 Mobile (una columna)

```
PROYECTOS INFO CONTACTO ES/EN
          [dado]
111
▶ VIDEO PRINCIPAL (16:9)        ← decisión abierta (§ 8): ¿antes o después del panel?
Descripción, partes, créditos
Collage (2 columnas)
Fotos / Vídeos / Proceso
[Menos Info | VOLVER]  (barra fija)
```

### 5.3 «Menos info» (desde 48rem)

El video principal pasa a todo el ancho, como el collage. El título fijo arriba a la izquierda
quedaría encima del video: o el video arranca debajo de la franja del título, o deja libre esa
esquina como hace el layout `FULL` del collage. Lo resuelvo en la implementación con una
captura para Caro; no cambia el modelo.

## 6. Cada pieza

**Video principal.** El editor pega lo que tenga: un link o el código para insertar. En el build,
`toVideoSource` decide:

| Lo que se pega                                                             | Qué se ve                                                                                     |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Link o código de **YouTube** o **Vimeo** (también `youtube.com/embed/…`)   | Fachada: miniatura + ▶; al clic, el iframe (`youtube-nocookie.com` / Vimeo `dnt=1`, como hoy) |
| Código o link de otra plataforma **de la lista** (las que use Galope, § 8) | Igual, con el `src` de esa plataforma, siempre que tenga una URL de embebido estable          |
| Cualquier otro link `https` (Instagram, Drive, la web del artista…)        | La miniatura (obligatoria) con ▶ y «Ver en <dominio> ↗», que abre el video en otra pestaña    |
| Algo que no es un link ni un código con `src` `https`                      | El build falla con un mensaje claro (y el preview lo muestra antes de publicar)               |

El código para insertar **nunca se pega tal cual en la página**: solo se usa su `src`, y solo si
la plataforma está en la lista. Meter HTML ajeno sin filtrar abriría la puerta a scripts y a
rastreadores que el sitio hoy no tiene (no hay banner de cookies para embebidos). Cada plataforma
que se sume a la lista se revisa una vez (variante sin cookies, parámetros de autoplay) y queda
en el código.

La miniatura de la fachada:

- `poster` si el editor subió una (optimizada por Astro, con `fetchpriority="high"`: pasa a ser
  el LCP de la página en lugar de la foto más grande del collage).
- Si no, para YouTube, `https://i.ytimg.com/vi/<id>/hqdefault.jpg` (sin cookies). Para Vimeo y
  las demás no hay miniatura sin pedirla a su API en el build, así que **piden `poster`**; un
  Vimeo sin poster cae al iframe lazy de hoy.
- Sin JS: el botón es un link al video. Con JS: el iframe. El nombre accesible es «Reproducir:
  <título>» (o «Ver en <dominio>» cuando es un link).
- No se repite en la sección Vídeos aunque también esté en la galería (se saltea por URL).

**Un MP4 propio como video principal** (sin YouTube ni nada): posible solo para piezas cortas,
porque el límite de 25 MiB por archivo de Cloudflare Pages y los 100 MB de GitHub dejan afuera
cualquier videoclip completo. No lo incluyo; si hace falta, es el mismo componente del Loop con
sonido y controles.

**Collage.** Entran fotos (GIF incluidos) y loops, en orden, hasta 8 (`MAX_IMAGES`). Un GIF
usa su propia proporción, que Astro ya conoce; se recorta con `focus` como cualquier foto. Los videos de YouTube/Vimeo
**no** entran: un iframe en el collage pesa, no se puede recortar con `focus` y pelea con el
hover y el drift. El loop usa la proporción de su `poster` para el layout (`collage.ts` no
cambia), muestra el poster mientras carga, se reproduce solo cuando está en pantalla (el mismo
`IntersectionObserver` de `src/scripts/motion.ts`) y se pausa fuera de pantalla y con la
pestaña oculta. Las animaciones de entrada, hover, drift y parallax son las mismas: se aplican
al contenedor.

**Secciones Fotos / Vídeos / Proceso.** Cada una muestra los elementos de su `part`, en el orden
de la galería, sean del tipo que sean. Un link de «Partes del proyecto» aparece si su sección
tiene algo, como hoy. Los videos de las secciones también van con fachada: 9 iframes de YouTube
son varios MB de JS aunque sean lazy.

**Visor.** Abre fotos y loops (el loop, en grande, con controles nativos y sin sonido porque no
tiene). Los videos de YouTube/Vimeo no entran al visor: tienen su propia pantalla completa. Los
índices del visor pasan a contar solo fotos y loops.

**Scroll horizontal.** Las columnas ya usan `minmax(0, 1fr)`. `<video>` e iframe van con
`width: 100%` y `aspect-ratio`, nunca con su ancho intrínseco, para no traer de vuelta el
scroll horizontal que se arregló.

**Accesibilidad.** Todo elemento lleva texto: `alt` en fotos y loops, `title` (o el de respaldo)
en videos. Un loop de más de 5 s que se mueve solo necesita una forma de pausarlo (WCAG 2.2.2):
un botón chico de pausa/play en cada loop, visible con foco y hover, y siempre visible en las
secciones. Con `prefers-reduced-motion: reduce` los loops **no** arrancan solos: se ve el poster
con el botón de play. Los GIF hacen lo mismo con su primer cuadro (§ 4.2).

**i18n.** Se traducen `alt` de fotos y loops y `title` de videos y del video principal. URLs,
archivos y `part` se duplican. Las claves `project.play`, `project.pause` y `project.loop`
van al diccionario de `src/lib/i18n.ts`.

**Rendimiento.** `preload="none"` en los loops, poster como imagen optimizada (Astro), nada de
iframes hasta el clic. El objetivo de Lighthouse ≥ 90 en mobile se mide en el preview del 111
con 2–3 loops en el collage.

**Cómo llega el MP4 al sitio.** Astro no copia los archivos que están al lado del `index.md`
salvo que alguien los importe. Un `import.meta.glob('/src/content/proyectos/*/*.{mp4,webm}',
{ query: '?url', import: 'default', eager: true })` le da a cada uno una URL con hash en
`/_astro/` (caché de un año, como el resto). El nombre del campo `video` se resuelve contra ese
mapa; si no está, el build falla.

## 7. Qué no cambia

La portada (`cover`) sigue siendo una imagen: el listado y el dado no se tocan. La home ya tiene
`featuredVideo` (una URL): podría usar la misma fachada, pero queda fuera de este plan.

## 8. Decisiones abiertas

Para **Galope**:

1. ¿Cuál es el video principal del 111, y **dónde está**: uno de los 9 de YouTube, otro link, o
   un código para embeber? ¿De qué plataformas suelen ser sus videos además de YouTube y Vimeo
   (Instagram, TikTok, Drive…)? Con eso armo la lista de plataformas que se embeben.
2. ¿Tienen loops o GIF del 111 (o de otros) para cargar? Los GIF chicos entran directo; para
   los largos conviene MP4.
3. En mobile, ¿el video principal va **arriba de todo** (antes del texto) o después de la
   descripción? Recomiendo arriba, justo debajo del título.
4. ¿Los videos de YouTube se ven en la sección Vídeos aparte (lo que propongo por defecto) o
   prefieren mezclarlos entre las fotos? El modelo permite las dos cosas proyecto por proyecto.
5. ¿Quieren títulos para cada video («Visualizer 1 — …»)?

Para **Caro** (decididas el 2026-12-04, todas como recomendaba el plan: `sharp` declarado,
8 MB por loop y 10 MB por GIF, poster obligatorio en los loops, hasta 3 loops en el collage,
un botón de pausa por loop y lista cerrada de plataformas; el disco de DonWeb queda por
confirmar):

6. ¿Declaramos `sharp` en `package.json` para sacar el primer cuadro de los GIF? Ya viene con
   Astro (no suma peso). Sin eso, el editor carga la imagen fija a mano.
7. ¿8 MB por loop y 10 MB por GIF están bien? ¿Cuánto disco tiene el plan de DonWeb?
8. ¿Poster obligatorio para los loops? Sacar el primer cuadro en el build pediría `ffmpeg`
   (una dependencia nueva, y en el CI). Recomiendo obligatorio.
9. ¿Tope de loops en el collage (p. ej. 3) por rendimiento en mobile?
10. ¿Botón de pausa por loop, o uno general de «pausar movimiento» para todo el sitio?
11. ¿Vale la lista cerrada de plataformas embebibles (y link para el resto), en vez de pegar el
    código de embebido tal cual?

## 9. Migración del contenido existente

Un script de una sola vez (`scripts/migrate-gallery.mjs`, se borra en el PR siguiente) que, en
los 13 proyectos, en `index.md` **y** `index.en.md`:

- agrega `type: foto` a cada elemento de `gallery`;
- pasa cada URL de `videos` a la galería como `{ type: video, url, part: videos }`, al final y
  en el mismo orden, y borra `videos`.

Los dos archivos se transforman igual, así el emparejamiento por posición del inglés no se
corre. Mientras tanto Zod podría aceptar elementos sin `type` (como `foto`), pero no hace falta
si el script y el esquema nuevo van en el mismo PR. **Antes de mergear: que no haya borradores
abiertos en el CMS** (`cms/*`). Un borrador viejo publicado después traería el formato viejo y
su PR fallaría en el CI (nunca llega a producción, pero Galope vería un error).

## 10. Riesgos

| Riesgo                                                                                                   | Cómo lo bajo                                                                      |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Sveltia no traduce bien campos dentro de `types` con `multiple_files`                                    | Paso 0: probarlo en un borrador real antes de tocar código                        |
| El CMS no muestra bien elementos sin `type`                                                              | La migración agrega `type` a todo                                                 |
| Sintaxis exacta de `max_file_size` por campo no confirmada                                               | Paso 0; si falla, el límite queda solo en el build                                |
| Loops pesados: repo que crece para siempre, Lighthouse en mobile                                         | 8 MB por archivo, `preload="none"`, tope en el collage, guía de exportación       |
| Choque con la sesión que hoy toca `Collage.astro`, `ProjectList` y `global.css` (protección de imágenes) | Los pasos 3–4 van después de que eso se mergee                                    |
| El video principal en «Menos info» tapa el título                                                        | Se resuelve con capturas en el PR del paso 1                                      |
| Cambios en las páginas de la spec (§ 5.3, § 6.1)                                                         | Se actualizan en el mismo PR que cada paso, más `CLAUDE.md`                       |
| Dependencia de la miniatura de YouTube (`i.ytimg.com`)                                                   | Si falla, la fachada muestra el color de placeholder y el botón sigue funcionando |
| Un GIF pasa por JPEG/PNG en algún lado y sale como tira de cuadros                                       | `cover`, miniaturas y posters no aceptan GIF; el GIF solo sale como WebP          |
| GIF pesados en el collage del listado (`ProjectList`)                                                    | Un solo ancho, tope de 10 MB, `loading="lazy"`; se mide en el preview             |
| Código de embebido con algo más que un iframe                                                            | Solo se lee el `src`, y solo de plataformas de la lista                           |

## 11. Pasos y estimación

Cada paso es un PR chico (< ~400 líneas), en este orden. El paso 1 ya resuelve lo más
importante del 111 y no depende del resto.

| #   | Paso                                                                                                                                         | PR                                                    | Estimación |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ---------- |
| 0   | Prueba en el CMS: `types` + i18n `multiple_files` + `max_file_size` por campo, en un borrador de prueba (sin mergear)                        | —                                                     | 0,5 día    |
| 1   | `featuredVideo` (Zod + CMS + EN): link o código, lista de plataformas, fachada o link con miniatura; arriba del collage                      | `feat(project): show a main video above the collage`  | 1,5 días   |
| 2   | Galería con tipos Foto/Video, `part` con `videos`, migración de los 13 proyectos, fachada en la sección Vídeos, fuera `videos`               | `feat(content): mix photos and videos in the gallery` | 1,5 días   |
| 2b  | GIF en Foto: WebP animado en un ancho, primer cuadro con sharp, pausa y movimiento reducido, tope de 10 MB                                   | `feat(project): play animated GIFs in the gallery`    | 1 día      |
| 3   | Tipo Loop: archivo + poster, resolución de la URL, componente con pausa/reduced motion, en secciones y visor; límites de tamaño, `.htaccess` | `feat(project): add short muted loops to the gallery` | 1,5 días   |
| 4   | Loops en el collage (en pantalla → play, fuera → pausa)                                                                                      | `feat(collage): play loops in the collage`            | 1 día      |
| 5   | Guía de carga, spec, `CLAUDE.md`, ADR (GIF y MP4, y embebidos por lista) y carga del 111 con Galope; Lighthouse en el preview                | `docs: ...` / `content: ...`                          | 0,5 día    |

**Total: ~7,5 días** de trabajo, más lo que tarde Galope en mandar loops y elegir el video. Los
pasos 2b y 3 son independientes: si Galope solo usa GIF, el 3 (Loop en MP4) puede esperar.
