# Engineering context

## Repository baseline and current approach

The linked `Ishanvb/Rekindle-Designathon` repository was empty at initialization on 2026-11-28. There were no dependencies, components or established architecture to preserve. The direct user request authorized a browser phone prototype alongside the shared documentation, superseding the pasted brief's documentation-only limit for this task.

The initial shell uses HTML, CSS and native JavaScript modules, with Node's built-in tooling for serving, checking, testing and packaging. No dependency installation, frontend framework, build service or credentials are required. This keeps the initial screen study easy to run without settling the team's final framework. It is a **provisional prototype architecture**, not a decision against adopting a framework later.

## Commands

Requires Node 20+ and npm. From the repository root:

```sh
npm run dev
npm run check
npm test
npm run build
```

Open the printed localhost URL. `PORT=4174 npm run dev` selects another port. The server binds loopback by default; use `HOST=0.0.0.0` deliberately for LAN testing. `npm run build` copies only runtime assets into `dist/`. No secrets are needed. Do not confuse a local browser preview with a native iPhone/iPad installation.

## File boundaries

| Path | Responsibility |
| --- | --- |
| `index.html` | Studio, phone hardware, accessible static controls |
| `src/styles.css` | Tokens, map overlays, phone materials, responsive/reduced-motion styles |
| `src/app.js` | View state, gesture wiring, contextual trays and UI rendering |
| `src/model.js` | Fixtures, date-only operations, visibility, local persistence |
| `assets/map.svg` | Local schematic map; no tile provider or geographic projection |
| `assets/*.jpg` | Local stock photographs for demo memories |
| `scripts/serve.mjs` | Dependency-free static development server |
| `scripts/build.mjs` | Clean static distribution output |
| `tests/model.test.js` | Calendar-day, filtering and persistence verification |

Keep calendar and data operations independent of the DOM. Keep the map world mounted while updating memory layers and overlays. Use pointer events for mouse/touch, explicit keyboard alternatives, semantic buttons and escaped user strings. Do not insert user content into HTML without escaping it. Storage has a versioned project-specific key. Local additions survive refresh on the same browser origin; storage is best effort and errors require visible feedback.

## Proposed production data model

This is conceptual; it is not a deployed database schema.

| Entity | Suggested fields and constraints |
| --- | --- |
| User | `id`, `displayName`, optional `avatarUrl` |
| Map | `id`, `name`, `kind: personal/group`, `ownerId`, default visibility |
| Membership | `mapId`, `userId`, `role`, invitation/access state |
| Friendship | User pair, invitation state; friendship does not grant global access |
| Memory | `id`, `creatorId`, `latitude`, `longitude`, optional `placeName`, `experiencedOn` (YYYY-MM-DD), optional original local time/timezone, `createdAt` (upload timestamp), `types[]`, optional `title`, `description`, `peopleIds[]`, visibility |
| Attachment | `id`, `memoryId`, media kind, URI, ordering, alt/caption, optional duration/transcript |
| MemoryMap | `memoryId`, `mapId`, intentional sharing/access state; supports many-to-many |

A memory may contain mixed media. Historical date-only memories must not invent exact times. Production permissions must be enforced by a server, not just hidden UI. Removal/unsharing must revoke access appropriately. Validate media and storage limits when real uploads are introduced.

Prototype objects additionally contain `x/y` schematic canvas positions, sample map IDs and demo photo paths. They are presentation fixtures, not a substitute for latitude/longitude or permission checks. Created notes store calendar date and upload timestamp separately and are private demo content associated with the selected fixture map.

## Map and camera evaluation still required

Evaluate MapLibre GL JS and Mapbox GL JS for custom understated styling, interruptible camera transitions, coordinate-bound overlays, clustering, mobile performance, licensing and credential availability. Record the rationale before committing to one. A chosen map should survive timeline changes without reinitialization. Avoid thousands of marker DOM nodes at distant zoom; cap visible layers and use appropriate rendering/cluster strategy.

Production selection state should include active map, optional selected calendar date, timeline activation, selected memory, camera and current tray. Date changes drive visible content and responsive camera targeting. Cancel superseded transitions. Investigate multi-location day fit-bounds and date zones before implementation.

## Persistence and collaboration

The current local-storage adapter supports only prototype notes. It does not authenticate users, transfer data across browsers or enforce group access. Supabase, Firebase or another shared backend can be evaluated if separate devices must contribute. Do not infer that fixture map switching is collaborative editing. Coordinate backend/auth choice before integration, keep credentials out of source, and document any new setup.

## Verification expectations

Run syntax checks, the meaningful model tests and a static build after relevant changes. Browser-check the actual phone flow: pan/zoom, details, switch maps, daily/empty-day timeline, date jump, note save/reload, reset, keyboard and narrow viewport. Check Escape/focus, reduced motion and loading failures. Record actual checks and known limits in handoff; never imply a device was updated unless installed and launched there.
