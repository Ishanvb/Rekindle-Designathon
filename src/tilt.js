import { pitchForZoom, bearingForZoom } from './camera.js';

// Zoom-coupled view. The camera is top-down on the globe and tilts gradually
// as the user zooms in, reaching an isometric angle at street zoom
// (curve in camera.js). Zooming out always reverses it, back to bird's-eye,
// and the Earth always ends up north-up: a hand-set rotation fades out
// between ROTATE_LOCK_ZOOM and ROTATE_FREE_ZOOM, and rotating is disabled below.

export const ROTATE_LOCK_ZOOM = 10;   // at or below: north-up, rotation gestures off
export const ROTATE_FREE_ZOOM = 14;   // at or above: a hand-set rotation is fully kept

const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How much of a hand-set rotation survives at a zoom (0 on the globe, 1 at street level). */
export const userTurnWeight = zoom => smoothstep(ROTATE_LOCK_ZOOM, ROTATE_FREE_ZOOM, zoom);
const wrap = a => ((a + 180) % 360 + 360) % 360 - 180;

/**
 * Pitch and bearing for moving from `fromZoom` to `zoom`. Pitch is absolute, so
 * zooming out always returns to top-down. Bearing = the isometric turn for the
 * zoom plus the user's own rotation, scaled down to nothing on the globe.
 */
export function viewForZoom({ zoom, fromZoom, bearing }) {
  const weight = userTurnWeight(fromZoom);
  const userTurn = weight > .001 ? wrap(bearing - bearingForZoom(fromZoom)) / weight : 0;
  return {
    pitch: pitchForZoom(zoom),
    bearing: wrap(bearingForZoom(zoom) + userTurn * userTurnWeight(zoom)),
  };
}

/**
 * Catches gestures that zoom without going through the map.js wheel handler
 * (pinch, double-click/tap, keyboard +/-). When the zoom settles, it eases
 * pitch and bearing onto the curve. The wheel handler instead animates them
 * together with the zoom. Returns a teardown function.
 */
export function installAutoTilt(map) {
  let fromZoom = map.getZoom();
  const onZoomStart = () => { fromZoom = map.getZoom(); };
  const onZoomEnd = event => {
    // Wheel zooms (map.js) and our own easing already carry the curve.
    if (event.autoTilt) { fromZoom = map.getZoom(); return; }
    const zoom = map.getZoom();
    const view = viewForZoom({ zoom, fromZoom, bearing: map.getBearing() });
    fromZoom = zoom;
    if (Math.abs(view.pitch - map.getPitch()) < .5 && Math.abs(view.bearing - map.getBearing()) < .5) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.easeTo({ ...view, duration: reducedMotion ? 0 : 500, easing: t => 1 - (1 - t) ** 3, essential: false }, { autoTilt: true });
  };
  // Rotation gestures only at city/street zoom, so the globe can't be turned sideways.
  let rotateAllowed = null;
  const onZoom = () => {
    const allowed = map.getZoom() > ROTATE_LOCK_ZOOM;
    if (allowed === rotateAllowed) return;
    rotateAllowed = allowed;
    if (allowed) { map.dragRotate.enable(); map.touchZoomRotate.enableRotation(); map.keyboard.enableRotation?.(); }
    else { map.dragRotate.disable(); map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation?.(); }
  };
  onZoom();
  map.on('zoomstart', onZoomStart);
  map.on('zoomend', onZoomEnd);
  map.on('zoom', onZoom);
  return () => {
    map.off('zoomstart', onZoomStart);
    map.off('zoomend', onZoomEnd);
    map.off('zoom', onZoom);
  };
}
