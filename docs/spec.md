# GALOPE — Especificación del sitio

> **Estado: BORRADOR v1 (2026-11-10).** La fuente de diseño es el Figma
> [`landing-web-2026`](https://www.figma.com/design/r88udpRUzzHIVJF9xv56c6/landing-web-2026), en
> las páginas **[actualizado] home**, **[actualizado] proyectos** y **[actualizado] estilos y
> componentes**. Las páginas viejas del mismo archivo («PROYECTOS», «DISEÑO WEB») y el PDF del
> 14/8 ya no son referencia. Lo que todavía no se sabe está marcado **A definir** y figura en
> § 13. Si este documento y `CLAUDE.md` no coinciden, se pregunta antes de seguir.

## 1. Qué es

Es el portfolio web de **GALOPE**, una dupla creativa de Buenos Aires que trabaja en
proyectos audiovisuales vinculados a la música: videoclips, documentales, visualizers, sesiones
en vivo y diseño gráfico. Está en actividad desde 2023.

Objetivos:

1. Mostrar el catálogo con una identidad visual propia: collages con movimiento y un dado que
   lleva a un proyecto al azar.
2. Que Galope publique y edite contenido **por su cuenta**, sin un desarrollador.
3. Que el costo sea **cero**: todo en planes gratuitos y en cuentas de Galope.

## 2. Alcance

**Entra:**
- Sitio estático con home, listado de proyectos, detalle de proyecto, info, contacto, guía de
  estilos interna y 404.
- **Español e inglés** (ES/EN), con la traducción al inglés generada automáticamente y
  revisable (§ 4.1).
- CMS en `/admin` (Sveltia) con borradores y una preview por borrador.
- Deploy automático a producción (DonWeb) cuando se mergea a `main`.
- Guía de carga para el cliente (`docs/guia-carga.md`).

**No entra:**
- Servidor, base de datos, SSR o cualquier servicio pago.
- Reproductor de video propio: los videos se embeben de YouTube o Vimeo y no se suben archivos.
- Blog o noticias.
- Formulario de contacto y buscador: **A definir** (§ 13).

## 3. Stack e infraestructura

| Pieza | Elección | Notas |
|---|---|---|
| Framework | Astro (última estable), TypeScript `strict` | `output: 'static'` |
| CMS | Sveltia CMS (compatible con Decap, basado en Git) | Se carga por CDN en `/admin`. Backend GitHub, `editorial_workflow`, i18n |
| Auth del CMS | Cloudflare Worker con `sveltia-cms-auth` | OAuth App de GitHub a nombre de Galope |
| Traducción | Traducción automática del CMS con Google Gemini (plan gratis) | La API key es de Galope y se carga una vez en Ajustes de Sveltia: queda en el navegador de quien edita, no en el repo |
| Hosting | DonWeb, hosting compartido (Apache) | Solo archivos estáticos |
| Deploy | GitHub Actions → FTPS (`SamKirkland/FTP-Deploy-Action`) | En cada push a `main` |
| DNS | DonWeb (`ns1`/`ns2.donweb.com`) | El dominio sigue registrado en GoDaddy; sólo se delega el DNS (ADR 0007) |
| Previews | Cloudflare Pages | Una por rama `cms/*` y una por PR de código. `noindex` |
| Analítica | Cloudflare Web Analytics + Google Tag Manager | Solo en producción. Cloudflare no usa cookies; los tags de GTM pueden usarlas (ADR 0008) |
| Animación | Motion (motion.dev): `animate`, `inView`, `stagger` | La deriva va en CSS y el parallax en `src/scripts/motion.ts` |

Las cuentas de GitHub, Cloudflare, DonWeb, GoDaddy y Google (Gemini) son de Galope. Caro administra el
repo. Las decisiones de infraestructura quedan en `docs/adr/`.

## 4. Flujo editorial

1. Galope entra a `/admin`, se loguea con GitHub y crea o edita un proyecto en español.
2. Para el inglés, aprieta el botón de traducción automática del CMS. Revisa el texto y lo
   corrige si hace falta (§ 4.1).
3. Al guardar, Sveltia crea una rama `cms/<colección>/<slug>` con el borrador.
4. Cloudflare Pages publica una **preview** de esa rama con `noindex`.
5. El build valida el contenido con Zod. Si un dato está mal, falla la preview y **nunca
   producción**.
6. Galope aprieta «Publicar». El borrador se mergea a `main` y la Action despliega a DonWeb.

Commits del CMS: tipo `content` (Conventional Commits). Nadie toca a mano las ramas `cms/*`.
Al «Publicar», el CMS mergea el PR del borrador. Si el CI todavía está corriendo, activa el
auto-merge y espera a que termine, así que el repo necesita «Allow auto-merge» prendido: un
check en rojo no publica.

### 4.1 Traducciones

- El español es el idioma por defecto y el que se carga primero. El inglés se genera con
  Gemini desde el CMS y queda guardado en el repo como texto normal, así que se puede editar.
- La traducción **no** se genera en el build: así el build no depende de una API externa y los
  textos en inglés no cambian solos.
- Si falta el inglés de un campo, se muestra el español. El build avisa pero no falla.
- Los textos fijos de la interfaz (nav, «Más Info», «VOLVER», etc.) se traducen una sola vez
  a mano en un diccionario del código.
- URLs: el español va sin prefijo (`/proyectos/111`) y el inglés con `/en/` (`/en/projects/111`).
  El selector `ES/EN` lleva a la misma página en el otro idioma.
- No se traducen los títulos de proyecto, los nombres propios ni los créditos.

## 5. Páginas

### 5.0 Común a todas

- **Nav** en una fila arriba: `PROYECTOS · INFO · CONTACTO · ES/EN`, un ítem por columna de la
  grilla. El activo va en rojo y subrayado (Bold 13).
  - **El nav va también en el detalle de proyecto**, aunque los frames `Proyecto — más info` y
    `Proyecto — menos info` del Figma no lo dibujen. En todo el archivo hay una sola instancia
    del componente `Header`, y está en el frame del listado; por eso ahí el panel arranca en
    `y = 12`, por encima de donde iría la fila del nav. Decidido el 2026-11-13: manda esta
    sección, el nav se queda, y el panel empieza justo debajo de él. Si en algún momento se
    saca, `VOLVER` pasa a ser la única salida de la página.
- **Dado** arriba al centro, debajo del nav. Es la animación del diseño (el dado rueda por sus
  seis caras): en la página de espera rueda todo el tiempo. En el nav (decidido en la reunión
  del 2026-12-02) va al 75 % del tamaño del diseño, queda siempre a la vista al scrollear
  (en mobile, debajo del nav hasta que se va de pantalla), rueda una vez al cargar y después
  solo se mueve con el scroll: avanza al bajar o ir a la derecha y retrocede al subir o ir a la
  izquierda. Con movimiento reducido o sin JavaScript queda quieto. Al hacer click gira y
  navega a un proyecto al azar entre los que tienen `inDice: true`. El sorteo es del lado del
  cliente.
  - **A definir**: si excluye el proyecto que se está viendo.
- **Logo GALOPE** abajo al centro (SVG vectorizado).
- Fondo negro.

### 5.1 Home (`/`)

- En el centro, imágenes o un video tomados al azar de `ajustes/home.yml`, distintos en cada
  visita. El sorteo es del lado del cliente.
- El dado lleva a un proyecto al azar, igual que en el resto del sitio.
- Cómo se disponen las imágenes (una sola, varias en collage): **A definir** con el diseño.

### 5.2 Proyectos (`/proyectos`)

- A la izquierda, la lista de proyectos agrupados por `group`, con un espacio entre grupos.
  Cada fila muestra el título (Bold 16) y, en otra columna, el `type` entre paréntesis
  (Regular 16).
- Al lado de la lista, a la derecha, va un **collage general** con imágenes de todos los
  proyectos. No pasa por debajo de la lista (en mobile va debajo de ella), como en el Figma.
  Cada portada es un link a su proyecto.
- Al pasar el mouse por un nombre, o al llegarle con el foco del teclado, se ve el collage de
  ese proyecto con un fundido de 200 ms. La fila activa va en rojo y subrayada.
- Orden: por `order` dentro de cada grupo. Los grupos y su orden los manejan los editores en
  Ajustes › Listado de proyectos (ADR 0012).
- Solo se muestran los proyectos con `visible: true`.

### 5.3 Detalle de proyecto (`/proyectos/[slug]`)

Tiene dos estados, y el toggle no cambia la URL:

- **Más info** (el estado inicial): un panel a la izquierda y el collage a su derecha, sin
  que las fotos pasen por debajo del texto (en mobile, el panel arriba y el collage debajo), con:
  - el título en rojo (Bold 16)
  - la descripción (≤ ~600 caracteres)
  - «Partes del proyecto», con los links **Fotos · Vídeos · Proceso**. Cada link hace scroll
    a su sección, debajo del collage. Si una parte está vacía, su link no aparece. Mientras se
    scrollea, el link de la sección que se está viendo queda en rojo.
  - «Créditos»: el rol y, al lado, el nombre. El nombre es un link si tiene `url`.
  - al pie del panel, uno debajo del otro: «Menos Info», que oculta el panel, y «VOLVER», que
    lleva al listado
- Desde 48rem el panel queda **fijo a la izquierda** mientras se scrollea, y el collage y las
  secciones van en la columna de la derecha. En mobile no queda fijo.
- **Menos info**: el panel se contrae (sube y se desvanece) y quedan solo el título, el
  collage, «Más Info» y «VOLVER». Desde 48rem el collage pasa a ocupar **todo el ancho de la
  pantalla**, con un layout propio que deja libres la esquina del título, el centro de arriba
  (el dado) y la esquina de abajo a la izquierda (los botones). Al cambiar de layout cada
  foto viaja desde su lugar anterior hasta el nuevo, escalonada, y el texto del panel sale y
  entra de costado, de a un bloque. Con movimiento reducido es un fundido. El título y los botones siguen fijos mientras se scrollea, y las
  secciones de abajo dejan libre esa columna.
- En mobile, «Menos/Más Info» y «VOLVER» van en una barra fija al pie de la pantalla, para que
  estén a mano en cualquier punto de la página.

Si el proyecto tiene **video principal** (`featuredVideo`), va arriba de todo en la columna
del collage, antes del collage (en mobile, después del panel), y no se repite en la sección
Vídeos. Empieza debajo del dado y del título, así el collage de abajo no deja celdas libres
para ellos, y nunca es más alto que la pantalla. Se ve así:

- YouTube o Vimeo: la miniatura con ▶; el reproductor carga recién al hacer clic y arranca
  solo. La miniatura es la que subió el editor o, en YouTube, la del video. Un Vimeo sin
  miniatura se ve con el reproductor directo.
- Cualquier otro link: la miniatura (obligatoria) con ▶ y «Ver en <sitio> ↗», que abre el video
  en otra pestaña.

Debajo del collage van las secciones **Fotos**, **Vídeos** y **Proceso**. Cada elemento de la
galería —foto o video— va a la sección que dice su `part`, en el orden de la galería, así que
una sección puede mezclar fotos y videos. Los videos se ven como el principal: miniatura con ▶,
y el reproductor recién al hacer clic. El collage muestra como máximo 8 imágenes: las fotos y
hasta 3 loops, en el orden de la galería; los videos de YouTube o Vimeo no entran en el collage
ni en el visor de pantalla completa. El video principal no se repite
abajo.

Un **loop** es un MP4 o WebM corto y sin sonido (hasta 8 MB), con una imagen fija obligatoria.
Se reproduce solo mientras está en pantalla, se frena con su botón de pausa y, con movimiento
reducido, se queda en la imagen fija. En el visor se ve con los controles del navegador. En el
collage ocupa el lugar que le da la forma de su imagen fija; entran los 3 primeros de la
galería, y el resto se ve solo en su sección.

Una foto puede ser un **GIF animado** (hasta 10 MB). Se publica como WebP animado, más liviano,
y se mueve en el collage, en su sección y en el visor. Un GIF o un loop lleva un botón de pausa,
que lo frena en toda la página: siempre visible en su sección y, en el collage, al pasar el
mouse o llegar con el teclado (en una pantalla táctil, siempre). Con movimiento reducido se ve su primer cuadro, quieto.

El «conteo» que se muestra (imágenes + videos), si se usa, **se calcula** y no se guarda.

### 5.4 Info (`/info`)

- A la izquierda, el logo chico y el texto de `ajustes/general.yml`. Algunas palabras van
  destacadas (Bold 16 subrayado).
- A la derecha, una grilla chica con las imágenes de las palabras destacadas superpuestas en
  escalera (cada una tapa una esquina de la siguiente, con una rotación leve). Al pasar el mouse
  por una palabra destacada, o al llegarle con el foco, su imagen pasa al frente derecha y un
  poco más grande, y las demás bajan al 60 %. Al salir, la grilla vuelve a su reposo.
- Texto actual: «GALOPE es una **dupla creativa** con base en **Buenos Aires.** Desde su puesta
  en activo en 2023 lleva trabajando en proyectos musicales de distinto tipo. Los encargos
  realizados han requerido de distintas búsquedas en cuanto al audiovisual y lo gráfico por lo
  que cuentan con un catálogo de **todo tipo de propuestas.**»

### 5.5 Contacto (`/contacto`)

- Email y redes de `ajustes/general.yml`. Diseño: **A definir**.

### 5.6 Estilos (`/estilos`)

- Página interna con los tokens y componentes, para revisar el diseño. `noindex`.

### 5.7 404

- Página propia. Apache la sirve con `.htaccess`.

## 6. Modelo de contenido

Todos los campos del CMS tienen una regla Zod equivalente en `src/content.config.ts`.
Marcados con 🌐: se traducen (i18n de Sveltia). El resto es igual en los dos idiomas.

### 6.1 `proyectos` (colección por carpeta)

`path: {{slug}}/index`. Las imágenes se guardan al lado del `index.md`.

| Campo | Tipo | Regla |
|---|---|---|
| `title` | string | Obligatorio. No se traduce |
| `group` | relation | Obligatorio. Uno de los grupos de Ajustes › Listado de proyectos (`ajustes/proyectos.yml`). No se traduce; si no existe, el build falla |
| `type` | select | Obligatorio. Guarda una clave; la etiqueta ES/EN sale del diccionario. Opciones: **A definir** |
| `categories` | multi-select | Opcional. Claves, como `type`. Opciones: **A definir** |
| `quote` 🌐 | string | Opcional |
| `description` 🌐 | texto | ≤ ~600 caracteres |
| `credits` | lista de `{ role 🌐, name, url? }` | `url` es opcional. Si está, tiene que ser una URL válida |
| `cover` | imagen | Obligatorio |
| `coverShape` | select: `auto` (Al azar), `vertical`, `square`, `horizontal` | Default `auto`. Forma de la portada en `/proyectos` |
| `coverFocus` | select: `center`, `top`, `bottom`, `left`, `right` | Default `center`. Recorte de la portada en `/proyectos` |
| `featuredVideo` | `{ source, title 🌐, poster }` | Opcional. `source`: un link `https` o el código para insertar (`<iframe src="…">`), del que solo se usa el `src`. `poster`: imagen, no GIF; obligatoria si el link no es de YouTube ni de Vimeo |
| `gallery` | lista de elementos con `type`: `foto` `{ image, part, focus, alt 🌐 }`, `loop` `{ video, poster, part, focus, alt 🌐 }` o `video` `{ url, title 🌐, poster, part }` | `part`: `fotos` \| `videos` \| `proceso` (por defecto `fotos` en una foto y `videos` en un video). `focus`: `center\|top\|bottom\|left\|right`. `alt` obligatorio. `url`: solo YouTube o Vimeo. `video`: un `.mp4` o `.webm` al lado de la entrada, de hasta 8 MB. `poster`: obligatorio en un loop, opcional en un video, nunca un GIF |
| `collageSeed` | número | Opcional, por defecto 0. Cambiarlo «mezcla» el collage (§ 7) |
| `order` | número | |
| `inDice` | booleano | Entra o no en el sorteo del dado |
| `visible` | booleano | Por defecto `true` |
| `date` | fecha | |

### 6.2 `ajustes/general.yml`

- Texto de info 🌐, escrito normal, sin marcas.
- Las frases destacadas: `{ phrase 🌐, image, alt 🌐 }`. Cada frase tiene que aparecer tal cual
  en el texto, o el build falla.
- Email, redes, SEO por defecto (título 🌐 y descripción 🌐) e imagen para compartir por
  defecto.

### 6.3 `ajustes/home.yml`

Imágenes al azar para la home (`{ image, alt 🌐 }`) y un video destacado opcional.

### 6.4 Catálogo inicial

En tres grupos:
- 111 · 111 (Documental) · 111 (Liveset)
- 166 · Los Epílogos (166) · 18
- 166 Deluxe · CD Morón · LVEMC · Singles

Texto de ejemplo («111 (Documental)»): «Primer proyecto de la mano de Milo J donde cubrimos la
parte audiovisual del EP. Realizamos 6 visualizers (pensados en 6 planos) dirigidos por Luca
Piñeyro y 3 videoclips (realizados en España y México) dirigidos por Ballve.»

Faltan las fotos, los videos, los créditos y los valores de tipo de cada proyecto (§ 13).

## 7. Collage

Es un punto medio entre una composición fija y una generada libremente: posiciones al azar
**dentro de un patrón**, con límites y con una composición de respaldo.

- **Patrón**: el área del collage se divide en celdas sobre la grilla de 4 columnas, por ejemplo
  4 × 3. Las zonas del dado y del logo quedan reservadas. Cada imagen ocupa una celda.
- **Tamaño**: cada imagen ocupa una celda o, según su proporción, una doble: dos celdas de alto
  si es vertical, dos de ancho si es horizontal. Cuáles van dobles y dónde cae cada una sale al
  azar, y entre las combinaciones posibles gana la que deja menos celdas vacías.
- **Grilla completa**: el patrón tiene las filas justas para las imágenes, y cada imagen llena su
  zona entera, menos un margen con las vecinas, recortada según `focus`. Las imágenes **no se
  superponen** y no quedan huecos: una grilla aleatoria, como en la página «PROYECTOS» del
  Figma.
- **Aleatorio pero estable**: el azar sale de una semilla (`slug` + `collageSeed`), así que el
  mismo proyecto da siempre el mismo collage. Se calcula en el build, sin JS para acomodar
  nada y sin saltos de layout. Si a Galope no le gusta cómo quedó, cambia el número
  «Mezclar collage» (`collageSeed`) en el CMS y lo ve en la preview.
- **Respaldo**: si con una semilla no se cumplen los límites, se prueban otras. Si ninguna
  sirve, se usa la composición fija del Figma. Nunca sale un collage roto.
- **Cantidad**: hasta 8 fotos, tomadas de `gallery` en orden (los videos no entran). El resto
  queda solo en las secciones de abajo.
- **Mobile**: el mismo algoritmo con un patrón de 2 columnas.
- **Menos info** (detalle de proyecto, desde 48rem): un tercer patrón de 4 columnas a todo el
  ancho, que reserva la celda del título, las dos del dado y la de los botones.
- El collage general del listado usa el mismo algoritmo con la portada (`cover`) de cada
  proyecto.
- Las imágenes usan `object-fit: cover` y `object-position` según `focus`.

Costo estimado: unos 2 o 3 días de desarrollo dentro de la fase 3. Corre en el build, así que
no tiene costo en servicios ni en rendimiento.

## 8. Movimiento

- Solo se animan `transform` y `opacity`.
- **Entrada**: opacity 0→1, translateY 24px→0, scale .96→1 y rotate ±1.5°→0. Dura 600 ms, con
  stagger de 80 ms y ease-out, al entrar en viewport (`inView`).
- **Deriva idle**: ±6 px / ±0.6°, en un loop de 8–12 s, con offset determinístico por índice
  (sin `Math.random` en el setup de CSS).
- **Parallax con el mouse**: profundidad entre 0.2 y 1, máximo 12 px, con lerp. Desactivado en
  touch.
- **Hover de imagen**: la imagen apuntada pasa a scale 1.03 y queda arriba, y las demás bajan
  al 60% de opacidad. Dura 250 ms.
- **Listado**: el cambio al collage de un proyecto es un fundido de 200 ms.
- **Info**: el cambio de imagen es un fundido con una rotación leve.
- **`prefers-reduced-motion: reduce`**: sin deriva ni parallax, y las entradas y cambios son
  solo un fade.
- Las animaciones se pausan fuera de pantalla y con la pestaña oculta.

## 9. Diseño y tokens

Todos los valores visuales salen de `src/styles/tokens.css` (`--color-*`, `--font-*`, `--fs-*`,
`--space-*`, `--ease-*`, `--dur-*`). No se hardcodea ningún valor en los componentes. Los
valores del Figma [actualizado] son:

| | Valor |
|---|---|
| `color/negro` | `#000000` (fondo) |
| `color/rojo` | `#C42626` (logo, dado y todo lo que no es texto) |
| `color/rojo-texto` | `#D93A3A` (todo texto en rojo y el foco; 4,62:1 sobre negro, ADR 0006) |
| `color/claro` | `#E6E6E6` (texto) |
| `color/placeholder-imagen` | `#786E5B` al 70% |
| Tipografía | Baskerville Bold y Regular. En Figma se usa Libre Baskerville como reemplazo |
| Logo | Egyptienne Com Bold Extended, vectorizado en SVG: no se carga como fuente |

Estilos de texto:

| Estilo | Uso |
|---|---|
| Nav / Bold 13 | Navegación |
| Nav / Bold 13 subrayado | Link activo del header (rojo) |
| Texto / Bold 16 | Nombres de proyecto, títulos |
| Texto / Regular 16 | Cuerpo, (Tipo), roles de créditos |
| Link / Bold 16 | Proyecto activo (rojo), VOLVER, destacados de Info |
| Link / Regular 16 | Fotos / Vídeos / Proceso, nombres en créditos, Más/Menos Info |

Grilla: 4 columnas, márgenes de 9 px y gutters de 18 px. Las pantallas se diseñaron en
1366 × 768. Mobile: adaptación propia, salvo que llegue un diseño.

Licencia web de Baskerville: **A definir**. Si no hay, queda Libre Baskerville (OFL).

## 10. Accesibilidad, performance y SEO

- `alt` obligatorio en todas las imágenes (lo valida Zod).
- Foco visible. La lista, el dado, el toggle de info, las palabras destacadas de Info y las
  secciones del proyecto se pueden usar con teclado. Todo lo que pasa con hover también pasa
  con foco.
- Contraste: el texto claro `#E6E6E6` sobre negro da 16,8:1 y cumple AA. El rojo de marca
  `#C42626` da 3,65:1: alcanza para el logo y el dado, pero no para texto de 13 o 16 px. Por
  eso todo texto en rojo usa `#D93A3A` (4,62:1), que mantiene el tono (ADR 0006). Si el texto
  queda encima de imágenes del collage, hay que revisar el contraste de nuevo.
- Lighthouse Performance ≥ 90 en mobile con el collage animado.
- Las imágenes se optimizan en el build (`astro:assets`).
- Metadatos SEO y OG desde `ajustes/general.yml`, con override por proyecto. `hreflang` entre
  ES y EN. Las previews llevan `noindex`.

## 11. Entornos

| Entorno | Dónde | Cuándo |
|---|---|---|
| Local | `npm run dev` | — |
| Preview | Cloudflare Pages | Cada rama `cms/*` y cada PR |
| Producción | DonWeb (FTPS) | Merge a `main` |

## 12. Fases

| Fase | Contenido | Tag |
|---|---|---|
| 0 | Setup: tooling, convenciones, CI | v0.1.0 |
| 1 | CMS, modelo de contenido e i18n | v0.2.0 |
| 2 | Estructura, tokens reales y páginas estáticas | v0.3.0 |
| 3 | Proyectos (listado, detalle, collage) | v0.4.0 |
| 4 | Movimiento | v0.5.0 |
| 5 | Previews y extras | v0.6.0 |
| 6 | Producción en DonWeb | v0.9.0 |
| 7 | Contenido final y entrega | v1.0.0 |

## 13. Decisiones abiertas

**De diseño**
- Cómo se disponen las imágenes o el video en la home.
- Diseño mobile (por defecto, adaptación propia).
- Cómo se ven las secciones Fotos, Vídeos y Proceso debajo del collage.

**De alcance**
- Página de búsqueda y formulario de contacto: si entran o no.
- Si el dado excluye el proyecto actual.

**De contenido (cliente)**
- Opciones de `type` y `categories` (los grupos los cargan ellos en el CMS).
- Fotos, videos, créditos (con sus URLs) y textos reales de cada proyecto.
- Email y redes reales.
- Licencia web de Baskerville.
- API key de Google Gemini (plan gratis) en una cuenta de Google de Galope.

**De infraestructura**
- Si el panel de preview del editor necesita templates propios. Sveltia los soporta con
  `registerPreviewTemplate`, pero todavía no hay ninguno.
- Dominio final y datos de DonWeb.
- Cuenta de GitHub de quienes van a editar (el backend GitHub la exige).

## 14. Antecedentes

Hubo una versión anterior del proyecto (`Documentos/Trabajo/galope`, con Decap y Vercel →
DonWeb, bilingüe y una home en forma de lista). Este proyecto la **reemplaza** con el stack y
el diseño de este documento. No se migra código, pero se puede consultar cómo resolvió el
bilingüe. Si alguna decisión de esa versión vuelve a aparecer, se registra como ADR.
