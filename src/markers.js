// Visited places as miniature buildings on the map (CLAUDE.md §7). Each place is a camera-facing
// billboard anchored at its base; below CITY_STACK_ZOOM a city's places gather into one stack.
import { Marker, LngLatBounds } from '../assets/vendor/maplibre-gl.mjs';
import { CITIES, PLACES as ALL_PLACES, PLACEHOLDER_RENDER, RENDER_SIZE, renderAlt } from './places.js';
import { escapeHTML } from './model.js';
import { installVisitedFootprints, metresPerPixel } from './footprints.js';

export const CITY_STACK_ZOOM = 9;

/** Icon width in CSS px for a zoom: small at city scale, growing to 72 px by zoom 15, then flat. */
export function miniatureSize(zoom) {
  const t = Math.max(0, Math.min(1, (zoom - 9) / 6));
  return Math.round(34 + t * 38);
}

/**
 * Width for one place's miniature. The grey box under it is removed (footprints.js), so at
 * street zoom the miniature is drawn at the building's real size. Zoomed out, it never drops
 * below the icon size, so it stands out more than the boxes around it.
 */
export function placeMiniatureSize(zoom, latitude, footprintMetres) {
  const realWidth = footprintMetres * 1.3 / metresPerPixel(zoom, latitude);
  return Math.round(Math.max(miniatureSize(zoom), Math.min(realWidth, 640)));
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A place's pre-generated render (place.render). If it is missing or fails to load,
 * the neutral placeholder takes its place, so a broken image never shows.
 */
export function renderImage(place, className, { alt = renderAlt(place) } = {}) {
  const img = document.createElement('img');
  img.className = className;
  img.width = img.height = RENDER_SIZE;
  img.alt = alt;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.draggable = false;
  img.addEventListener('error', () => {
    if (img.dataset.fallback) return;
    img.dataset.fallback = 'placeholder';
    img.closest('.mini')?.classList.add('mini-placeholder');
    img.src = new URL(`../${PLACEHOLDER_RENDER}`, import.meta.url).href;
  });
  img.src = new URL(`../${place.render || PLACEHOLDER_RENDER}`, import.meta.url).href;
  return img;
}

export async function createPlaceMarkers(map, { onSelect } = {}) {
  // Only places with a committed AI render (provenance in the manifest) get a marker and
  // replace their grey box; until renders exist the map shows no building icons.
  const manifest = await fetch(new URL('../assets/renders/manifest.json', import.meta.url)).then(r => (r.ok ? r.json() : {}), () => ({}));
  const PLACES = ALL_PLACES.filter(place => manifest[place.id]?.render?.path === place.render);
  const container = map.getContainer();
  const markers = [];
  const placeElements = [];
  const footprints = installVisitedFootprints(map, PLACES);

  for (const place of PLACES) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = `mini${place.hero ? ' mini-hero' : ''}`;
    element.setAttribute('aria-label', `${place.name}, ${place.category}`);
    element.append(renderImage(place, 'mini-render'));
    element.addEventListener('click', event => {
      event.stopPropagation();
      if (onSelect) onSelect(place);
      else map.flyTo({ center: [place.longitude, place.latitude], zoom: Math.max(16, map.getZoom()), duration: reducedMotion() ? 0 : 1200, essential: false });
    });
    const marker = new Marker({ element, anchor: 'bottom', pitchAlignment: 'viewport', rotationAlignment: 'viewport', opacityWhenCovered: 0 })
      .setLngLat([place.longitude, place.latitude]).addTo(map);
    placeElements.push([place, element, marker]);
    markers.push(marker);
  }

  for (const city of CITIES) {
    const places = PLACES.filter(p => p.city === city.id);
    if (!places.length) continue;
    const ordered = [...places].sort((a, b) => Number(Boolean(b.hero)) - Number(Boolean(a.hero)));
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'city-stack';
    element.setAttribute('aria-label', `${city.name}: ${places.length} places. Zoom in`);
    element.innerHTML = `<span class="city-stack-renders"></span>
      <span class="city-stack-label">${escapeHTML(city.name)}<span class="city-stack-count">${places.length}</span></span>`;
    element.querySelector('.city-stack-renders').append(...ordered.slice(0, 3).reverse().map(p => renderImage(p, 'city-stack-render')));
    element.addEventListener('click', event => {
      event.stopPropagation();
      const bounds = new LngLatBounds();
      for (const p of places) bounds.extend([p.longitude, p.latitude]);
      map.fitBounds(bounds, { padding: { top: 140, bottom: 120, left: 60, right: 60 }, maxZoom: 14, duration: reducedMotion() ? 0 : 1600 });
    });
    const anchor = places.reduce((sum, p) => [sum[0] + p.longitude / places.length, sum[1] + p.latitude / places.length], [0, 0]);
    markers.push(new Marker({ element, anchor: 'bottom', pitchAlignment: 'viewport', rotationAlignment: 'viewport', opacityWhenCovered: 0 })
      .setLngLat(anchor).addTo(map));
  }

  let frame = 0;
  const update = () => {
    frame = 0;
    const zoom = map.getZoom();
    container.style.setProperty('--mini-size', `${miniatureSize(zoom)}px`);
    const tilt = Math.sin(map.getPitch() * Math.PI / 180);
    for (const [place, element, marker] of placeElements) {
      const metres = footprints.footprintMetres(place);
      element.style.setProperty('--mini-size', `${placeMiniatureSize(zoom, place.latitude, metres)}px`);
      // The coordinate is the footprint's middle: drop the base forward by half the
      // footprint's on-screen depth so the miniature fills the lot its box left.
      const halfDepth = metres / 2 / metresPerPixel(zoom, place.latitude) * tilt;
      marker.setOffset([0, Math.round(halfDepth)]);
    }
    container.classList.toggle('show-city-stacks', zoom < CITY_STACK_ZOOM);
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
  map.on('zoom', schedule);
  map.on('pitch', schedule);
  map.on('idle', schedule); // footprints are measured once tiles load
  update();
  return { markers, update, destroy() { map.off('zoom', schedule); map.off('pitch', schedule); map.off('idle', schedule); footprints.destroy(); markers.forEach(m => m.remove()); } };
}
