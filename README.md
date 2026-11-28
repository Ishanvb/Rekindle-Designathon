# Rekindle — designathon prototype

A personal map of lived experience. This repository starts with shared product/agent documentation and an interactive browser prototype presented inside an iPhone-like frame.

**Every agent starts with [AGENTS.md](AGENTS.md).** Product direction, interaction contracts, technical context and open decisions live in [docs/](docs/PRODUCT.md).

## Run locally

Requires Node 20+. There are no packages to install.

```sh
npm run dev
```

Open the localhost URL printed in the terminal. Drag the map, tap a photo, switch maps, try the daily timeline or add a note. Notes survive refresh in this browser. Reset clears only this prototype's saved notes. The grey touch cursor appears inside the phone when using a mouse.

```sh
npm run check
npm test
npm run build
```

The static build is written to `dist/` and can be served by any static host. Module files need an HTTP server; opening `index.html` directly with `file://` is unsupported.

## Honest prototype boundaries

The map is an interactive local illustration, not live map tiles. People, maps and memories are demo fixtures. New text notes are local only. There is no authentication, real sharing, cross-device backend, media upload or native iOS app. “Rekindle,” the palette, frontend approach and tray layouts remain provisional; see [DECISIONS](docs/DECISIONS.md) and [SCOPE](docs/SCOPE.md).
