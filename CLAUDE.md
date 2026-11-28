# CLAUDE.md: Rekindle build guide

@AGENTS.md

## How the docs fit together

- **`AGENTS.md` + `docs/`** own the *product*: purpose, design language, interaction contracts, privacy and scope. They win on product and interaction questions.
- **This file** owns the *build*: tech stack, module boundaries, map + flight implementation, the legacy miniature rendering pipeline, media rules, **which photo belongs to which place**, team workflow and the demo checklist. It wins on those topics.
- If you change a decision here, also log it in `docs/DECISIONS.md` and tell the team.

Status: merged build guide, 2026-11-28. Current source and the latest `AGENTS.md`/interaction contracts supersede older planned implementation notes below. Place/media mapping in §5 remains the content reference. `TODO` means unresolved. Capture-date metadata is used when available; missing dates fall back to the current local upload/add day and remain editable.

---

## 1. Starting point and what we're adding

**Current merged foundation:** one persistent MapLibre globe using the dark night palette by default, with the natural day style retained optionally, real-time sunlight/night shading, sky effects, automatic zoom tilt, base 3D map buildings and geographic media tiles/stacks. The globe stays north-up; custom street decoration is removed. The phone also has My Map / Friends, the teammate’s profile/account prototype, and working photo/note/audio/video creation modules. Those flows proceed through Location search, Choose location, final place/date review and session-only Add. Building icons, city-building stacks, footprint replacement and decorative trees are removed. Verify the combined build after changes; removal alone is not a measured FPS result.

**Keep the module names distinct:** `src/places.js` is the static City/Place/render registry; `src/geocoder.js` is the Photon forward/reverse service client. `src/memory-composer.js` owns creation stages, `src/creation.js` owns the lift, `src/memory-layer.js` owns authentic fixture and session tiles, and `src/audio-recorder.js` owns explicit local capture. The add tray is separate from `src/memory-viewer.js`, which owns tap detail and explicit media playback (§9). `src/timeline.js` and its pure model own the continuous daily rail; app.js coordinates exact-day filtering, continuous historical position following and interruption.

**Media is now present:** 12 authentic team photos and two videos in `assets/memories/` lead the creation gallery, with 32 stock photos and three stock clips afterward. Capture-date metadata supplies authentic dates where available; otherwise use the current local day with `dateSource: 'upload-day'`, without blocking Add. Never copy illustrative stock dates onto authentic media. The current 12 JPEGs have no retained EXIF capture date and the two MP4s have no explicit capture-date tag, so gallery creation currently uses the upload-day fallback. Existing stock dates remain labelled demo. My Map initially seeds all 14 authentic media items at their assigned coordinates plus eight supplemental demo annotations from `src/demo-annotations.js` (six notes, two synthetic voice memos). All 22 initial map records receive explicit fictional trip dates aligned to history visits via arrangeDemoMemories() in src/demo-trip-memories.js. dateSource is demo, demoTimestamp identifies the visit, and sourceExperienceDate/sourceDateSource preserve source provenance. The viewer says Demo date. This does not change authentic media provenance, gallery records or capture metadata; supplemental writing/audio must never be attributed to Eshan. Stock photos/videos remain gallery-only. All 22 seeded fixtures restore on reload, while new session additions clear. Confirmed session records use `experienceDate` separately from `addedAt`; adapt the conceptual `experiencedOn`/`createdAt` model below deliberately when persistent records are introduced.

**Extend this. Don't rewrite it.** Keep the globe style, the glass controls and the wheel/zoom handling.

The fictional playback runs **Toronto → Barcelona → New Delhi → Toronto → Waterloo**; exact historical dates are verified only where capture metadata or the team supplies them. Upload-day fallbacks are not historical evidence. All 14 authentic media items remain available at their geographic positions at every zoom, subject to the exact-day timeline filter. New session memories use the same tile treatment. Building-miniature icons and their city stacks are no longer part of the active map.

A compact tap viewer and continuous daily timeline extend the existing map. Timeline flights use raised great-circle ribbons and a blue dot; a separate plane-icon sequence remains planned. The old miniature-generation experiment is retained as legacy reference in §7, not an instruction to restore it. Underlying MapLibre 3D building boxes remain; the merge deletes src/city.js and src/trees.js, removing custom windows, lampposts, crosswalks and trees.

---

## 2. Tech stack

