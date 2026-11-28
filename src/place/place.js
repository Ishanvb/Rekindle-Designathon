import { escapeHTML, formatDate } from '../model.js';
import { STC_PLACE } from './fixtures.js';

/** Tilted street-level framing of a place; padding keeps it above the sheet. */
export function placeCamera(place) {
  return { center: [place.longitude, place.latitude], zoom: 16.9, pitch: 55, bearing: -28 };
}

/** Static markup for the place sheet. Rows are not yet interactive. */
export function renderPlaceSheet(sheet, place) {
  const entries = [...place.entries].sort((a, b) => b.experiencedOn.localeCompare(a.experiencedOn));
  const count = entries.length;
  sheet.setAttribute('aria-label', place.name);
  sheet.innerHTML = `
    <header class="place-header">
      <h2>You have ${count} experience${count === 1 ? '' : 's'}</h2>
      <span class="place-sort">Sort Recent</span>
    </header>
    <ol class="place-entries">
      ${entries.map(entry => `
        <li class="place-entry">
          <time datetime="${entry.experiencedOn}">${formatDate(entry.experiencedOn, { month: 'short', day: 'numeric' })}</time>
          <p>${escapeHTML(entry.title)}</p>
        </li>`).join('')}
    </ol>`;
}

/** Lifts the selected place's real footprint above neighbouring volumes. */
export function addPlaceHighlight(map, place) {
  // Recede the surrounding campus so the selected place reads as the subject.
  if (map.getLayer('buildings-3d')) map.setPaintProperty('buildings-3d', 'fill-extrusion-opacity', .38);
  map.addSource('place-highlight', {
    type: 'geojson',
    data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [place.footprint] } },
  });
  map.addLayer({
    id: 'place-highlight',
    type: 'fill-extrusion',
    source: 'place-highlight',
    paint: {
      'fill-extrusion-color': '#dfe4ea',
      // Slightly taller than the basemap volume so the two never z-fight.
      'fill-extrusion-height': place.levels * 3.8 + 1,
      'fill-extrusion-opacity': .96,
      'fill-extrusion-vertical-gradient': true,
    },
  });
}

/**
 * Design preview only: `?screen=place` shows the STC place view statically.
 * Pin taps and transitions between screens are intentionally not wired yet.
 * Returns null on every other URL, so the normal map is untouched.
 */
export function initPlacePreview(screen) {
  if (new URLSearchParams(window.location.search).get('screen') !== 'place') return null;
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./place.css', import.meta.url).href;
  document.head.append(stylesheet);
  const sheet = document.createElement('section');
  sheet.className = 'place-sheet';
  screen.querySelector('#map-surface').after(sheet);
  // Preview convenience requested by the user: return to the default map page.
  const back = document.createElement('a');
  back.className = 'place-back glass';
  back.href = window.location.pathname;
  back.setAttribute('aria-label', 'Back to map');
  back.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 4.5-5.5 5.5 5.5 5.5"/></svg>';
  sheet.after(back);
  screen.dataset.view = 'place';
  renderPlaceSheet(sheet, STC_PLACE);
  return {
    /** Frames the place above the sheet before the first render, then highlights it. */
    attach({ map, ready }) {
      map.setPadding({ top: 40, bottom: 428 });
      map.jumpTo(placeCamera(STC_PLACE));
      ready.then(() => addPlaceHighlight(map, STC_PLACE));
    },
  };
}
