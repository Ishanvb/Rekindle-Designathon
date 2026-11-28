import { escapeHTML, formatDate } from '../model.js';
import { PLACES, renderFor } from '../places.js';
import { PLACE_ENTRIES } from './fixtures.js';
import { renderEntryDetail } from './entry.js';

/** Tilted street-level framing of a place; padding keeps it above the sheet. */
export function placeCamera(place) {
  return { center: [place.longitude, place.latitude], zoom: 16.9, pitch: 55, bearing: -28 };
}

/** Markup for the place sheet. Each row opens that entry's detail page. */
export function renderPlaceSheet(sheet, place, placeEntries) {
  const entries = [...placeEntries].sort((a, b) => b.experiencedOn.localeCompare(a.experiencedOn));
  const count = entries.length;
  sheet.setAttribute('aria-label', place.name);
  sheet.innerHTML = `
    <header class="place-header">
      <h2>You have ${count} experience${count === 1 ? '' : 's'}</h2>
      <span class="place-sort">Sort Recent</span>
    </header>
    <ol class="place-entries">
      ${entries.map(entry => `
        <li class="place-entry"><button type="button" data-entry-id="${escapeHTML(entry.id)}">
          <time datetime="${entry.experiencedOn}">${formatDate(entry.experiencedOn, { month: 'short', day: 'numeric' })}</time>
          <p>${escapeHTML(entry.title)}</p>
        </button></li>`).join('')}
    </ol>`;
}

/** Ray-casting point-in-polygon on one GeoJSON ring of [lng, lat] pairs. */
function ringContains(ring, [x, y]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function featureContains(geometry, point) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates]
    : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  return polygons.some(([outer, ...holes]) => ringContains(outer, point) && !holes.some(hole => ringContains(hole, point)));
}

/** The first place with entries whose coordinate sits inside a tapped building. */
export function placeForBuildings(features) {
  return PLACES.find(place => PLACE_ENTRIES[place.id]
    && features.some(feature => featureContains(feature.geometry, [place.longitude, place.latitude]))) ?? null;
}

const BACK_ICON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 4.5-5.5 5.5 5.5 5.5"/></svg>';
const SHEET_PADDING = { top: 40, bottom: 428, left: 0, right: 0 };

/**
 * Place view: tapping a place's building opens its experiences beneath a
 * tilted framing of that building; Back (or Escape) restores the map exactly
 * as it was. Only places with entries open the view. No animation yet.
 * `?screen=place` still opens STC directly for design review.
 */
export function createPlaceView(screen, map) {
  for (const file of ['./place.css', './entry.css']) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL(file, import.meta.url).href;
    document.head.append(stylesheet);
  }
  const sheet = document.createElement('section');
  sheet.className = 'place-sheet';
  sheet.hidden = true;
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'place-back glass';
  back.setAttribute('aria-label', 'Back to map');
  back.innerHTML = BACK_ICON;
  back.hidden = true;
  const entryPage = document.createElement('section');
  entryPage.className = 'entry-page';
  entryPage.hidden = true;
  screen.querySelector('#map-surface').after(sheet, back, entryPage);

  let current = null;
  let restore = null;
  let openEntryRow = null;
  // Building artwork for the entry header: same render source as the map miniatures.
  const manifest = fetch(new URL('../../assets/renders/manifest.json', import.meta.url))
    .then(response => (response.ok ? response.json() : {}), () => ({}));

  async function openEntry(row) {
    const entry = PLACE_ENTRIES[current.id].find(item => item.id === row.dataset.entryId);
    if (!entry) return;
    openEntryRow = row;
    const buildingSrc = renderFor(await manifest, current.id).src;
    const entryBack = renderEntryDetail(entryPage, { place: current, entry, buildingSrc });
    entryBack.addEventListener('click', closeEntry);
    entryPage.hidden = false;
    sheet.inert = true;
    back.hidden = true;
    entryBack.focus({ preventScroll: true });
  }

  function closeEntry() {
    if (entryPage.hidden) return;
    entryPage.hidden = true;
    entryPage.replaceChildren();
    sheet.inert = false;
    if (current) back.hidden = false;
    openEntryRow?.focus({ preventScroll: true });
    openEntryRow = null;
  }

  sheet.addEventListener('click', event => {
    const row = event.target.closest('button[data-entry-id]');
    if (row && current) openEntry(row);
  });

  function open(place) {
    const entries = PLACE_ENTRIES[place.id];
    if (!entries) return false;
    if (!current) {
      restore = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), padding: map.getPadding() };
    }
    current = place;
    renderPlaceSheet(sheet, place, entries);
    sheet.hidden = back.hidden = false;
    screen.dataset.view = 'place';
    map.stop();
    map.jumpTo({ ...placeCamera(place), padding: SHEET_PADDING });
    back.focus({ preventScroll: true });
    return true;
  }

  function close() {
    if (!current) return;
    closeEntry();
    current = null;
    sheet.hidden = back.hidden = true;
    delete screen.dataset.view;
    map.stop();
    if (restore) map.jumpTo(restore);
    restore = null;
  }

  back.addEventListener('click', close);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !current) return;
    event.preventDefault();
    if (!entryPage.hidden) closeEntry();
    else close();
  });

  // Tapping a real 3D building opens the place whose coordinate lies inside it.
  // Only places with entries, and only on My Map (entries are personal).
  map.on('click', 'buildings-3d', event => {
    if (current || screen.dataset.mapScope !== 'personal') return;
    const place = placeForBuildings(event.features ?? []);
    if (place) open(place);
  });

  // Design review shortcut: open STC straight away once the style can move.
  if (new URLSearchParams(window.location.search).get('screen') === 'place') {
    const stc = PLACES.find(place => place.id === 'stc-waterloo');
    if (map.isStyleLoaded()) open(stc);
    else map.once('style.load', () => open(stc));
  }

  return {
    open,
    close,
    get isOpen() { return Boolean(current); },
  };
}
