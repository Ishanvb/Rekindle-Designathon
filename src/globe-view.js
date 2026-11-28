const RAD = Math.PI / 180;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smoothstep = (from, to, value) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

export const globeRadiusPixels = (zoom, latitude) => 512 * 2 ** zoom
  / (2 * Math.PI * Math.cos(clamp(latitude, -85.051129, 85.051129) * RAD));
export function apparentGlobeRadius(radius, fovDegrees, viewportHeight) {
  const distance = viewportHeight / (2 * Math.tan(fovDegrees * RAD / 2));
  return radius * Math.sqrt(distance / (distance + 2 * radius));
}

/** The same padded vanishing point used by MapLibre's EdgeInsets.getCenter. */
export function projectionCenter({ width, height, padding = {} }) {
  return { x: clamp(((padding.left || 0) + width - (padding.right || 0)) / 2, 0, width),
    y: clamp(((padding.top || 0) + height - (padding.bottom || 0)) / 2, 0, height) };
}

/** Shared physical framing: the night overlay ends when Earth's curved edge leaves the viewport. */
export function globeView({ zoom, latitude = 0, width = 390, height = 844, fovDegrees = 36.87, pitch = 0, padding = {}, projection = 'globe' }) {
  width = Math.max(1, width); height = Math.max(1, height);
  const radius = globeRadiusPixels(zoom, latitude);
  const apparentRadius = apparentGlobeRadius(radius, fovDegrees, height);
  const center = projectionCenter({ width, height, padding });
  const cornerRadius = Math.hypot(Math.max(center.x, width - center.x), Math.max(center.y, height - center.y));
  const visibility = (projection === 'mercator' ? 0 : 1) * (1 - smoothstep(.58, .94, apparentRadius / cornerRadius)) * (1 - smoothstep(8, 32, pitch));
  const size = apparentRadius / (Math.min(width, height) * .55);
  return { radius, apparentRadius, visibility, center,
    cityScale: clamp(size, .2, 1.8),
    cityOpacity: visibility * smoothstep(.2, 1.05, size),
  };
}
export function globeViewForMap(map) {
  const container = map.getContainer?.();
  return globeView({ zoom: map.getZoom(), latitude: map.getCenter?.().lat || 0,
    width: container?.clientWidth || 390, height: container?.clientHeight || 844,
    fovDegrees: map.getVerticalFieldOfView?.() || 36.87, pitch: map.getPitch?.() || 0,
    padding: map.getPadding?.() || {}, projection: map.getProjection?.()?.type || 'globe' });
}

/** Keep at least a 76%-wide Earth, while allowing the zoom compensation needed near the poles. */
export function minimumGlobeZoom({ latitude = 0, width = 390, height = 844, fovDegrees = 36.87 } = {}) {
  const apparent = Math.max(1, Math.min(width, height)) * .38;
  const distance = Math.max(1, height) / (2 * Math.tan(fovDegrees * RAD / 2));
  // Inverse of apparentGlobeRadius, avoiding a zoom-dependent feedback loop.
  const radius = apparent * (apparent + Math.hypot(apparent, distance)) / distance;
  const normalized = clamp(Math.log2(radius * 2 * Math.PI / 512), -2, 20);
  return normalized + Math.log2(Math.cos(clamp(latitude, -85.051129, 85.051129) * RAD));
}
export function minimumGlobeZoomForMap(map, latitude = map.getCenter().lat) {
  const container = map.getContainer();
  return minimumGlobeZoom({ latitude, width: container.clientWidth || 390, height: container.clientHeight || 844,
    fovDegrees: map.getVerticalFieldOfView?.() || 36.87 });
}

/** MapLibre applies its own latitude compensation to minZoom. Supply the equatorial
 * floor once, rather than compensating twice or correcting the camera after each pan. */
export function installGlobeZoomLimit(map) {
  let applying = false;
  const update = () => {
    if (applying) return;
    const minimum = minimumGlobeZoomForMap(map, 0);
    if (Math.abs(map.getMinZoom() - minimum) < .005) return;
    applying = true;
    try { map.setMinZoom(minimum); } finally { applying = false; }
  };
  map.on('move', update); map.on('resize', update); update();
  return () => { map.off('move', update); map.off('resize', update); };
}