| Area | Choice | Notes |
|---|---|---|
| App | **Vanilla HTML/CSS/JS ES modules** | No React/Vite/framework (AGENTS.md). |
| Map | **MapLibre GL JS 6.20.0**, globe projection | Pinned in `package.json`/`package-lock.json`. `scripts/vendor.mjs` copies the ESM build, worker and CSS into **gitignored** `assets/vendor/` on `predev`/`prebuild`. **Run `npm ci` after cloning.** Don't commit `assets/vendor/`. |
| Styles | **Default: `assets/map-style-night.json`** (dark). Retained optional day asset: `assets/map-style.json` (natural green/blue). Both derive from OpenFreeMap Liberty | Globe country/global labels hidden, borders retained; local area labels return closer to the map. Quiet roads, plain 3D boxes and Allo Medium labels. No automatic whole-style switching. Coordinate style edits with the map owner; validate both assets. |
| Space backdrop | `src/sky.js` + the "Globe backdrop" section of `src/styles.css` | Twinkling stars and an atmospheric glow sized to the globe's real on-screen radius. Fades out by zoom ~5.5. Still under reduced motion. |
| Live services | OpenFreeMap vectors, Mapzen relief and Photon public geocoding | No API keys. Photon receives queries/selected coordinates, not media. Internet required. |
| Memory tiles | Authentic photo/video fixtures, supplemental demo note/audio and new session memories via `src/memory-layer.js` | Available at all zooms, exact-day filtered and grouped into tactile overlap stacks. Separate or fan a stack before tapping an individual tile for detail. Building icons/city stacks are removed; §7 is legacy. |
| Synthetic location history | UTC stay/walk/drive/flight samples, cached OpenStreetMap/Valhalla ground polylines and great-circle flight legs | Blue dot + recent trail; fictional scenario, no real tracking or plane icon. |
| Animation | Native center-only jumpTo following during timeline scrubbing, actual tick morphing, restrained scope/placement motion | Interruptible. Respects `prefers-reduced-motion`; no queued plane flights. |
| Data | Static City/Place registry in `src/places.js`; creation library in `src/demo-library.js`; Photon in `src/geocoder.js` | No backend; creation additions are session-only. |
| Media | Active files under `assets/memories/` and `assets/demo/`; legacy unused `assets/renders/` | See §6. |
| Hosting | **Vercel**, framework preset "Other", install `npm ci`, build `npm run build`, output `dist` | `prebuild` vendors MapLibre automatically. Auto-deploys from `main`. The QR code points at the production URL. |
| Commands | `npm ci` · `npm run dev` · `npm run check` · `npm test` · `npm run build` | **Node 22+** (Vercel no longer builds on Node 20). Add every new `src/*.js` to the `check` script. |
| Target | **iPhone Safari first**, then Android Chrome, then desktop (phone frame) for the projector. | |

Ask the team before adding any other dependency.

---

## 3. Module boundaries and ownership (TODO: names)

Each person owns their files. Coordinate before editing someone else's. Shared: `src/places.js` data shapes, `src/model.js`, `CLAUDE.md`, `AGENTS.md`, `docs/`.

| Person | Area | Owns |
|---|---|---|
| `TODO` | Map, geographic memories, globe and flight trails | `src/map.js`, `src/camera.js`, `src/memory-layer.js`, `src/flight-trail.js`, `assets/map-style-night.json`, `assets/map-style.json` |
| `TODO` | Timeline + app state wiring | `src/timeline.js`, `src/timeline-model.js`, `src/timeline.css`, state/wiring parts of `src/app.js` |
| `TODO` | Memory tap detail + explicit players | `src/memory-viewer.js`, `src/memory-viewer.css` |
| `TODO` | Content, renderings, Figma, docs | `assets/renders/`, `assets/memories/`, `src/places.js`, `docs/`, `assets/README.md` |

`src/app.js` stays the composition root. It creates the map controller once and passes it into active map/creation modules. Timeline, memory viewer and any future flight module must reuse that instance. Do not install legacy `markers.js` or `footprints.js`, or restore the removed `city.js`/`trees.js` decoration. No module creates a second map. Keep CSS for each module in its own commented section of `src/styles.css`, to avoid merge conflicts (or a separate stylesheet linked from `index.html` if the team prefers).

---

## 4. Data model (build against this)

