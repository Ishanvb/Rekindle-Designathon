import { escapeHTML, formatDate } from '../model.js';
import { PLACES, renderFor } from '../places.js';
import { BUILDING_MIN_ZOOM, buildingCamera, placementFor, featureContains } from '../building-placement.js';
export { featureContains } from '../building-placement.js';
import { entriesForPlace, entryFromMemory } from './entries.js';
import { animateEntryIn, animateEntryOut, renderEntryDetail } from './entry.js';

/** Tilted street-level framing of a place; padding keeps it above the sheet. */
export function placeCamera(place, placement = placementFor(place)) {
  const camera = placement ? buildingCamera(place, placement)
    : { center: [place.longitude, place.latitude], zoom: 16.9, pitch: 55, bearing: -28 };
  return { ...camera, padding: SHEET_PADDING };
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

/** The first registered place whose coordinate sits inside a tapped building. */
export function placeForBuildings(features, hasEntries = () => true) {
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
export function createPlaceView(screen, map, { getMemories = () => [], loadBuildingLayer = () => import('../building-layer.js') } = {}) {
  const stylesheets = [];
  for (const file of ['./place.css', './entry.css']) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL(file, import.meta.url).href;
    document.head.append(stylesheet); stylesheets.push(stylesheet);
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

  let current = null, disposed = false, opener = null, openingFrame = 0, viewToken = 0, entryToken = 0, layerPromise = null;
  const status = document.createElement('span'); status.className = 'sr-only'; status.setAttribute('role', 'status'); screen.append(status);
  function ensureLayer() {
    if (disposed) return Promise.resolve(null);
    if (!layerPromise) layerPromise = loadBuildingLayer().then(({ createBuildingLayer }) => disposed ? null : createBuildingLayer(map, { onSelect: place => open(place) })).catch(error => {
      layerPromise = null; console.warn('Building layer unavailable:', error); return null;
    });
    return layerPromise;
  }
  const loadAtStreetZoom = () => { if (map.getZoom() >= BUILDING_MIN_ZOOM) void ensureLayer(); };
  map.on('zoom', loadAtStreetZoom); loadAtStreetZoom();
  let currentEntries = [];
  let restore = null;
  let openEntryRow = null;
  let activeTile = null;
  let hideTimer = 0;
  let flyingTile = null;
  // Building artwork for the entry header: same render source as the map miniatures.
  let manifest = null;
  const loadManifest = () => manifest ||= fetch(new URL('../../assets/renders/manifest.json', import.meta.url))
    .then(response => (response.ok ? response.json() : {}), () => ({}));

  async function openEntry(row) {
    const entry = currentEntries.find(item => item.id === row.dataset.entryId);
    if (!entry) return;
    // Cancel any previous entry/return before reusing this page's DOM.
    closeEntry();
    const place = current, token = ++entryToken;
    openEntryRow = row;
    const buildingSrc = place.unregistered ? null : renderFor(await loadManifest(), place.id).src;
    if (disposed || token !== entryToken || current !== place) return;
    disposeEntry?.();
    const { back: entryBack, dispose } = renderEntryDetail(entryPage, { place: current, entry, buildingSrc });
    disposeEntry = dispose;
    entryBack.addEventListener('click', () => current?.unregistered ? close() : closeEntry({ animate: true }));
    entryPage.hidden = false;
    sheet.inert = true;
    back.hidden = true;
    entryBack.focus({ preventScroll: true });
    // The enlarged map tile expands into the photo frame when it shows this
    // entry's image; otherwise the whole page blurs in.
    flyingTile = entry.photo ? tileImageFor(entry.memoryId) : null;
    entryMotion = new AbortController();
    await animateEntryIn(entryPage, { screen, sourceTile: flyingTile, signal: entryMotion.signal });
  }

  let closingEntry = null;
  let disposeEntry = null;
  let entryMotion = null;
  /** Back from an entry. Animated from its Back button/Escape; instant otherwise. */
  async function closeEntry({ animate = false } = {}) {
    // Repeated Back/Escape must share the return, not invalidate its completion.
    if (animate && closingEntry) return closingEntry;
    const token = ++entryToken;
    entryMotion?.abort(); entryMotion = null;
    entryPage.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    disposeEntry?.(); // stop any voice memo as soon as the user leaves
    disposeEntry = null;
    if (entryPage.hidden) { sheet.inert = false; return; }
    if (animate && !reducedMotion()) {
      sheet.inert = false; // the list is already back underneath as the page clears
      entryMotion = new AbortController();
      closingEntry = animateEntryOut(entryPage, { screen, targetTile: flyingTile, signal: entryMotion.signal });
      await closingEntry;
      if (disposed || token !== entryToken) return;
    }
    closingEntry = null;
    entryMotion = null;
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
    if (disposed || !PLACES.some(item => item.id === place?.id) || screen.dataset.mapScope !== 'personal' || screen.classList.contains('creation-open')) return false;
    const entries = entriesFor(place);
    const switching = Boolean(current);
    const token = ++viewToken;
    if (!switching) {
      opener = document.activeElement;
      restore = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), padding: map.getPadding() };
    }
    closeEntry();
    current = place;
    currentEntries = entries;
    clearTimeout(hideTimer); hideTimer = 0;
    cancelAnimationFrame(openingFrame); openingFrame = 0;
    resetSheetDrag();
    sheet.inert = false;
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
    screen.dataset.view = 'place'; delete screen.dataset.focusedBuilding;
    status.textContent = `Showing experiences at ${place.name}.`;
    tileObserver.observe(map.getContainer(), { childList: true, subtree: true, attributes: true, attributeFilter: ['data-visible'] });
    const representative = tile ?? tileFor(place.id);
    if (motion) {
      // Sheet rise and tile growth start together, in the same frame.
      openingFrame = requestAnimationFrame(() => {
        openingFrame = 0;
        if (disposed || token !== viewToken) return;
        sheet.classList.remove('place-sheet--down');
        growStartedAt = performance.now();
        if (!screen.dataset.focusedBuilding) setActiveTile(representative?.isConnected ? representative : tileFor(place.id));
      });
    } else {
      growStartedAt = -Infinity;
      setActiveTile(representative);
    }
    map.stop();
    const camera = placeCamera(place);
    if (motion) map.easeTo({ ...camera, duration: MOTION_MS, easing: easeOut, essential: false });
    else map.jumpTo(camera);
    back.focus({ preventScroll: true });
    // The geographic model stays in this same MapLibre scene. Loading and exact
    // footprint placement never mount a separate model renderer or canvas.
    void ensureLayer().then(async layer => {
      if (!layer || disposed || token !== viewToken) return;
      const record = await layer.prepare(place);
      if (!record || disposed || token !== viewToken) return;
      // Model readiness refines only the map. The sheet owns its opening frame
      // regardless of whether this asset is cold, cached, missing or delayed.
      setActiveTile(null); tileObserver.disconnect();
      screen.dataset.focusedBuilding = place.id;
      map.stop();
      const exact = placeCamera(place, layer.placement(place));
      if (motion) map.easeTo({ ...exact, duration: MOTION_MS, easing: easeOut, essential: false });
      else map.jumpTo(exact);
    }).catch(error => {
      if (!disposed && token === viewToken) console.warn('Place model unavailable:', error);
    });
    return true;
  }

  function openUnregisteredPhoto(memory, element) {
    const location = memory?.location;
    if (disposed || memory?.type !== 'photo' || !Number.isFinite(location?.longitude) || !Number.isFinite(location?.latitude)
      || screen.dataset.mapScope !== 'personal' || screen.classList.contains('creation-open')) return false;
    if (!current) {
      opener = document.activeElement;
      restore = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), padding: map.getPadding() };
    }
    viewToken++;
    closeEntry(); cancelAnimationFrame(openingFrame); openingFrame = 0;
    clearTimeout(hideTimer); hideTimer = 0; resetSheetDrag(); tileObserver.disconnect(); setActiveTile(null);
    current = { id: `memory:${memory.id}`, name: location.placeName || 'Memory', longitude: location.longitude, latitude: location.latitude, unregistered: true };
    currentEntries = [{ ...entryFromMemory(memory), locationLabel: location.placeName, locationContext: location.context }];
    activeTile = element || null;
    sheet.hidden = true; back.hidden = true; screen.dataset.view = 'place'; delete screen.dataset.focusedBuilding;
    void openEntry({ dataset: { entryId: memory.id }, focus() { element?.focus?.({ preventScroll: true }); } });
    return true;
  }

  /** Closing reverses it: the sheet lowers, the tile shrinks and the camera returns. */
  function close({ restoreCamera = true, animate = true } = {}) {
    if (!current) return;
    const token = ++viewToken;
    closeEntry();
    clearTimeout(hideTimer); hideTimer = 0;
    resetSheetDrag();
    cancelAnimationFrame(openingFrame); openingFrame = 0; tileObserver.disconnect();
    current = null;
    currentEntries = [];
    back.hidden = true;
    delete screen.dataset.view; delete screen.dataset.focusedBuilding; status.textContent = '';
    const motion = animate && !reducedMotion();
    // Shrink back on the same clock as the sheet lowering.
    const shrinking = activeTile;
    growStartedAt = motion ? performance.now() : -Infinity;
    setActiveTile(null);
    if (shrinking) syncGrowth(shrinking, 0);
    if (restoreCamera) map.stop();
    if (motion) {
      sheet.classList.add('place-sheet--down');
      hideTimer = setTimeout(() => {
        if (token !== viewToken || current || disposed) return;
        hideTimer = 0; sheet.hidden = true; sheet.classList.remove('place-sheet--down');
      }, MOTION_MS);
      if (restoreCamera && restore) map.easeTo({ ...restore, duration: MOTION_MS, easing: easeOut, essential: false });
    } else {
      sheet.hidden = true;
      sheet.classList.remove('place-sheet--down');
      if (restoreCamera && restore) map.jumpTo(restore);
    }
    restore = null;
    if (restoreCamera && opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  }

  // Tiles and stacks are mounted asynchronously and stacks are rebuilt as the
  // camera moves: keep whatever currently represents the open place enlarged.
  const tileObserver = new MutationObserver(() => {
    if (!current) return;
    if (!activeTile?.isConnected || activeTile.dataset.visible === 'false') setActiveTile(tileFor(current.id));
  });

  back.addEventListener('click', () => close());

  // Collapsing the sheet is another way out: drag its grabber or header down
  // past a threshold (or flick it) to close the place; shorter drags spring back.
  // Tapping the grabber (or Enter on it) collapses it straight away.
  let sheetDrag = null;
  function resetSheetDrag() {
    const drag = sheetDrag;
    sheetDrag = null;
    if (drag) {
      try { sheet.releasePointerCapture(drag.id); } catch { /* capture may already be released */ }
    }
    sheet.classList.remove('is-dragging');
    sheet.style.transform = '';
  }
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
  const escape = event => {
    if (event.key !== 'Escape' || !current) return;
    event.preventDefault();
    if (!entryPage.hidden && !current.unregistered) closeEntry({ animate: true });
    else close();
  };
  document.addEventListener('keydown', escape);
  const leave = () => close({ restoreCamera: false, animate: false });
  map.getContainer().addEventListener('map-scope-change', leave);
  const timeline = screen.querySelector('#memory-timeline');
  for (const type of ['pointerdown', 'keydown', 'change']) timeline?.addEventListener(type, leave, { capture: true });
  const observer = new MutationObserver(() => { if (current && screen.classList.contains('creation-open')) leave(); });
  observer.observe(screen, { attributes: true, attributeFilter: ['class'] });

  // Tapping a real 3D building opens the place whose coordinate lies inside it.
  // Empty places can open too; their verified model remains useful on My Map.
  const onBuilding = event => {
    if (screen.dataset.mapScope !== 'personal' || !entryPage.hidden || screen.classList.contains('creation-open')) return;
    const place = placeForBuildings(event.features ?? []);
    if (place) open(place);
  };
  map.on('click', 'buildings-3d', onBuilding);

  // Design review shortcut: open STC straight away once the style can move.
  const params = new URLSearchParams(window.location.search);
  if (params.get('screen') === 'place') {
    const stc = PLACES.find(place => place.id === (params.get('place') || 'stc-waterloo'));
    if (stc && map.isStyleLoaded()) open(stc, { animate: false });
    else if (stc) map.once('style.load', () => { if (!disposed) open(stc, { animate: false }); });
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
      if (ids.size !== 1 || screen.dataset.mapScope !== 'personal' || screen.classList.contains('creation-open')) return false;
      const place = PLACES.find(item => item.id === [...ids][0]);
      return place ? open(place, { tile: element ?? null }) : false;
    },
    selectMemory(memory, element) {
      const place = PLACES.find(item => item.id === memory?.placeId);
      if (screen.dataset.mapScope !== 'personal') return false;
      return place ? open(place, { tile: element ?? null }) : openUnregisteredPhoto(memory, element);
    },
    get isOpen() { return Boolean(current); },
    destroy() {
      if (disposed) return;
      close({ restoreCamera: false, animate: false }); disposed = true; entryToken++;
      cancelAnimationFrame(openingFrame); clearTimeout(hideTimer); disposeEntry?.();
      tileObserver.disconnect(); observer.disconnect(); map.off('zoom', loadAtStreetZoom);
      document.removeEventListener('keydown', escape); map.getContainer().removeEventListener('map-scope-change', leave);
      for (const type of ['pointerdown', 'keydown', 'change']) timeline?.removeEventListener(type, leave, { capture: true });
      map.off('click', 'buildings-3d', onBuilding); layerPromise?.then(layer => layer?.destroy());
      sheet.remove(); back.remove(); entryPage.remove(); status.remove(); stylesheets.forEach(stylesheet => stylesheet.remove());
    },
  };
}
