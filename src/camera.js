export const DEFAULT_CAMERA = Object.freeze({ longitude: -79.389, latitude: 43.649, zoom: 13.4 });
// Absolute SDK floor; globe-view.js supplies the readable, latitude-aware runtime minimum.
export const MIN_ZOOM = -2;
export const MAX_ZOOM = 20;

// Zoom-driven view: top-down on the globe, tilting gradually while zooming in,
// reaching an isometric angle (≈ four buildings across the phone) at ISO_ZOOM.
export const TILT_START_ZOOM = 8;
export const ISO_ZOOM = 18;
export const ISO_PITCH = 40;
export const ROTATE_START_ZOOM = 15;
export const ISO_BEARING = 45;

const smoothstep = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** Pitch for a zoom: 0 at or below TILT_START_ZOOM, ISO_PITCH at ISO_ZOOM and above. */
export const pitchForZoom = zoom => ISO_PITCH * smoothstep(TILT_START_ZOOM, ISO_ZOOM, zoom);
/** Isometric quarter-turn that zooming contributes; applied as a delta so user rotation is kept. */
export const bearingForZoom = zoom => ISO_BEARING * smoothstep(ROTATE_START_ZOOM, ISO_ZOOM, zoom);

/** A coordinate-based camera contract for the future timeline and memory layer. */
export function cameraOptions({ longitude, latitude, zoom = 13, duration = 1600 }, reducedMotion = false) {
  if (![longitude, latitude, zoom, duration].every(Number.isFinite) || Math.abs(latitude) > 90 || duration < 0) {
    throw new TypeError('Camera needs finite coordinates, latitude between -90 and 90, and a nonnegative duration.');
  }
  return {
    center: [((longitude + 180) % 360 + 360) % 360 - 180, latitude],
    zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)),
    duration: reducedMotion ? 0 : Math.min(3000, duration),
    animate: !reducedMotion,
    essential: false,
    pitch: pitchForZoom(zoom),
    bearing: bearingForZoom(zoom),
  };
}
