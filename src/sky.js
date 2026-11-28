import { globeViewForMap, globeView, projectionCenter } from './globe-view.js';
export { globeRadiusPixels, apparentGlobeRadius } from './globe-view.js';
const RAD = Math.PI / 180;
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
/** Build the orbital camera basis once, then project stars using dot products only. */
export function createStarProjector({ longitude, latitude, bearing = 0, pitch = 0, roll = 0,
  width, height, fovDegrees = 36.87, padding = {} }) {
  const lng = longitude * RAD, lat = latitude * RAD;
  const sinLng = Math.sin(lng), cosLng = Math.cos(lng), sinLat = Math.sin(lat), cosLat = Math.cos(lat);
  const focal = height / (2 * Math.tan(fovDegrees * RAD / 2));
  const angle = bearing * RAD, cos = Math.cos(angle), sin = Math.sin(angle);
  const cosPitch = Math.cos(pitch * RAD), sinPitch = Math.sin(pitch * RAD);
  const cosRoll = Math.cos(roll * RAD), sinRoll = Math.sin(roll * RAD);
  const center = projectionCenter({ width, height, padding });
  return ([x, y, z]) => {
    const depth = -(x * cosLat * cosLng + y * cosLat * sinLng + z * sinLat);
    const east = -x * sinLng + y * cosLng;
    const north = -x * sinLat * cosLng - y * sinLat * sinLng + z * cosLat;
    const right = east * cos + north * sin, up = north * cos - east * sin;
    const pitchedUp = up * cosPitch - depth * sinPitch, pitchedDepth = up * sinPitch + depth * cosPitch;
    if (pitchedDepth <= .01) return null;
    const scale = focal / pitchedDepth;
    const point = { x: center.x + (right * cosRoll - pitchedUp * sinRoll) * scale,
      y: center.y - (pitchedUp * cosRoll + right * sinRoll) * scale };
    return point.x < -10 || point.x > width + 10 || point.y < -10 || point.y > height + 10 ? null : point;
  };
}
export const projectStar = (vector, camera) => createStarProjector(camera)(vector);

// Four tiny, pre-rendered soft cores replace a separate filter/shadow pass for
// every star on every camera frame. These canvases never enter the document.
function createStarSprites() {
  return Array.from({ length: 4 }, (_, level) => {
    const sprite = document.createElement('canvas'); sprite.width = sprite.height = 32;
    const context = sprite.getContext('2d');
    if (context) {
      const radius = 8 + level * 2;
      const gradient = context.createRadialGradient(16, 16, 0, 16, 16, radius);
      gradient.addColorStop(0, '#f1f6ff'); gradient.addColorStop(.15 + level * .035, '#e6efffee');
      gradient.addColorStop(.4 + level * .025, '#bed6ff45'); gradient.addColorStop(1, '#bed6ff00');
      context.fillStyle = gradient; context.fillRect(0, 0, 32, 32);
    }
    return sprite;
  });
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
  const stars = document.createElement('canvas'); stars.className = 'sky-stars';
  const context = stars.getContext('2d'), catalog = createStarCatalog(), sprites = createStarSprites();
  sky.append(stars); screen.querySelector('#map').before(sky);
  let frame = 0, disposed = false, previous = null, previousAt = null, blur = 0, projectionKey = null, projectedStars = [];
  function update(timestamp = now()) {
    frame = 0;
    if (disposed) return;
    const container = map.getContainer(), center = map.getCenter();
    const width = container.clientWidth, height = container.clientHeight;
    const camera = { longitude: center.lng, latitude: center.lat, zoom: map.getZoom(), bearing: map.getBearing?.() || 0,
      width, height, pitch: map.getPitch?.() || 0, roll: map.getRoll?.() || 0,
      padding: map.getPadding?.() || {}, fovDegrees: map.getVerticalFieldOfView?.() || 36.87 };
    const view = globeViewForMap(map), visible = view.visibility;
    const speed = skyMotionSpeed(previous, camera, previousAt === null ? 0 : (timestamp - previousAt) / 1000);
    const targetBlur = visible && !reducedMotion() ? skyBlurForSpeed(speed) : 0;
    blur += (targetBlur - blur) * (targetBlur > blur ? .65 : .28);
    if (blur < .015 || reducedMotion() || !visible) blur = 0;
    previous = camera; previousAt = timestamp;
    sky.style.setProperty('--space', visible.toFixed(3)); sky.classList.toggle('sky-off', visible === 0);
    sky.dataset.motionBlur = blur.toFixed(3);
    if (visible > 0) {
      if (context) {
        const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
        if (stars.width !== Math.round(width * ratio) || stars.height !== Math.round(height * ratio)) {
          stars.width = Math.round(width * ratio); stars.height = Math.round(height * ratio);
        }
        context.setTransform(ratio, 0, 0, ratio, 0, 0); context.clearRect(0, 0, width, height);
        const key = [camera.longitude, camera.latitude, camera.bearing, camera.pitch, camera.roll, width, height,
          camera.fovDegrees, view.center.x, view.center.y].join('/');
        if (key !== projectionKey) {
          projectionKey = key; projectedStars = [];
          const project = createStarProjector(camera);
          for (const star of catalog) {
            const point = project(star.vector);
            if (point) projectedStars.push({ ...star, ...point,
              edge: clamp(Math.hypot((point.x - view.center.x) / width, (point.y - view.center.y) / height) * 1.5, 0, 1) });
          }
        }
        for (const star of projectedStars) {
          const softness = blur * (.3 + .7 * star.edge);
          const sprite = sprites[Math.min(3, Math.round(softness / 1.25 * 3))];
          const size = star.size * 8;
          context.globalAlpha = star.opacity;
          context.drawImage(sprite, star.x - size / 2, star.y - size / 2, size, size);
        }
        context.globalAlpha = 1;
        sky.dataset.visibleStars = String(projectedStars.length);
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
