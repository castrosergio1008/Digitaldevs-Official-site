# Design Doc: Vista previa real de proyectos (capturas + fallback)

- **Autor:** forge-architect (APEX FORGE)
- **Estado:** Approved
- **Fecha:** 2026-12-08
- **Decisor:** apex-forge (Comandante)
- **Stack:** Next.js 15.5 App Router + React 19 + TS strict + Tailwind v4 + `next/image` (sin cambios de stack)

> **Decisión del Comandante (2026-12-08):** aprobado. `e2e/portfolio.spec.ts` pasa de
> "recomendado" a **obligatorio** (el patrón e2e ya existe y valida la sección). El resto de valores
> (viewport 1280×720, 1120×630 WebP q80 ≤60 KB, `aspect-video`, fallback intacto, Task Manager API
> sin captura) quedan congelados.

---

## 0. Resumen para el cliente

Hoy cada tarjeta de proyecto muestra un **mock estilizado** (gradiente + barra de ventana +
terminal). El cliente quiere ver **capturas reales** de cada proyecto, y que cuando no haya
captura se mantenga el mock actual.

Decisión: se añade un campo opcional `preview` a cada proyecto. Si existe, la tarjeta muestra
la captura; si no, muestra el mock de siempre. Se capturan los 4 sitios que están vivos
(SaaSify, Admin Dashboard, Portfolio Personal, D'Adriana Tienda). **Task Manager API está caída
(HTTP 500)** y no se captura ni se inventa: conserva el mock.

Las capturas originales son **fotos del sitio tomadas el 2026-12-08**; la de D'Adriana Tienda se
tomó el 2026-12-09. Pueden quedar desactualizadas si el sitio cambia (ver §6 y §10).

---

## 1. Contexto y problema

`src/components/Portfolio.tsx` pinta 5 tarjetas desde `projects` (`src/lib/content.ts`). La parte
superior hoy es un bloque `h-40` con gradiente (por `HINTS`), 3 puntos de ventana y un mock de
terminal (`$ digital-devs build --{tag}` / `✓ {title}`). Cada tarjeta es un `<a>` a `p.url` y
luego muestra tag, título, descripción, tech y "Ver proyecto en vivo".

Problema: el mock no muestra el proyecto real; el visitante no puede hacerse una idea visual del
resultado. El cliente ya eligió el enfoque: **capturas reales + fallback** al mock actual.

Estado de URLs (verificado con `curl` el 2026-12-08; dadriana el 2026-12-09):

| Proyecto | URL | Estado |
|---|---|---|
| saasify | `https://saasify-landing-mu.vercel.app/` | 200 |
| taskmanager | `https://task-manager-api-tau-roan.vercel.app/` | **500** (caída) |
| dashboard | `https://dashboard-admin-mu-beige.vercel.app/` | 200 |
| portfolio | `https://portafolio-ten-zeta-22.vercel.app/` | 200 |
| dadriana | `https://dadriana-tienda.vercel.app/` | 200 |

---

## 2. No-objetivos

- No capturar ni fingir una imagen de **Task Manager API** (está caída). No hay placeholder
  inventado: se usa el fallback.
- No cambiar el contenido de las tarjetas (tag, título, descripción, tech, CTA) ni el `<a>`.
- No añadir lightbox, zoom, carrusel ni visor de capturas.
- No capturar `fullPage` (ver §4.3): solo el viewport superior.
- No forzar tema claro/oscuro en las capturas: cada sitio se captura con su propio tema por
  defecto.
- No tocar `next.config.ts`, `globals.css`, `Header.tsx`, `page.tsx` ni el CSP (ya permite
  `img-src 'self'`, que cubre `/_next/image`).
- No añadir JSON-LD ni cambiar metadatos.

---

## 3. Requerimientos

Funcionales:
1. Si `Project.preview` está presente, la tarjeta muestra esa imagen en el bloque superior.
2. Si `Project.preview` está ausente, la tarjeta muestra **exactamente** el mock actual.
3. El `<a>`, tag, título, descripción, tech y CTA se conservan sin cambios.
4. Contenido y rutas en `src/lib/content.ts`.

No funcionales:
- **Rendimiento:** cada captura ≤ **60 KB** (objetivo), sin CLS (dimensiones fijas +
  `aspect-video`), `loading="lazy"`, `sizes` declarado. No debe empeorar LCP.
- **Accesibilidad:** `alt` descriptivo por captura; sin texto superpuesto a la imagen (el tag y el
  título van debajo, por lo que no hay problema de contraste); `prefers-reduced-motion` intacto
  (las capturas son estáticas y `Reveal` ya lo respeta).
- **Compatibilidad:** `next/image` sirve WebP a Safari 14+ y Chromium; mismo patrón que
  `Team.tsx`.
- **Honestidad:** las capturas quedan fechadas en el código y en este doc.

---

## 4. Solución propuesta

### 4.1 Modelo de datos (`src/lib/content.ts`)

```ts
export type Project = {
  key: ProjectKey
  title: string
  tag: string
  type: string
  url: string
  description: string
  tech: string[]
  /** Public ASCII path to a real screenshot of the live site. Absent → styled fallback. */
  preview?: string
}
```

- Nombre del campo: **`preview`** (no `image`): expresa "vista previa" y no colisiona con el
  `image` de `TeamMember`.
- Criterio de uso: **si `preview` existe, se muestra la captura; si no existe, se muestra el
  fallback**. No hay más condiciones (no se comprueba en runtime si el archivo existe: lo
  garantizan los tests y el script de captura).
- Se añade `preview` a `saasify`, `dashboard`, `portfolio` y `dadriana`. `taskmanager` queda
  **sin** `preview`.

### 4.2 Assets (valores exactos)

| Concepto | Valor |
|---|---|
| Carpeta | `public/projects/` |
| Nomenclatura | `<project-key>.webp` (ASCII, kebab-case): `saasify.webp`, `dashboard.webp`, `portfolio.webp`, `dadriana.webp` |
| Captura (Playwright) | viewport **1280×720**, `deviceScaleFactor: 1`, **viewport-only** (`fullPage: false`) |
| Dimensiones finales | **1120×630** (16:9, mismo ratio que la captura: no hay recorte) |
| Formato | **WebP**, `-strip`, `-quality 80` |
| Peso objetivo | **≤ 60 KB** por captura (el script falla si alguna supera **80 KB**) |

Comando de conversión exacto (ImageMagick 7, ya instalado):

```bash
magick - -resize 1120x630 -strip -quality 80 public/projects/saasify.webp
```

(`-` = stdin; el script le pasa el buffer PNG del screenshot.)

### 4.3 Captura: viewport-only, tema nativo, timeout

- **Viewport-only**, no `fullPage`: el bloque es un *teaser* del hero; una captura completa
  alargaría la imagen y reduciría el texto.
- **Tema:** no se fuerza. Se captura con el tema que el sitio aplica por defecto (Playwright por
  defecto emula `colorScheme: light`); no se inyecta CSS ni se alterna `prefers-color-scheme`.
- **Viewport:** 1280×720 (16:9). `deviceScaleFactor: 1` (el redimensionado a 1120×630 evita
  peso innecesario).
- **Carga:** `page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 })`.
  **Desviación del Comandante (2026-12-08):** el script añade `SETTLE_MS = 2000` de espera tras
  `networkidle` para evitar capturas con animaciones a medias (p. ej. el spinner de Recharts en el
  dashboard). Documentado en `scripts/capture-projects.mjs`.
- **Fallos:** si `goto` lanza o `response.status() >= 400`, **no se escribe archivo**, se registra
  el error y el script termina con **exit code 1** (así CI lo detecta). El proyecto conserva el
  fallback. Nunca se reutiliza una captura vieja en silencio.

Script nuevo: **`scripts/capture-projects.mjs`**, ejecutado con:

```bash
node scripts/capture-projects.mjs
```

Manifest (se mantiene sincronizado con `content.ts`; `taskmanager` no está, a propósito):

```js
const TARGETS = [
  { key: 'saasify',   url: 'https://saasify-landing-mu.vercel.app/',       out: 'public/projects/saasify.webp' },
  { key: 'dashboard', url: 'https://dashboard-admin-mu-beige.vercel.app/', out: 'public/projects/dashboard.webp' },
  { key: 'portfolio', url: 'https://portafolio-ten-zeta-22.vercel.app/',   out: 'public/projects/portfolio.webp' },
  { key: 'dadriana',  url: 'https://dadriana-tienda.vercel.app/',         out: 'public/projects/dadriana.webp' },
]
```

Orden por cada target: `chromium.launch()` → `newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })`
→ `goto` → validar status → `screenshot({ fullPage: false, type: 'png' })` → `magick` (stdin) →
comprobar peso. Añadir a `package.json`: `"capture:projects": "node scripts/capture-projects.mjs"`.

### 4.4 Componente (`src/components/Portfolio.tsx`)

- Añadir `import Image from 'next/image'`.
- Añadir junto a `HINTS`:

```ts
const PREVIEW_ALTS: Record<ProjectKey, string> = {
  saasify: 'Captura de la landing page de SaaSify',
  taskmanager: 'Captura de Task Manager API',
  dashboard: 'Captura del panel de administración Admin Dashboard',
  portfolio: 'Captura del sitio portfolio personal',
  dadriana: "Captura de la tienda en línea D'Adriana Tienda",
}
```

- Sustituir el bloque `h-40` por:

```tsx
{p.preview ? (
  <div className="relative aspect-video w-full overflow-hidden bg-surface">
    <Image
      src={p.preview}
      alt={PREVIEW_ALTS[p.key]}
      width={1120}
      height={630}
      sizes="(max-width: 640px) 100vw, (max-width: 1152px) 50vw, 544px"
      loading="lazy"
      decoding="async"
      className="h-full w-full object-cover"
    />
  </div>
) : (
  <div className={`relative flex aspect-video w-full items-center justify-center bg-gradient-to-br ${grad} p-6`}>
    {/* ...contenido actual intacto: barra de 3 puntos + mock de terminal... */}
  </div>
)}
```

Decisiones:
- **`aspect-video` (16:9) en ambas ramas.** La tarjeta pasa de `h-40` (160 px) a 16:9: ~306 px de
  alto en desktop (columna ~544 px) y ~193 px en móvil. Así las 5 tarjetas **mantienen la misma
  altura** aunque una tenga captura y otra fallback. Es un cambio visual consciente y reversible.
- **`object-cover`** (la imagen ya es 16:9, por lo que no recorta; el `cover` cubre futuros
  assets con otro ratio).
- **`next/image` con `width`/`height` fijos** → sin CLS.
- **Sin texto superpuesto** a la imagen: el tag y el título van en el cuerpo de la tarjeta.
- `HINTS` se sigue usando **solo para el fallback** (`grad`). `taskmanager` conserva su gradiente
  `from-cta to-coral` y su hint `GET /api/tasks`.
- Se conserva el `<a href={p.url} target="_blank" rel="noreferrer">` y todo el cuerpo.

### 4.5 Diagrama

```mermaid
flowchart TD
  A[Project] --> B{preview definido?}
  B -- sí --> C[next/image 1120x630<br/>aspect-video + object-cover<br/>loading=lazy + alt]
  B -- no --> D[Fallback actual<br/>gradiente HINTS + mock terminal<br/>mismo aspect-video]
  C --> E[<a href=url + cuerpo de tarjeta>]
  D --> E
```

---

## 5. Alternativas evaluadas

1. **Campo `image` en vez de `preview`.**
   - Pros: coincide con `TeamMember.image`.
   - Contras: ambiguo (¿foto del proyecto o screenshot?) y `image` ya significa "foto de persona"
     en este repo.
   - Rechazo: `preview` es más preciso y evita confusión semántica.

2. **Captura `fullPage`.**
   - Pros: muestra todo el sitio.
   - Contras: imagen muy alta y texto diminuto en una tarjeta de ~544 px; peso y CLS mayores.
   - Rechazo: el bloque es un teaser; viewport-only da una vista reconocible y ligera.

3. **Mantener `h-40` y recortar la captura con `object-cover`.**
   - Pros: no cambia la altura de las tarjetas.
   - Contras: en 16:9, un bloque de 160 px recorta ~48 % del ancho; se pierde la vista real.
   - Rechazo: 16:9 con `aspect-video` respeta la captura y unifica alturas.

4. **`<img>` manual en vez de `next/image`.**
   - Contras: pierdo optimización automática, `srcset` y el estándar del repo (`Team.tsx`).
   - Rechazo: `next/image` con dimensiones fijas es el patrón ya adoptado.

5. **Generar una imagen "de relleno" para Task Manager API.**
   - Contras: el cliente pidió capturas reales; inventar una imagen de una API caída engaña.
   - Rechazo: fallback estilizado (decisión del cliente).

---

## 6. Riesgos y mitigaciones

- **Capturas que quedan obsoletas** (el sitio cambia y la imagen no). Mitigación: el script es
  reejecutable en cualquier momento (`npm run capture:projects`); fecha de captura documentada
  en el código y en §10. Si un sitio rediseña, se vuelve a ejecutar el script.
- **Task Manager API sigue caída.** Mitigación: no se captura; fallback. Si vuelve, se añade su
  `preview` + entrada en el script y se genera la captura.
- **Una página tarda o falla en la captura.** Mitigación: `networkidle` + timeout 30 s; si falla,
  no se escribe archivo y el script sale con error (no hay captura a medias).
- **Peso excesivo.** Mitigación: 1120×630 WebP q80 y verificación de ≤ 80 KB por el script;
  revisión de Lighthouse local.
- **CLS /layout shift.** Mitigación: `width`/`height` fijos + `aspect-video`; el área reserva
  espacio antes de cargar.
- **Tarjetas más altas.** Mitigación: cambio reversible (volver a `h-40` + `object-cover`); se
  revisa el responsive en 375 px y 1280 px.
- **Desincronizar script y contenido.** Mitigación: los tests validan que todo `preview` existe
  en `public/`; el manifest del script es corto y está documentado.

---

## 7. Estrategia de testing

Vitest (`src/lib/content.test.ts`, nuevo `describe('projects')`):
- 5 proyectos; `key` únicas; `url` únicas y `https`.
- Si `preview` está presente: cumple
  `/^\/projects\/[a-z0-9-]+\.(webp|jpg|jpeg|png)$/` **y** el archivo existe en `public/`
  (`existsSync`).
- `taskmanager` tiene `preview === undefined` (fallback documentado).
- `saasify`, `dashboard`, `portfolio` y `dadriana` tienen `preview` definido.

Playwright (recomendado, nuevo `e2e/portfolio.spec.ts` o en `smoke.spec.ts`):
- `#portafolio` tiene 5 enlaces; 4 con `<img>` y 1 sin `<img>` (taskmanager).
- Cada `<img>`: `alt` no vacío, `loading="lazy"`, `naturalWidth > 0`.
- La tarjeta de taskmanager conserva el mock (texto `digital-devs build --backend`).

Quien valida: `forge-qualis` valida la estrategia; el autor ejecuta
`npm test && npm run lint && npm run typecheck && npm run build`.

---

## 8. Rollout y rollback

- Cambio pequeño en trunk, sin feature flag (contenido estático visible para todos).
- No aplica canary (sitio estático en Vercel); rollout = merge + deploy normal.
- Monitoreo post-deploy: 4 imágenes responden 200 y cargan; 0 errores de consola; LCP sin
  regresión; alt y `loading` correctos.
- Rollback: `git revert` del commit (content + componente + assets + script en una sola
  operación). Los `.webp` pueden quedar (inofensivos) o eliminarse en el mismo revert.

---

## 9. Métricas de éxito

- Las 4 tarjetas con captura muestran imagen real; la de Task Manager API muestra el mock.
- Cada captura ≤ 60 KB y servida sin 404.
- 0 errores de consola; `build/lint/typecheck/test` en verde.
- Sin CLS en el bloque de vista previa; `prefers-reduced-motion` intacto.
- Los 5 alts propuestos se publican tal cual.

---

## 10. Nota de honestidad

Las capturas originales son **una fotografía del sitio tomada el 2026-12-08**; la de D'Adriana
Tienda se tomó el **2026-12-09**. Todas con `scripts/capture-projects.mjs`.
No son una garantía de que el sitio se vea igual en el futuro: si el proyecto cambia, la imagen
puede quedar desactualizada. Se documenta la fecha en `content.ts` (comentario junto a `preview`)
y en este doc; la recaptura es un comando.

---

## Plan por archivos

| Archivo | Cambio |
|---|---|
| `public/projects/saasify.webp` | Nuevo (1120×630, WebP q80) |
| `public/projects/dashboard.webp` | Nuevo (1120×630, WebP q80) |
| `public/projects/portfolio.webp` | Nuevo (1120×630, WebP q80) |
| `public/projects/dadriana.webp` | Nuevo (1120×630, WebP q80) |
| `src/lib/content.ts` | `preview?: string` en `Project`; `preview` en saasify/dashboard/portfolio/dadriana; comentario con fecha |
| `src/components/Portfolio.tsx` | `import Image`, `PREVIEW_ALTS`, rama `preview ? Image : fallback` (fallback intacto, `h-40` → `aspect-video`) |
| `scripts/capture-projects.mjs` | Nuevo: captura + conversión + verificación de peso |
| `package.json` | Script `capture:projects` |
| `src/lib/content.test.ts` | Tests de `projects` (§7) |
| `e2e/portfolio.spec.ts` | Nuevo (recomendado): estructura de tarjetas e imágenes |

No se toca `next.config.ts`, `globals.css`, `Header.tsx`, `Footer.tsx` ni `page.tsx`.

---

## Criterios de aceptación (implementación)

1. `Project.preview?: string`; `saasify`, `dashboard`, `portfolio` y `dadriana` lo definen con
   rutas `/projects/<key>.webp`; `taskmanager` no.
2. Los 4 `.webp` existen en `public/projects/`, son 1120×630, WebP, ≤ 60 KB, nombres ASCII.
3. `Portfolio.tsx` usa `next/image` (`width`/`height`/`sizes`/`loading`/`decoding`/`alt`) cuando
   hay `preview`; el fallback reproduce exactamente el mock actual (mismos textos y gradiente) y
   ambas ramas usan `aspect-video`.
4. El `<a>`, tag, título, descripción, tech y CTA no cambian; no hay texto superpuesto a la imagen.
5. `scripts/capture-projects.mjs` captura con viewport 1280×720, `fullPage: false`, tema nativo,
   timeout 30 s, no escribe archivo si falla y sale con error; `npm run capture:projects`
   documentado.
6. Tests de `projects` en verde (pattern + existencia de archivo + taskmanager sin `preview`).
7. `npm test && npm run lint && npm run typecheck && npm run build` en verde; sin CLS ni 404 de
   imágenes.
8. Revisión obligatoria: `forge-reviewer` (LGTM). No aplica `forge-sentinel` (no hay datos
   personales, auth ni secretos nuevos).