This is the proposed persistent/team memory schema; the session timeline currently reads experienceDate from the prototype records. It follows `docs/ENGINEERING.md` and adds a Place entity. The current creation flow uses `experienceDate` and `addedAt`; use available capture metadata for experienceDate, else the current local day labelled upload-day; addedAt remains an independent addition timestamp. Dates in the example below illustrate shape only.

```js
// Place = geographic context for memories; miniature renders are legacy
{
  id: 'sagrada-familia',          // kebab-case; also the render filename
  name: 'Sagrada Família',
  city: 'barcelona',              // 'toronto' | 'waterloo' | 'barcelona' | 'delhi'
  latitude: 41.4036, longitude: 2.1744,
  // Legacy render metadata, unused by the current map:
  // manifest[id].variants.day = { 240: 'assets/renders/<id>/day-240.webp', 480: …, 720: … }
  // Use srcset (240 1x / 480 2x / 720 3x). Fallback: 'assets/renders/placeholder.svg'.
  category: 'landmark',
  hero: true,                     // one of the 3 demo walk-through places
}

// Memory = one artefact attached to a place
{
  id: 'sagrada-night', placeId: 'sagrada-familia',
  type: 'photo',                  // 'photo' | 'video' | 'audio' | 'note'
  title: 'First night in Barcelona', description: '…',
  experiencedOn: '2026-11-10',    // calendar date, never converted through UTC
  createdAt: '2026-11-28T16:00:00Z',
  creator: 'You', maps: ['personal'], visibility: 'private',
  image: 'assets/memories/sagrada-familia/sagrada.jpg', alt: '…',   // photo
  video: 'assets/memories/…/x.mp4', poster: 'assets/memories/…/x.jpg', // video
  audio: 'assets/memories/…/x.m4a', durationSec: 42, transcript: '…',  // audio
}

// City = camera framing + flight endpoint (derived bounds come from its places)
{ id: 'barcelona', name: 'Barcelona', latitude: 41.3874, longitude: 2.1686 }
```

- Production timeline days will come from `experiencedOn`; the working prototype reads `experienceDate`. Every day/time in the history is selectable, including zero-memory days; only matching memories are shown. Never filter by `addedAt`.
- Use the existing `isCalendarDate`, `shiftDay` and `formatDate` from `src/model.js`. Validate fixtures in a test: ids unique, every `placeId` resolves, dates valid, media paths exist.
- **City change** = the day's city differs from the city currently in view → plane flight.

---

## 5. Places ↔ photos (content source of truth)

Original filenames are as uploaded. Initial map dates are explicit fictional scenario assignments, distinct from capture metadata. Coordinates are approximate: **verify in Google Maps** (right-click → copy coordinates). **Date rule:** use available capture-date metadata, otherwise today’s local upload/add day with `dateSource: 'upload-day'`. Dates stay editable and are not a prerequisite question. Do not treat the fallback as a verified historical capture date.

