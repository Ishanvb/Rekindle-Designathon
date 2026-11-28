export const DEFAULT_CAMERA = Object.freeze({ longitude: -79.389, latitude: 43.649, zoom: 13.4 });
export const MIN_ZOOM = 0.7;
export const MAX_ZOOM = 20;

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
    pitch: 0,
    bearing: 0,
  };
}
