import { Marker } from '../assets/vendor/maplibre-gl.mjs';
import { createMediaTile } from './memory-layer.js';
import { createLocationMarkerElement } from './location.js';
import { DEMO_FRIENDS } from './demo-friends.js';
import { demoPhotos } from './demo-library.js';
import { minimumGlobeZoomForMap } from './globe-view.js';

/** A temporary presentation of the SAME MapLibre map used by the application.
 * No second globe, geographic texture, renderer, or parallel marker design.
 * People/travel positions are fictional; photos retain their team place mapping.
 */
export function createOnboardingGlobe({ controller, root }) {
  const map = controller.map;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const original = { center: map.getCenter().toArray(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), padding: map.getPadding() };
  const markers = [];
  const photos = [];
  const people = [];
  // Keep the actual provider-credit control operable outside the inert map.
  const attribution = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
  const attributionParent = attribution?.parentElement;
  if (attribution) root.append(attribution);
  let frame = 0, previous = 0, elapsed = 0, disposed = false, lastDraw = 0;
  const originalPaint = [];
  function brightenPalette() {
    if (disposed) return;
    for (const [id, property, color] of [
      ['background', 'background-color', '#35b765'],
      ['landcover_wood', 'fill-color', '#16a653'],
      ['landcover_grass', 'fill-color', '#57cb64'],
      ['park', 'fill-color', '#19b65d'],
      ['water', 'fill-color', '#1956aa'],
    ]) {
      if (!map.getLayer(id)) continue;
      originalPaint.push([id, property, map.getPaintProperty(id, property)]);
      map.setPaintProperty(id, property, color);
    }
  }
  // A temporary color treatment on the same real map, restored before entry.
  controller.ready.then(brightenPalette).catch(() => {});
  const latitude = 20;
  const frameGlobe = () => {
    const longitude = -35 + elapsed * 1.7;
    map.jumpTo({ center: [longitude, latitude], zoom: minimumGlobeZoomForMap(map, latitude) + .08, pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 } }, { onboarding: true });
  };
  map.resize(); frameGlobe();

  // The exact circular accent pins from Friends; only the demo scenario differs.
  const locations = [[-79.4, 43.65], [2.17, 41.39], [77.2, 28.6]];
  DEMO_FRIENDS.slice(0, 3).forEach((person, index) => {
    const element = createLocationMarkerElement(person);
    element.classList.add('scope-visible', 'onboarding-person');
    element.dataset.status = 'live';
    element.setAttribute('aria-hidden', 'true');
    element.tabIndex = -1;
    element.querySelector('.loc-avatar').innerHTML = '<span class="icon icon-user" aria-hidden="true"></span>';
    element.querySelector('.loc-callout-name').textContent = person.name;
    element.querySelector('.loc-callout-status').textContent = 'Demo';
    const marker = new Marker({ element, anchor: 'center', offset: [-20, -19], opacityWhenCovered: 0 }).setLngLat(locations[index]).addTo(map);
    markers.push(marker); people.push(marker);
  });
  ['pho-tien-thanh', 'sagrada-familia', 'dlf-emporio'].forEach((placeId, index) => {
    const memory = demoPhotos.find(photo => photo.placeId === placeId);
    if (!memory) return;
    const element = document.createElement('div');
    element.className = 'onboarding-photo';
    element.setAttribute('aria-hidden', 'true');
    const motion = document.createElement('span');
    motion.className = 'memory-pin-motion';
    motion.append(createMediaTile(memory, { size: 56 }));
    element.append(motion);
    const marker = new Marker({ element, anchor: 'center', offset: [24, 29], opacityWhenCovered: 0 })
      .setLngLat([memory.location.longitude, memory.location.latitude]).addTo(map);
    markers.push(marker); photos.push({ element, index });
  });
  function updatePhotos() {
    photos.forEach(({ element, index }) => {
      const visible = reduced.matches || ((elapsed + index * 3.8) % 17) > 2.5;
      element.dataset.visible = String(visible);
    });
  }
  function draw(now) {
    frame = 0;
    if (disposed || document.hidden) { previous = 0; return; }
    if (previous) elapsed += (now - previous) / 1000;
    previous = now;
    // Limit camera work to 24 fps; MapLibre owns geographic projection/occlusion.
    if (now - lastDraw >= 1000 / 24 || reduced.matches) {
      lastDraw = now; frameGlobe(); updatePhotos();
      // Jordan slowly travels along the same Toronto → Barcelona demo story.
      // The marker shell/material stays identical to Friends.
      const progress = reduced.matches ? .65 : (elapsed % 32) / 32;
      const eased = progress * progress * (3 - 2 * progress);
      people[1].setLngLat([-60 + 62.17 * eased, 27 + 14.39 * eased]);
    }
    if (!reduced.matches) frame = requestAnimationFrame(draw);
  }
  function resume() { if (!disposed && !document.hidden && !frame) frame = requestAnimationFrame(draw); }
  function visibilityChanged() { cancelAnimationFrame(frame); frame = 0; previous = 0; resume(); }
  function motionChanged() { cancelAnimationFrame(frame); frame = 0; previous = 0; resume(); }
  const resize = () => { if (!disposed) frameGlobe(); };
  map.on('resize', resize);
  document.addEventListener('visibilitychange', visibilityChanged);
  reduced.addEventListener('change', motionChanged);
  updatePhotos(); resume();
  return { destroy() {
    if (disposed) return;
    disposed = true; cancelAnimationFrame(frame);
    map.off('resize', resize);
    document.removeEventListener('visibilitychange', visibilityChanged);
    reduced.removeEventListener('change', motionChanged);
    markers.forEach(marker => marker.remove());
    for (const [id, property, value] of originalPaint) {
      if (map.getLayer(id)) map.setPaintProperty(id, property, value);
    }
    if (attributionParent) attributionParent.append(attribution);
    // The caller removes onboarding-active first, restoring the full map size.
    map.resize(); map.jumpTo(original, { onboarding: true });
  } };
}
