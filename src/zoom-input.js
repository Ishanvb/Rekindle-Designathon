import { viewForZoom } from './tilt.js';
import { minimumGlobeZoomForMap } from './globe-view.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** Accumulate every wheel delta, but retarget the SDK at most once per animation frame. */
export function installWheelZoom(map, {
  requestFrame = callback => requestAnimationFrame(callback),
  cancelFrame = id => cancelAnimationFrame(id), now = () => performance.now(),
  reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  minimumZoom = () => minimumGlobeZoomForMap(map),
} = {}) {
  const container = map.getCanvasContainer();
  let frame = 0, target = null, lastInput = -Infinity, disposed = false;
  const bounds = value => clamp(value, minimumZoom(), map.getMaxZoom?.() ?? 20);
  function interrupt() {
    if (frame) cancelFrame(frame);
    frame = 0; target = null; lastInput = -Infinity;
  }
  function flush() {
    frame = 0;
    if (disposed || target === null) return;
    target = bounds(target);
    const zoom = map.getZoom(), bearing = map.getBearing();
    const view = viewForZoom({ zoom: target, fromZoom: zoom, bearing });
    if (Math.abs(target - zoom) < 1e-6 && Math.abs(view.pitch - map.getPitch()) < 1e-6
      && Math.abs(view.bearing - bearing) < 1e-6) return;
    // Centre anchoring and the existing150ms tilt curve remain unchanged.
    map.easeTo({ zoom: target, ...view, duration: reducedMotion() ? 0 : 150,
      easing: t => 1 - (1 - t) ** 3 }, { autoTilt: true, wheelZoom: true });
  }
  function onWheel(event) {
    if (disposed) return;
    event.preventDefault();
    if (!Number.isFinite(event.deltaY) || event.deltaY === 0) return;
    const time = now();
    if (target === null || time - lastInput > 220) target = map.getZoom();
    lastInput = time;
    const pixels = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? 400 : 1);
    target = bounds(target + clamp(-pixels * (event.ctrlKey ? .025 : .014), -4.5, 4.5));
    if (!frame) frame = requestFrame(flush);
  }
  const onMoveStart = event => { if (!event?.wheelZoom) interrupt(); };
  map.scrollZoom.disable();
  container.addEventListener('wheel', onWheel, { passive: false });
  for (const event of ['pointerdown', 'touchstart', 'keydown']) container.addEventListener(event, interrupt);
  map.on('movestart', onMoveStart);
  function destroy() {
    if (disposed) return;
    disposed = true; interrupt();
    container.removeEventListener('wheel', onWheel);
    for (const event of ['pointerdown', 'touchstart', 'keydown']) container.removeEventListener(event, interrupt);
    map.off('movestart', onMoveStart);
  }
  return { interrupt, destroy };
}
