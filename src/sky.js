import { globeViewForMap, globeView } from './globe-view.js';
export { globeRadiusPixels, apparentGlobeRadius } from './globe-view.js';
const RAD = Math.PI / 180;
const GLOW_REACH = 1.6;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const wrapAngle = value => ((value + 180) % 360 + 360) % 360 - 180;

/** Identical star positions on every visit. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const spaceOpacity = (zoom, latitude = 0) => globeView({ zoom, latitude }).visibility;

/** A fixed celestial sphere, rather than a star texture glued to the screen. */
export function createStarCatalog(count = 2600) {
  const random = seededRandom(1928);
  return Array.from({ length: count }, () => {
    const z = random() * 2 - 1, angle = random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    return { vector: [Math.cos(angle) * r, Math.sin(angle) * r, z], size: .45 + random() ** 4 * .8,
      opacity: .38 + random() * .52 };
  });
}
export function projectStar(vector, { longitude, latitude, bearing = 0, width, height, fovDegrees = 36.87 }) {
  const lng = longitude * RAD, lat = latitude * RAD;
  const sinLng = Math.sin(lng), cosLng = Math.cos(lng), sinLat = Math.sin(lat), cosLat = Math.cos(lat);
  const [x, y, z] = vector;
  const depth = -(x * cosLat * cosLng + y * cosLat * sinLng + z * sinLat);
  if (depth <= .01) return null;
  const focal = height / (2 * Math.tan(fovDegrees * RAD / 2));
  const east = (-x * sinLng + y * cosLng) * focal / depth;
  const north = (-x * sinLat * cosLng - y * sinLat * sinLng + z * cosLat) * focal / depth;
  const angle = bearing * RAD, cos = Math.cos(angle), sin = Math.sin(angle);
  const point = { x: width / 2 + east * cos + north * sin, y: height / 2 - north * cos + east * sin };
  return point.x < -10 || point.x > width + 10 || point.y < -10 || point.y > height + 10 ? null : point;
}
export function skyMotionSpeed(previous, current, seconds) {
  if (!previous || !Number.isFinite(seconds) || seconds <= 0) return 0;
  const latitude = (previous.latitude + current.latitude) * RAD / 2;
  return Math.hypot(wrapAngle(current.longitude - previous.longitude) * Math.cos(latitude),
    current.latitude - previous.latitude, wrapAngle((current.bearing || 0) - (previous.bearing || 0)) * .35,
    (current.zoom - previous.zoom) * 12) / Math.max(1 / 240, seconds);
}
export function skyBlurForSpeed(speed) {
  const t = clamp((speed - 35) / 185, 0, 1);
  return 1.25 * t * t * (3 - 2 * t);
}

export function createSky(screen, map, {
  requestFrame = callback => requestAnimationFrame(callback), cancelFrame = id => cancelAnimationFrame(id),
  now = () => performance.now(), reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
} = {}) {
  const sky = document.createElement('div'); sky.className = 'sky'; sky.setAttribute('aria-hidden', 'true');
  const glow = document.createElement('div'); glow.className = 'sky-glow';
  const stars = document.createElement('canvas'); stars.className = 'sky-stars';
  const context = stars.getContext('2d'), catalog = createStarCatalog();
  sky.append(stars, glow); screen.querySelector('#map').before(sky);
  let frame = 0, disposed = false, previous = null, previousAt = null, blur = 0;
  function update(timestamp = now()) {
    frame = 0;
    if (disposed) return;
    const container = map.getContainer(), center = map.getCenter();
    const width = container.clientWidth, height = container.clientHeight;
    const camera = { longitude: center.lng, latitude: center.lat, zoom: map.getZoom(), bearing: map.getBearing?.() || 0,
      width, height, fovDegrees: map.getVerticalFieldOfView?.() || 36.87 };
    const view = globeViewForMap(map), visible = view.visibility;
    const speed = skyMotionSpeed(previous, camera, previousAt === null ? 0 : (timestamp - previousAt) / 1000);
    const targetBlur = visible && !reducedMotion() ? skyBlurForSpeed(speed) : 0;
    blur += (targetBlur - blur) * (targetBlur > blur ? .65 : .28);
    if (blur < .015 || reducedMotion() || !visible) blur = 0;
    previous = camera; previousAt = timestamp;
    sky.style.setProperty('--space', visible.toFixed(3)); sky.classList.toggle('sky-off', visible === 0);
    sky.dataset.motionBlur = blur.toFixed(3);
    if (visible > 0) {
      sky.style.setProperty('--globe-x', `${width / 2}px`); sky.style.setProperty('--globe-y', `${height / 2}px`);
      sky.style.setProperty('--glow-size', `${(2 * GLOW_REACH * view.apparentRadius).toFixed(1)}px`);
      sky.style.setProperty('--glow', visible.toFixed(3));
      if (context) {
        const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
        if (stars.width !== Math.round(width * ratio) || stars.height !== Math.round(height * ratio)) {
          stars.width = Math.round(width * ratio); stars.height = Math.round(height * ratio);
        }
        context.setTransform(ratio, 0, 0, ratio, 0, 0); context.clearRect(0, 0, width, height);
        context.fillStyle = '#e6efff'; context.shadowColor = '#bad4ff';
        for (const star of catalog) {
          const point = projectStar(star.vector, camera); if (!point) continue;
          const edge = clamp(Math.hypot((point.x - width / 2) / width, (point.y - height / 2) / height) * 1.5, 0, 1);
          const softness = blur * (.3 + .7 * edge);
          context.globalAlpha = star.opacity; context.shadowBlur = 2.2 + softness * 2;
          context.filter = softness > .02 ? `blur(${softness.toFixed(2)}px)` : 'none';
          context.beginPath(); context.arc(point.x, point.y, star.size, 0, Math.PI * 2); context.fill();
        }
        context.filter = 'none'; context.shadowBlur = 0; context.globalAlpha = 1;
      }
    }
    // Only finish the brief motion blur; camera events schedule all other draws.
    if (blur > 0) frame = requestFrame(update);
  }
  const schedule = () => { if (!disposed && !frame) frame = requestFrame(update); };
  map.on('move', schedule); map.on('resize', schedule); update();
  function destroy() {
    if (disposed) return;
    disposed = true; if (frame) cancelFrame(frame); frame = 0;
    map.off('move', schedule); map.off('resize', schedule); sky.remove();
  }
  return { element: sky, update, destroy };
}
