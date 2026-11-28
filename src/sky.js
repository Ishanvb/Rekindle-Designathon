// Space behind the globe: a few scattered twinkling stars and an atmospheric glow
// coming off the Earth. Decorative only (aria-hidden, no pointer events); it sits
// behind the transparent map canvas and fades out as the camera zooms in.

const STAR_COUNT = 42;
const GLOW_REACH = 1.6; // glow element half-size as a multiple of the globe radius

/** Small deterministic PRNG so the star field is identical on every load (no layout shift between visits). */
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

/** On-screen globe radius in CSS px, using MapLibre's globe formula (512 px tiles, scaled by latitude). */
export function globeRadiusPixels(zoom, latitude) {
  const lat = Math.min(Math.abs(latitude), 85.051129) * Math.PI / 180;
  return (512 * 2 ** zoom) / (2 * Math.PI) / Math.cos(lat);
}

/**
 * Radius of the globe's visible outline. The camera sits a finite distance c from the surface point at the
 * map centre (c = 0.5 / tan(fov / 2) × viewport height), so the silhouette of a sphere of radius R appears
 * at R × sqrt(c / (c + 2R)), a little smaller than R.
 */
export function apparentGlobeRadius(radius, fovDegrees, viewportHeight) {
  const c = 0.5 / Math.tan((fovDegrees * Math.PI / 180) / 2) * viewportHeight;
  return radius * Math.sqrt(c / (c + 2 * radius));
}

/** How visible the space layer is at a zoom: fully at world view, gone by regional zoom. */
export function spaceOpacity(zoom) {
  return Math.max(0, Math.min(1, (5.5 - zoom) / 1.5));
}

export function createSky(screen, map) {
  const sky = document.createElement('div');
  sky.className = 'sky';
  sky.setAttribute('aria-hidden', 'true');
  const glow = document.createElement('div');
  glow.className = 'sky-glow';
  const stars = document.createElement('div');
  stars.className = 'sky-stars';
  const random = seededRandom(1928);
  for (let i = 0; i < STAR_COUNT; i++) {
    const star = document.createElement('span');
    const blink = random() < 0.4; // some blink fully off and on; the rest breathe softly
    const size = random() < 0.15 ? 2 : random() < 0.5 ? 1.5 : 1;
    star.className = blink ? 'star blink' : 'star';
    star.style.cssText = [
      `left:${(random() * 100).toFixed(2)}%`,
      `top:${(random() * 100).toFixed(2)}%`,
      `--s:${size}px`,
      `--o:${(0.45 + random() * 0.5).toFixed(2)}`,
      `--d:${(blink ? 3 + random() * 6 : 4 + random() * 5).toFixed(2)}s`,
      `--delay:${(-random() * 9).toFixed(2)}s`,
    ].join(';');
    stars.append(star);
  }
  sky.append(stars, glow);
  screen.querySelector('#map').before(sky);

  let frame = 0;
  const update = () => {
    frame = 0;
    const zoom = map.getZoom();
    const visible = spaceOpacity(zoom);
    sky.style.setProperty('--space', visible.toFixed(3));
    sky.classList.toggle('sky-off', visible === 0);
    if (visible === 0) return;
    // With little pitch the globe's centre projects to the middle of the map; fade the glow as tilt moves it.
    const container = map.getContainer();
    const radius = apparentGlobeRadius(globeRadiusPixels(zoom, map.getCenter().lat), map.getVerticalFieldOfView(), container.clientHeight);
    const tilt = Math.max(0, 1 - map.getPitch() / 25);
    sky.style.setProperty('--globe-x', `${container.clientWidth / 2}px`);
    sky.style.setProperty('--globe-y', `${container.clientHeight / 2}px`);
    sky.style.setProperty('--glow-size', `${(2 * GLOW_REACH * radius).toFixed(1)}px`);
    sky.style.setProperty('--glow', (visible * tilt).toFixed(3));
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
  map.on('move', schedule);
  map.on('resize', schedule);
  update();
  return { element: sky, update };
}
