# Rendering and interaction performance

The map keeps one native-resolution MapLibre canvas, the existing visual palette, geographic models, glass controls and progressive edge blur. These refinements reduce repeated work rather than switch to a lower-detail map.

- **Globe atmosphere:** one MapLibre atmosphere replaces the detached CSS halo and radial backdrop. It follows MapLibre's projection/padded camera, including the lifted tray. Star projection uses the same padding and includes pitch/bearing/roll; Mercator views do not show space. The native atmosphere blend stays subtle to avoid washing out the daytime colors.
- **Stars:** build the orbital camera basis once per frame, cache positions while only motion blur settles, and draw four reusable soft sprite variants instead of a per-star canvas filter/shadow.
- **Night surface:** indexed geometry retains the same triangles with 16,471 shared vertices instead of 96,120 duplicated vertices. Native VAO state is preserved during installation, and overlays explicitly reset stencil state.
- **Travel:** retain GPU buffer storage; upload only changed geometry and reuse it for opacity-only draining. An unchanged snapshot cannot request another repaint or toggle the GPU/DOM dot fallback. Equal sunlight and history samples also skip repeated updates.
- **Input:** wheel bursts accumulate into one camera retarget per animation frame. Pointer, touch, keyboard and competing camera intents cancel queued wheel work. The simulated touch cursor reads layout once per presented pointer frame.
- **Map objects:** cache clustering projections/membership and unchanged DOM attributes. My Map keeps only its self-location marker; hidden Friends markers and their demo timer detach. Timeline gesture scale reads once per drag; unchanged dates, accessibility labels and tape transforms do not get rewritten.
- **Models:** load Three.js/building code on first street-level zoom or explicit building selection. Cache style flags, draw ordering and footprint targets. Source/camera/idle notifications share a cancellable refresh; no loaded models means no building-source scan. Focused-tile observation only runs while a building is open.
- **Editors:** destroy Note's document listeners, timers and pending selection frames when leaving its view. Audio canvas layout/context is cached between ResizeObserver callbacks. The integrated chooser selects immediately; obsolete expansion animations and delayed callbacks are removed. Its opening focus remains scoped to the current session.
- **Blur:** crop fully transparent portions of the twelve edge-filter rectangles while retaining three blur radii of sampling padding. Preserve the original fade coordinates/radii and dark washes. The total filter rectangle area is about 31% smaller; this is not a claim of 31% faster frames.

## Verification

`npm test` covers rendering upload counts, source refresh coalescing, wheel input races, idle marker/timeline work, editor teardown, lazy model loading, indexed night triangles and geographic history. `npm run build` validates the static package, styles and model availability.

Use `http://127.0.0.1:4173/?perf=1` for opt-in local diagnostics. Read the JSON in `#map[data-performance]`: active-gesture RAF median/p95, render count, long tasks and canvas dimensions. The monitor is dynamically imported only with this flag. These are local frame-cadence observations, not GPU timings or a guarantee across devices. Normal use has no diagnostic loop/observer. Validate cold tile loading separately from warmed zoom, pan, scrubbing and tray gestures.

Do not restore duplicate atmosphere overlays, hardcode DPR above the device's resolution, serialize map styles in frame loops, or mount multiple geographic canvases. Keep tests that assert work disappears when state has not changed.