### Toronto
| Place id | Name | Media (original → repo path) | Approx lat, lng |
|---|---|---|---|
| `pho-tien-thanh` | Pho Tien Thanh | `pho.jpg`: two friends at the neon "I LOVE PHO FOREVER" window → `assets/memories/pho-tien-thanh/pho.jpg` | 43.64550, -79.41917 (verified) |
| `biidaasige-park` | Biidaasige Park | `IMG_5865.JPG`: park at dusk, white slatted tower → `…/biidaasige-park/park.jpg` | 43.6405, -79.3540 (verify) |
| `basecamp-bloor-west` | Basecamp Climbing Bloor West (677 Bloor St W) | `Climb.MOV`: 6 s, 1920×1440, 16 MB → `…/basecamp-bloor-west/climb.mp4` | 43.66383, -79.41654 (verified) |
| `77-mutual-street` | 77 Mutual Street (condo tower; dinner) | `77 Mutual Street.JPG`: dinner → `assets/memories/77-mutual-street/dinner.jpg` | 43.65624, -79.37525 (verified) |
| `glen-baillie` | 8 Glen Baillie Place (category `home`; confirm it's the apartment) | `8_Glen_Baillie.JPG`: Chinatown alley with a film crew → `…/glen-baillie/alley.jpg` | 43.65385, -79.39932 (verified) |

### Waterloo
| Place id | Name | Media | Approx lat, lng |
|---|---|---|---|
| `stc-waterloo` | STC building, UWaterloo | `IMG_7174.JPG`: the team with laptops → `…/stc-waterloo/team.jpg` | 43.4706, -80.5432 (verify) |
| `kinton-ramen-waterloo` | Kinton Ramen Waterloo (31 King St N) | `Ramen.jpg`: spicy ramen → `…/kinton-ramen-waterloo/ramen.jpg` | 43.4663, -80.5228 (verify) |
| `princess-cinemas` | Princess Cinemas | journal entry (user writing it) | 43.4655, -80.5225 (verify) |

### Barcelona
| Place id | Name | Media | Approx lat, lng |
|---|---|---|---|
| `sagrada-familia` | Sagrada Família | `Sagrada.JPG`: facade at night → `…/sagrada-familia/sagrada.jpg` | 41.4036, 2.1744 |
| `nevermind-pub` | Nevermind pub, Gothic Quarter | `Pub.jpg`: skateboard-covered ceiling → `…/nevermind-pub/pub.jpg` | 41.3805, 2.1765 (verify) |
| `encants-flea-market` | Mercat dels Encants | `Flea.JPG`: market under the mirrored roof → `…/encants-flea-market/flea.jpg` | 41.4022, 2.1866 (verify) |
| `quadriga-aurora` | Quadriga de l'Aurora (Cascada, Parc de la Ciutadella) | `Horse.MOV`: 7 s, 4K, 41 MB, **must compress** → `…/quadriga-aurora/horse.mp4` | 41.3893, 2.1874 (verify) |

### New Delhi
| Place id | Name | Media | Approx lat, lng |
|---|---|---|---|
| `dlf-emporio` | DLF Emporio, Vasant Kunj | `Dehli_Mall.JPG`: overhead dinner spread at a Daryaganj restaurant → `…/dlf-emporio/dinner.jpg` | 28.5432, 77.1563 (verify) |
| `palm-green` | Palm Green Hotel & Resort (Bakoli, GT Karnal Rd, Alipur) | `Palm_.JPG`: wedding baraat, confetti and umbrellas → `…/palm-green/wedding.jpg` | 28.8000, 77.1330 (verify) |
| `gola-sizzlers` | Gola Sizzlers, Rajouri Garden | `sizzler.JPG`: film photo of a market street (team decision: stays here) → `…/gola-sizzlers/street.jpg` | 28.6446, 77.1210 (verify) |

**Hero places (TODO, confirm):** Pho Tien Thanh, Sagrada Família, Palm Green. These get the richest memories (photo + video/audio + journal).

**Consent (PRODUCT.md privacy rule):** several photos show friends' faces (team photo, pho, wedding guests). Get an OK from those people before the public QR demo, or use other shots.

---

## 6. Media rules

- **Convert before committing.** HEIC → JPG, MOV → MP4 (H.264/AAC, `+faststart`). Safari/Chrome won't reliably play MOV or show HEIC.
- **Limits:** photos ≤ 1600 px long edge, ≤ 400 KB. Videos ≤ 1080p, ≤ 8 MB. Audio `.m4a`/`.mp3` ≤ 2 MB. Renders: see §7.
- **Never commit originals** (4K MOV, HEIC, raw render PNGs). Keep them in `work/` (gitignored).
  ```bash
  ffmpeg -i Horse.MOV -vf "scale=-2:1080" -c:v libx264 -preset veryfast -crf 26 -c:a aac -b:a 96k -movflags +faststart horse.mp4
  ffmpeg -i horse.mp4 -frames:v 1 -q:v 4 horse-poster.jpg
  magick IMG.HEIC -resize 1600x1600\> -quality 80 out.jpg
  ```
- Video: `playsinline muted loop preload="none"` plus explicit controls. Always set a poster. Audio plays **only on user action** (AGENTS.md), with progress and a duration label. Give a transcript where possible.
- `scripts/serve.mjs` serves `.webp`, `.mp4`, `.m4a`, `.mp3` and `.webm`. If you add another format, add its MIME type there too.
- Record provenance for every asset in `assets/README.md` (team-owned photo vs AI render).

---

## 7. Legacy miniature-rendering experiment — disabled

**Historical reference only.** The current app does not install building-miniature markers, city-building stacks or footprint replacement. Keep the following pipeline notes and asset provenance for the earlier experiment; they do not authorize restoring the feature or live generation. Geographic memory tiles and actual map building geometry remain active.

### Decision: pre-rendered 2D sprites, not real-time 3D models

The miniatures are **pre-rendered images**, placed as **MapLibre HTML `Marker`s**. We considered and rejected:

| Option | Why not (for this demo) |
|---|---|
| glTF models in a three.js custom layer | Adds a ~600 KB dependency. You have to sync a second WebGL camera with MapLibre's globe projection (fiddly for globe in v6). Image-to-3D model output is unreliable and needs cleanup per place. 14 models is heavy on iPhone over mobile data. Not doable well by 16:00. |
| MapLibre `fill-extrusion` of the real footprint | Used for the plain boxes of *all* buildings, but it can't show the signage and facade character the miniature reference relies on. |
| Symbol layer with `addImage` sprites | GPU-cheap, but harder to make tappable, focusable, stacked and animated. Accessibility suffers. |

**HTML markers win because:** there are only about 14 places, so DOM cost is trivial. Each marker is a real `<button>` (keyboard focus, accessible name, tap → tray). CSS handles stack rotation, press/focus states and reduced motion. No hover effects. The AI image carries the "tiny architectural model" look, and they stand out from the plain, detail-free 3D building boxes around them (DECISIONS, "Day/night globes").

**Marker settings:**
- `anchor: 'bottom'`, `pitchAlignment: 'viewport'`, `rotationAlignment: 'viewport'`: the sprite always faces the camera like a billboard and its base sits on the coordinate. A 3/4 render already shows depth, so it must not be flattened onto the tilted ground.
- `opacityWhenCovered: 0` (constructor option) so markers on the far side of the globe disappear instead of ghosting through.
- Size: a CSS variable `--mini-scale` on the marker container, updated on map `zoom` (throttled to once per animation frame). About 40 px at city zoom 11, about 88 px at street zoom 15+, clamped.
- **Zoom gathering (the tactile-stack requirement):** below zoom ~9, hide individual place markers and show **one city stack marker per city**: the hero miniature in front, other place renders and memory thumbnails fanned behind, plus a count. Tapping it flies to the city. Hide or show with a class toggle, not by recreating markers, so object identity is preserved.
- Memory thumbnails behind each miniature: up to 3, about 28 px, rotated −8°/4°/10°, `loading="lazy"`.

### Generating the renders (`npm run render`)

**Reference studied (pengzhe.ng):** each place is a static transparent WebP at 240/480/720 px (srcset 1×/2×/3×), and the same model is re-rendered in up to 7 lighting variants (day, golden, blue, night, dim, late, dawn), picked by the sun position at the place's local time. The look:
- **Camera:** a **near-frontal elevation with a slight 3/4 turn**, from about first-floor height, long lens, verticals straight. It is *not* a high isometric view.
- **Base:** a **thin pale slab** under the footprint.
- **Content:** exact signage and materials, and nothing else: no people, cars, neighbours or sky. A park becomes its signature feature on a green slab.
- **Framing:** the building fills the width with its base on the bottom edge.

**Pipeline (no npm deps; needs `magick` and an OpenAI key):**
- `scripts/miniatures.json`: one entry per §5 place, with the subject to model, its kind, and which kind of reference photo to supply. `textOnly: true` marks landmarks that can render without a photo (Sagrada Família, Encants, Quadriga).
- `scripts/render-miniatures.mjs`:
  1. **Day render:** sends the reference photos (+ an optional style anchor) to `POST /v1/images/edits` with `background: transparent`. Default model `gpt-image-2.5-sunburst`; override with `--model`/`OPENAI_IMAGE_MODEL`. `gpt-image-1` was shut down 2026-10-23.
  2. **Other variants** (`night`, `golden`) are relit edits of the day render, so geometry stays identical.
  3. **Post-processing:** if the backdrop comes back opaque, flood-fill keys it out. Then trim, centre, base on the bottom edge (4% margin), and export `assets/renders/<id>/<variant>-{240,480,720}.webp`.
  4. **Records:** writes `assets/renders/manifest.json` (paths + provenance) and `work/renders/contact-sheet.png` for review.
- Raw PNGs stay in `work/renders/`. Existing raws are reused; pass `--force` to re-render.

```bash
mkdir -p work/references/<place-id>   # put 1–4 exterior photos there (jpg/png/webp/heic)
npm run render -- --dry-run sagrada-familia                  # print prompts, no API call
OPENAI_API_KEY=… npm run render -- sagrada-familia           # first render → check style
OPENAI_API_KEY=… npm run render -- --style work/renders/sagrada-familia-day.png   # rest, matched to it
OPENAI_API_KEY=… npm run render -- --variants day,night palm-green --force          # redo one
```

**References:**
- Use the building's **exterior, without people**. For interior, food or people shots (pub, ramen, flea market, Delhi dinner, climbing gym, wedding, team photo), use a Street View / Maps screenshot of the storefront instead.
- Reference photos are uploaded to OpenAI, so never send friends' faces. Crop them out or use a different shot.
- For the Quadriga, use a frame from the horse video: `ffmpeg -ss 2 -i Horse.MOV -frames:v 1 work/references/quadriga-aurora/frame.jpg`.

**Consistency:**
- Render one hero place first and review it, then pass it as `--style` for the rest.
- Light always comes from the upper left, matching the light on the plain 3D building boxes. Make miniatures noticeably bigger and more defined than the boxes, with a soft contact shadow under the slab so they sit on the green day map.
- Use the same model and quality for the whole set.

**On the map:**
- Markers use the `day` variant.
- The tray may show the variant matching the memory's moment, e.g. `night` for the Sagrada Família night photo.
- Places without a render use `assets/renders/placeholder.svg`.

**Current Toronto renders (2026-11-28):** hand-built SVG stand-ins (`assets/renders/<id>/day.svg`) drawn by Claude from Google Street View observation, with Allo glyph outlines for signage. Generator: `work/drawings/draw.py` (gitignored; needs `fonttools` + `brotli`). The manifest marks them `standIn: true`. Replace with AI renders when a key is available; `npm run render` overwrites the manifest entry.

**Manual fallback (no API key):** `npm run render -- --dry-run` prints each prompt. Paste it into ChatGPT with the reference photo, download the PNG to `work/renders/<id>-day.png`, then run `npm run render -- <id>` with any dummy key to post-process. Existing raws aren't re-requested.

### Stretch: live generation
`api/generate.js` (a Vercel Function, Node runtime) takes the photo, calls the image API with the prompt above and returns the image. The key lives in the Vercel env var `OPENAI_API_KEY`. **Never** put it in the frontend or the repo. Presenter-only (simple passcode). The audience QR version is view-only. Keep request bodies under 4.5 MB (resize client-side first). Always have a pre-made fallback.

---

## 8. Map and continuous timeline contract

Follow `docs/INTERACTIONS.md` for the latest behavior. Every calendar day/time is traversable, including days without memories. This supersedes active-day-only skipping; exact-day memory filtering remains.

- **One map**, created once in `src/app.js` via `createMemoryMap()`. Do not mount another renderer or reintroduce building/tree decoration.
- **Timeline modules:** `src/timeline-model.js` lays out equal daily stops, counts and continuous timestamps. `src/timeline.js`/`.css` render the full-width ruler immediately above the bottom control row. Its actual ticks morph in height/width/colour around the phone centre; no stationary gold overlay or hidden tick remains. Visible mark identity survives incremental virtualization. The date label/date jump sits above the rail. Dated selections have a gold label and gold centre tick; All is the white right-end dot. A tap on a date jumps to All and a tap at All jumps back to that date; corner hints ("All →" top-right, "← date" top-left) show this. There is no separate reset button; keyboard/date-picker navigation remains. The bottom row holds profile left, My Map / Friends centre and circular plus right; profile opens upward. Pointer, wheel, keyboard and date-jump behavior must agree; respect phone scaling and reduced motion.
- **Selection:** All (`null`) is the default, at the right-end dot. The tape follows the finger: dragging right enters earlier time. Show only memory records with the chosen experienceDate; no accumulation or dimmed surrounding days. Empty-memory days remain selectable because they have location history.
- **History data:** createDemoLocationHistory({ today }) from `src/demo-location-history.js` returns startDate/endDate plus strictly sorted samples of UTC epoch milliseconds, public-place coordinates/name, arriving movement mode and demo: true. Paired stays preserve dwell; flights last 8/9/14 hours. These are deliberately fake scenario values, never photo metadata or GPS. The latest point is STC Waterloo.
- **History layer:** `src/location-history-model.js` interpolates position and recent 72-hour trail; `src/location-history.js` draws it on the existing map. Ground links use 44 offline-cached Valhalla routes over OpenStreetMap and interpolate by cumulative polyline distance. Cache/module/script: assets/demo/routes/ground-routes.json, src/demo-ground-routes.js, scripts/cache-demo-routes.mjs. Short endpoint access connectors remain explicit (up to 69m in the cache); geometry is not a GPS trace. Route duration estimates bound movement, and remaining scenario time is stationary dwell. There are no live routing calls during playback. Flights follow raised great-circle arcs with a blue dot and no plane icon. src/flight-trail.js shares MapLibre’s WebGL context, exaggerates altitude for globe-scale readability and adds no idle repaint loop; this is not measured flight telemetry. A finite retargeted movement-distance clock advances the dot along the actual route during seeks, compressing stationary dwell and eventually settling at the exact requested time/location. onPosition reports the presented timestamp and point to sunlight/camera. Segment age and transparent-tail-to-blue-head gradients soften the bounded 72-hour trail. Reduced motion is immediate. All clears the trail and restores the latest simulated position.
- **Camera:** follow the presented historical blue dot continuously during scrubbing with native center-only jumpTo tagged timelineFollow. Manual map input interrupts this following. Preserve apparent magnification at every scale, including globe latitude compensation. Never use fitBounds/flyTo or change zoom to frame a selected day; stop old movement and never queue camera sequences.
- **Globe light:** use the actual subsolar point for the timestamp presented by the historical dot, not the raw scrub target. Continuous 24-hour traversal turns westward once; noon-to-noon jumps share nearly the same orientation. One finite low-pass bounded to 180°/s retargets smoothly and drops unobservable whole cycles on fast jumps. Forty-eight lower-opacity spherical caps retain night darkness and stay clipped at the date line/poles. All restores current light. This is solar geometry for fictional scenario time, not evidence of a photo’s capture time.
- **Scope:** Friends keeps accented person circles and same-size mini-face clusters. My Map keeps memories and the synthetic current/historical blue dot; never show Friends avatar pins/people sheets there. Animate marker children without overriding geographic transforms.
- **Provenance:** arrangeDemoMemories(memories, history) gives the initial 22 records explicit fictional scenario dates and matching demoTimestamp values, preserving sourceExperienceDate/sourceDateSource. The viewer labels them Demo date. Authentic media keeps provenance: team; gallery capture metadata/upload-day handling is unchanged. An unknown city-only location stays approximate. These dates do not establish when the authentic photos were captured. Real tracking, durable storage and route inference remain absent.

---

## 9. Memory tap detail

`src/memory-viewer.js` and `.css` provide a compact bottom card separate from the creation tray. `initMemoryViewer(container, { onOpen, onClose })` returns `show(memory, trigger)`, `close({ restoreFocus })` and `destroy()`.

Overlapping memories form tactile stacks. Tapping a stack centres the group and zooms straight to the level where it splits into at least two groups (`splitZoom` in `src/memory-stacks.js`, verified against the final tilted camera); coincident locations fan out at street zoom. Only an individual tile reveals its photo, readable note, audio player or video, followed by place/date and Demo provenance when applicable. Native media controls require explicit playback; never autoplay. Closing, changing scope/date, or starting creation stops playback and dismisses detail. Preserve Escape, accessible naming and focus return. Build text with DOM text content or escape it; do not restore building icons as entry points. Full editing, deletion, sharing and durable media management remain future work.

---

## 10. Git workflow

- `main` is always deployable; Vercel deploys it. Branches: `<name>/<feature>`. **Merge to `main` at least hourly.** Small PRs.
- Before pushing: `npm run check && npm test && npm run build` must pass, and click through the flow you changed in the phone view.
- AGENTS.md rules: inspect the current diff before editing, keep changes scoped, no unrelated refactors.
- Never commit secrets (`.env*` is gitignored), `assets/vendor/`, `node_modules/` or original media.
- Add an entry to the SCOPE AI-use disclosure log when AI writes code, docs or renders.

---

## 11. Open questions (answer → update §5 and DECISIONS)

1. Confirm any historical dates not recoverable from capture metadata and the actual city order. Creation uses editable metadata/upload-day values, while initial map fixtures use explicitly fictional trip dates. Neither blocks creation or verifies historical travel.
2. `Dehli_Mall.JPG` shows dinner at Daryaganj: was that inside DLF Emporio?
3. ~~Glen Baillie, sizzler photo, missing locations~~ Resolved 11:40: both photos stay at their named places. Addresses found; coordinates still need a Google Maps check.
4. Team names (§3), Vercel account owner.
5. Figma link and final tokens (`src/styles.css` holds the current glass tokens).
6. Legacy miniature generation is out of the active flow; no new API integration is needed for it.
7. Who supplies authentic voice memos and journal entries to replace the explicitly supplemental synthetic/demo fixtures?

---

## 12. Demo checklist (last 45 min)

- [ ] Production URL works on iPhone Safari and Android Chrome **over mobile data**
- [ ] QR code on the slide, pointing at the production URL
- [ ] Authentic media loads at geographic positions at all zooms. No console 404s.
- [ ] Timeline scrubs smoothly through every day/time, filters exact memory dates and restores All; actual ticks morph without a gold overlay; blue dot/trail and center-only camera following track input without changing apparent magnification; manual map input interrupts and reduced motion is respected.
- [ ] Building icons, city-building stacks and decorative trees stay absent; actual 3D map buildings remain.
- [ ] Authentic fixtures remain distinct from new session additions, supplemental stock and the eight demo note/audio records. Tap details play media only on request.
- [ ] No legacy miniature-generation entry point is exposed.
- [ ] SCOPE AI disclosure and DECISIONS updated
- [ ] Walk-through rehearsed twice (SCOPE.md has the demo outline)

## Latest build override — actual 3D sculptures (2026-11-28)

The user explicitly replaced the WebP-only miniature workflow with actual 3D building models. Use `npm run models` to rebuild all fifteen GLBs from `src/building-models.js`; `src/building-viewer.js` displays the selected mesh with Three.js and OrbitControls. These assets are portable/editable and live in `assets/models/`, with source/fidelity details in its README. The persistent map remains and restores on Back. Old flat rendering scripts remain historical tools, not the requested output. Do not wait on the obsolete Sagrada image approval gate or activate the old image miniature layer. `npm run check`, `npm test` and `npm run build` validate the new model flow; live browser checks must still verify actual load, rotation, memories and return. Preserve concurrent timeline/location edits.

## Latest direction — models replace real map buildings (2026-11-28)

The user rejected the separate sculpture stage, building chooser, previous/next controls, studio plinths and imposed yellow/orange pastel treatment. Those viewer files and UI are removed. `src/building-layer.js` draws GLB geometry inside the existing MapLibre canvas, projection and depth buffer; no second canvas or orbit-gallery UI is mounted. A memory at a verified modeled place eases the native map camera toward that building and hides memory cards while focused. Back/Escape restores the previous map. Places without a verified model keep their normal memory viewer. Preserve the concurrent timeline/travel work.

Exact dimensions come from the SAME OpenFreeMap vector-tile source as the map: `assets/models/footprints.geojson`, including all matched source building parts and their individual render_height/render_min_height. `src/building-footprint-model.js` generates geometry in metres, retaining polygon components, holes, source orientation and heights. There is no display-size multiplier. Photo-informed facade relief extends only centimetres from the source mass. Tile features sometimes group many unrelated buildings: `src/building-context.js` removes only the replaced polygon components and preserves the remaining components in a matching gray context layer; never filter away a whole grouped feature without restoring its unrelated components.

`assets/models/references.json` records research for all 15 places. Thirteen have verified source geometry. Biidaasige's individual play structures and Palm Green lack a matched source building polygon; no exact-size model is claimed or mounted there. Photos guide color, signage, glazing and characteristic forms, not invented geographic measurements. Source heights themselves can be approximate or disagree with real-world reference heights; matching map data is not a claim of surveying accuracy. No photographs with faces were uploaded for generation or newly committed.

Lighting follows the map's light direction, with subdued exterior materials, varied emissive window panes, opaque mullions, low-level facade occlusion and stronger interior emission on the dark map. Windows are illustrative, not live occupancy data. Apple Maps research used the public Canadian Detailed City Experience examples: https://www.apple.com/ca/newsroom/2022/03/apple-maps-delivers-new-beautifully-detailed-experiences-to-explore-canadian-cities/ . No proprietary Apple production pipeline or models are claimed.

Rebuild with `npm run models`; refresh source geometry explicitly with `node scripts/cache-building-footprints.mjs`. Runtime loads the checked-in models and makes no model-generation, geocoding or measurement requests. The normal map still loads map tiles.
