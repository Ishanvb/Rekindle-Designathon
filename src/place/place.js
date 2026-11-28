import { escapeHTML, formatDate } from '../model.js';
import { PLACES, renderFor } from '../places.js';
import { PLACE_ENTRIES } from './fixtures.js';
import { entriesForPlace } from './entries.js';
import { animateEntryIn, animateEntryOut, renderEntryDetail } from './entry.js';

/** Tilted street-level framing of a place; padding keeps it above the sheet. */
export function placeCamera(place) {
  return { center: [place.longitude, place.latitude], zoom: 16.9, pitch: 55, bearing: -28 };
}

/** Markup for the place sheet. Each row opens that entry's detail page. */
export function renderPlaceSheet(sheet, place, placeEntries) {
  const entries = [...placeEntries].sort((a, b) => (b.experiencedOn ?? '').localeCompare(a.experiencedOn ?? ''));
  const count = entries.length;
  sheet.setAttribute('aria-label', place.name);
  sheet.innerHTML = `
    <button class="place-grabber" type="button" aria-label="Collapse and return to the map"><span></span></button>
    <header class="place-header">
      <h2>You have ${count} experience${count === 1 ? '' : 's'} here</h2>
      <span class="place-sort">Sort</span>
    </header>
    <ol class="place-entries">
      ${entries.map(entry => `
        <li class="place-entry glass"><button type="button" data-entry-id="${escapeHTML(entry.id)}">
          <span class="place-entry-meta">${entry.experiencedOn
            ? `<time datetime="${entry.experiencedOn}">${formatDate(entry.experiencedOn, { month: 'short', day: 'numeric' })}</time>`
            : '<span>Date unknown</span>'}${entry.demo ? '<span class="place-entry-demo">Demo</span>' : ''}</span>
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
export function placeForBuildings(features, hasEntries = id => Boolean(PLACE_ENTRIES[id])) {
  return PLACES.find(place => hasEntries(place.id)
    && features.some(feature => featureContains(feature.geometry, [place.longitude, place.latitude]))) ?? null;
}

// Filled MingCute back icon (.icon-back is defined in memory-composer.css).
const BACK_ICON = '<span class="icon icon-back" aria-hidden="true"></span>';
// Camera padding: the place lands midway between the status bar (59px) and
// the sheet's top edge (416px), i.e. at y ≈ 237 in the open area above it.
const SHEET_PADDING = { top: 59, bottom: 428, left: 0, right: 0 };
// One shared duration so the tile growth, camera move and sheet rise stay in step
// (matches the .56s transitions in place.css).
const MOTION_MS = 560;
const GROW = 2.8;          // how much the tapped photo tile/stack enlarges
const PIN_OFFSET = 14;     // memory-layer.js lifts every marker 14px above its point
const STACK_SHIFT = 4;     // each card behind the front one is offset 4px up-left (memory-layer.css)
const CSS_EASE = 'cubic-bezier(.22,.8,.22,1)'; // = --ease, the sheet's curve
const easeOut = t => 1 - (1 - t) ** 3;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Place view: tapping a place's memory tile (or its building) opens its
 * experiences beneath a tilted framing of that place; Back (or Escape) restores
 * the map exactly as it was. Tapping another place's tile while open switches
 * to that place. Any place with at least one personal memory has entries.
 * `?screen=place` still opens STC directly for design review.
 */
export function createPlaceView(screen, map, { getMemories = () => [] } = {}) {
  for (const file of ['./place.css', './entry.css']) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL(file, import.meta.url).href;
    document.head.append(stylesheet);
  }
  const sheet = document.createElement('section');
  sheet.className = 'place-sheet glass';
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
  let currentEntries = [];
  let restore = null;
  let openEntryRow = null;
  let activeTile = null;
  let hideTimer = 0;
  let flyingTile = null;
  // Building artwork for the entry header: same render source as the map miniatures.
  const manifest = fetch(new URL('../../assets/renders/manifest.json', import.meta.url))
    .then(response => (response.ok ? response.json() : {}), () => ({}));

  async function openEntry(row) {
    const entry = currentEntries.find(item => item.id === row.dataset.entryId);
    if (!entry) return;
    openEntryRow = row;
    const buildingSrc = renderFor(await manifest, current.id).src;
    const { back: entryBack, dispose } = renderEntryDetail(entryPage, { place: current, entry, buildingSrc });
    disposeEntry = dispose;
    entryBack.addEventListener('click', () => closeEntry({ animate: true }));
    entryPage.hidden = false;
    sheet.inert = true;
    back.hidden = true;
    entryBack.focus({ preventScroll: true });
    // The enlarged map tile expands into the photo frame when it shows this
    // entry's image; otherwise the whole page blurs in.
    flyingTile = entry.photo ? tileImageFor(entry.memoryId) : null;
    await animateEntryIn(entryPage, { screen, sourceTile: flyingTile });
  }

  let closingEntry = null;
  let disposeEntry = null;
  /** Back from an entry. Animated from its Back button/Escape; instant otherwise. */
  async function closeEntry({ animate = false } = {}) {
    if (entryPage.hidden) return;
    disposeEntry?.(); // stop any voice memo as soon as the user leaves
    disposeEntry = null;
    if (animate && !reducedMotion()) {
      if (closingEntry) return closingEntry;
      sheet.inert = false; // the list is already back underneath as the page clears
      closingEntry = animateEntryOut(entryPage, { screen, targetTile: flyingTile });
      await closingEntry;
      closingEntry = null;
      if (entryPage.hidden) return;
    }
    entryPage.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    entryPage.hidden = true;
    entryPage.replaceChildren();
    screen.querySelector('.entry-flight')?.remove();
    if (flyingTile) flyingTile.style.visibility = '';
    flyingTile = null;
    sheet.inert = false;
    if (current) back.hidden = false;
    openEntryRow?.focus({ preventScroll: true });
    openEntryRow = null;
  }

  sheet.addEventListener('click', event => {
    const row = event.target.closest('button[data-entry-id]');
    if (row && current) openEntry(row);
  });

  const entriesFor = place => entriesForPlace(place.id, getMemories());

  // What represents a place on the map right now: the stack holding its
  // memories when they are grouped (memory-layer.js stacks), else its own
  // tile, team photo first.
  function tileFor(placeId) {
    const ids = new Set(getMemories().filter(memory => memory?.placeId === placeId).map(memory => memory.id));
    const stack = [...screen.querySelectorAll('.memory-stack[data-memory-ids]')]
      .find(element => element.dataset.memoryIds.split(' ').some(id => ids.has(id)));
    if (stack) return stack;
    const tiles = [...screen.querySelectorAll('.placed-memory-pin[data-memory-id]')]
      .filter(tile => ids.has(tile.dataset.memoryId) && tile.dataset.visible !== 'false');
    return tiles.find(tile => tile.dataset.memoryId === `team-photo-${placeId}`)
      ?? tiles.find(tile => tile.dataset.memoryType === 'photo') ?? tiles[0] ?? null;
  }

  /** The tile image showing a memory inside the active pin or stack (for the entry flight). */
  function tileImageFor(memoryId) {
    if (!activeTile || !memoryId) return null;
    if (activeTile.classList.contains('memory-stack')) {
      const top = activeTile.querySelector('.memory-stack__frames>.media-tile:last-child');
      return top?.dataset.memoryId === memoryId ? top : null;
    }
    return activeTile.dataset.memoryId === memoryId ? activeTile.querySelector('.media-tile') : null;
  }

  // Growth runs on the same clock as the sheet: it starts in the frame the
  // sheet starts rising and lasts MOTION_MS. If the map swaps the element
  // mid-way (stacks regroup while the camera moves), the replacement picks up
  // from the same point instead of jumping or replaying its pop-in.
  let growStartedAt = -Infinity;
  const growTarget = tile => tile?.classList.contains('memory-stack')
    ? tile.querySelector('.memory-stack__frames') : tile?.querySelector('.media-tile');

  /**
   * Pose of the growing tile at progress t (0 rest … 1 grown): scaled up and
   * moved so the visible front photo — not the pin or the stack's box — ends
   * centred on the place. In a stack the front card is shifted up-left by
   * STACK_SHIFT per card behind it, so that shift (scaled) is undone too.
   */
  /** How far the tile's centre sits above its map point: the marker offset,
   *  plus half its height when MapLibre anchors it by the bottom edge. */
  function dropFor(tile) {
    const bottomAnchored = /translate\(-50%,\s*-100%\)/.test(tile.style.transform);
    return PIN_OFFSET + (bottomAnchored ? tile.offsetHeight / 2 : 0);
  }

  function growPose(tile, t) {
    const scale = 1 + (GROW - 1) * t;
    const drop = dropFor(tile) * t;
    if (!tile.classList.contains('memory-stack')) return { scale: String(scale), translate: `0px ${drop}px` };
    const behind = Math.min(3, Number(tile.dataset.memoryCount) || 1) - 1;
    const front = STACK_SHIFT * (2 - behind) * scale * t;
    return { scale: String(scale), translate: `${front}px ${drop + front}px` };
  }
  const growFrames = (tile, from, to) => [growPose(tile, from), growPose(tile, to)];

  /** Hold (or clear) the grown end state inline on the element that grows. */
  function holdGrown(tile, grown) {
    const target = growTarget(tile);
    if (!target) return;
    const pose = grown ? growPose(tile, 1) : { scale: '', translate: '' };
    target.style.scale = pose.scale;
    target.style.translate = pose.translate;
  }

  /** Animate a tile between rest (0) and grown (1), from wherever the shared clock is. */
  function syncGrowth(tile, toward) {
    const target = growTarget(tile);
    if (!target || reducedMotion()) return;
    const elapsed = performance.now() - growStartedAt;
    if (elapsed >= MOTION_MS) return; // already settled: the class holds the end state
    const progress = easeOut(Math.max(0, elapsed) / MOTION_MS);
    const from = toward === 1 ? progress : 1 - progress;
    target.getAnimations().forEach(animation => animation.cancel());
    target.animate(growFrames(tile, from, toward), { duration: MOTION_MS - Math.max(0, elapsed), easing: CSS_EASE });
  }

  function setActiveTile(tile) {
    if (tile === activeTile) return;
    if (activeTile) { activeTile.classList.remove('place-tile-active'); holdGrown(activeTile, false); }
    activeTile = tile;
    if (!activeTile) return;
    activeTile.classList.add('place-tile-active');
    holdGrown(activeTile, true);
    syncGrowth(activeTile, 1);
  }

  /**
   * Opening: the tapped tile grows while the camera eases to the place framing
   * (carrying the tile upward) and the sheet rises from the bottom, all at once.
   */
  function open(place, { animate = true, tile = null } = {}) {
    const entries = entriesFor(place);
    if (!entries.length) return false;
    if (current?.id === place.id) return true;
    const switching = Boolean(current);
    if (!switching) {
      restore = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), padding: map.getPadding() };
    }
    closeEntry();
    current = place;
    currentEntries = entries;
    clearTimeout(hideTimer);
    renderPlaceSheet(sheet, place, entries);
    const motion = animate && !reducedMotion();
    if (switching) {
      // Already open: the sheet stays up and its contents refresh in place.
      sheet.classList.remove('place-sheet--down');
      if (motion) {
        for (const part of sheet.children) {
          part.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.22,.8,.22,1)' });
        }
      }
    } else {
      sheet.classList.toggle('place-sheet--down', motion);
      if (motion) {
        sheet.hidden = false;
        sheet.getBoundingClientRect(); // commit the lowered start before rising
      }
    }
    sheet.hidden = back.hidden = false;
    screen.dataset.view = 'place';
    const representative = tile ?? tileFor(place.id);
    if (motion) {
      // Sheet rise and tile growth start together, in the same frame.
      requestAnimationFrame(() => {
        sheet.classList.remove('place-sheet--down');
        growStartedAt = performance.now();
        if (current === place) setActiveTile(representative?.isConnected ? representative : tileFor(place.id));
      });
    } else {
      growStartedAt = -Infinity;
      setActiveTile(representative);
    }
    map.stop();
    const camera = { ...placeCamera(place), padding: SHEET_PADDING };
    if (motion) map.easeTo({ ...camera, duration: MOTION_MS, easing: easeOut, essential: false });
    else map.jumpTo(camera);
    back.focus({ preventScroll: true });
    return true;
  }

  /** Closing reverses it: the sheet lowers, the tile shrinks and the camera returns. */
  function close() {
    if (!current) return;
    closeEntry();
    current = null;
    currentEntries = [];
    back.hidden = true;
    delete screen.dataset.view;
    const motion = !reducedMotion();
    // Shrink back on the same clock as the sheet lowering.
    const shrinking = activeTile;
    growStartedAt = motion ? performance.now() : -Infinity;
    setActiveTile(null);
    if (shrinking) syncGrowth(shrinking, 0);
    map.stop();
    if (motion) {
      sheet.classList.add('place-sheet--down');
      hideTimer = setTimeout(() => { sheet.hidden = true; sheet.classList.remove('place-sheet--down'); }, MOTION_MS);
      if (restore) map.easeTo({ ...restore, duration: MOTION_MS, easing: easeOut, essential: false });
    } else {
      sheet.hidden = true;
      if (restore) map.jumpTo(restore);
    }
    restore = null;
  }

  // Tiles and stacks are mounted asynchronously and stacks are rebuilt as the
  // camera moves: keep whatever currently represents the open place enlarged.
  new MutationObserver(() => {
    if (!current) return;
    if (!activeTile?.isConnected || activeTile.dataset.visible === 'false') setActiveTile(tileFor(current.id));
  }).observe(map.getContainer(), { childList: true, subtree: true, attributes: true, attributeFilter: ['data-visible'] });

  back.addEventListener('click', close);

  // Collapsing the sheet is another way out: drag its grabber or header down
  // past a threshold (or flick it) to close the place; shorter drags spring back.
  // Tapping the grabber (or Enter on it) collapses it straight away.
  let sheetDrag = null;
  sheet.addEventListener('pointerdown', event => {
    if (!current || !entryPage.hidden || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (!event.target.closest('.place-grabber, .place-header')) return;
    const k = (screen.getBoundingClientRect().width || 390) / 390;
    sheetDrag = { id: event.pointerId, y: event.clientY, t: event.timeStamp, k, offset: 0, velocity: 0, moved: 0, onGrabber: Boolean(event.target.closest('.place-grabber')) };
    try { sheet.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    sheet.classList.add('is-dragging');
  });
  sheet.addEventListener('pointermove', event => {
    if (!sheetDrag || event.pointerId !== sheetDrag.id) return;
    const dy = (event.clientY - sheetDrag.y) / sheetDrag.k;
    const offset = dy > 0 ? dy : Math.max(-24, dy * .25); // resist pulling up
    const dt = Math.max(1, event.timeStamp - sheetDrag.t);
    sheetDrag.velocity = sheetDrag.velocity * .4 + ((offset - sheetDrag.offset) / dt) * .6;
    sheetDrag.moved = Math.max(sheetDrag.moved, Math.abs(dy));
    sheetDrag.offset = offset;
    sheetDrag.t = event.timeStamp;
    sheet.style.transform = `translateY(${offset}px)`;
  });
  function endSheetDrag(event) {
    if (!sheetDrag || event.pointerId !== sheetDrag.id) return;
    const drag = sheetDrag;
    sheetDrag = null;
    sheet.classList.remove('is-dragging');
    const collapse = event.type !== 'pointercancel'
      && (drag.offset > 110 || drag.velocity > .6 || (drag.onGrabber && drag.moved < 4));
    if (collapse) {
      close(); // animates on from wherever the finger left the sheet
      sheet.style.transform = '';
    } else {
      sheet.style.transform = ''; // springs back up via the sheet transition
    }
  }
  sheet.addEventListener('pointerup', endSheetDrag);
  sheet.addEventListener('pointercancel', endSheetDrag);
  sheet.addEventListener('click', event => {
    // Keyboard activation of the grabber (pointer taps are handled above).
    if (event.detail === 0 && event.target.closest('.place-grabber')) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !current) return;
    event.preventDefault();
    if (!entryPage.hidden) closeEntry({ animate: true });
    else close();
  });

  // Tapping a real 3D building opens the place whose coordinate lies inside it.
  // Only places with entries, and only on My Map (entries are personal).
  map.on('click', 'buildings-3d', event => {
    if (screen.dataset.mapScope !== 'personal' || !entryPage.hidden || screen.classList.contains('creation-open')) return;
    const place = placeForBuildings(event.features ?? [], id => entriesForPlace(id, getMemories()).length > 0);
    if (place) open(place);
  });

  // Design review shortcut: open STC straight away once the style can move.
  if (new URLSearchParams(window.location.search).get('screen') === 'place') {
    const stc = PLACES.find(place => place.id === 'stc-waterloo');
    if (map.isStyleLoaded()) open(stc, { animate: false });
    else map.once('style.load', () => open(stc, { animate: false }));
  }

  return {
    open,
    close,
    /**
     * Tile tap hook for memory-layer.js's onSelect: a tile pinned to a known
     * place opens that place's view on My Map (or switches to it when another
     * place is open) instead of the memory viewer. Unplaced session memories
     * return false and keep the memory viewer.
     */
    /**
     * Stack tap hook: a stack whose memories all belong to one known place
     * opens that place straight away (no fan-out step). Stacks spanning
     * several places return false and keep memory-layer.js's fan-out.
     */
    selectStack(memories, element) {
      const ids = new Set(memories.map(memory => memory?.placeId));
      if (ids.size !== 1 || screen.dataset.mapScope !== 'personal') return false;
      const place = PLACES.find(item => item.id === [...ids][0]);
      return place ? open(place, { tile: element ?? null }) : false;
    },
    selectMemory(memory, element) {
      const place = PLACES.find(item => item.id === memory?.placeId);
      if (!place || screen.dataset.mapScope !== 'personal') return false;
      return open(place, { tile: element ?? null });
    },
    get isOpen() { return Boolean(current); },
  };
}
