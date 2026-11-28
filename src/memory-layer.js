import { groupMemoryPoints, memoryFanOffsets, facesCamera, splitZoom } from './memory-stacks.js';
import { distanceMeters } from './location-model.js';
import { viewForZoom } from './tilt.js';

const artwork = name => new URL(`../assets/media/${name}.svg`, import.meta.url).href;
const TYPES = new Set(['photo', 'note', 'audio', 'video']);
const DAY_MS = 86_400_000;
const validTime = value => Number.isFinite(value) && Math.abs(value) <= 8.64e15;
const validLocation = point => Number.isFinite(point?.longitude) && Math.abs(point.longitude) <= 180
  && Number.isFinite(point?.latitude) && Math.abs(point.latitude) <= 90;

/** Scenario visit time takes priority; date-only records use noon for playback. */
export function memoryPlaybackTimestamp(memory) {
  const start = Date.parse(`${memory.experienceDate}T00:00:00Z`);
  if (!validTime(start) || new Date(start).toISOString().slice(0, 10) !== memory.experienceDate) return null;
  for (const value of [memory.demoTimestamp, memory.experienceTime]) {
    const timestamp = typeof value === 'number' ? value : typeof value === 'string'
      ? Date.parse(/^\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(value) ? `${memory.experienceDate}T${value}Z` : value) : NaN;
    if (validTime(timestamp) && timestamp >= start && timestamp < start + DAY_MS) return timestamp;
  }
  return start + DAY_MS / 2;
}

/** Reveal the visible journey day in motion; the selected day is authoritative at rest. */
export function createMemoryPlaybackFilter() {
  let date = null, presentedDate = null, start = NaN, timestamp = null, previousTimestamp = null, position = null, settled = false;
  const revealed = new Set();
  function syncDay() {
    const next = date && (!settled && timestamp !== null ? new Date(timestamp).toISOString().slice(0, 10) : date);
    if (presentedDate === next) return;
    presentedDate = next;
    start = Date.parse(`${presentedDate}T00:00:00Z`);
    revealed.clear();
  }
  return {
    setDate(value) {
      const next = value || null;
      if (date === next) return;
      date = next;
      settled = false;
      // Rapid target changes must not erase cards beside the still-presented
      // head. Only crossing the visible day boundary resets the reveal latch.
      syncDay();
    },
    setPlaybackTime(value, options = {}) {
      previousTimestamp = timestamp;
      timestamp = validTime(value) ? value : null;
      position = options.position || null;
      settled = Boolean(options.settled);
      syncDay();
    },
    includes(memory) {
      if (!date) return true;
      if (memory.experienceDate !== presentedDate) return false;
      if (revealed.has(memory)) return true;
      if (timestamp === null) return false;
      const sameDay = timestamp >= start && timestamp < start + DAY_MS;
      if (!sameDay) return false;
      const eventTime = memoryPlaybackTimestamp(memory);
      // Test the traversed interval in either direction: moving backwards must
      // not reveal the whole previous day before the blue head reaches it.
      const crossed = eventTime !== null && previousTimestamp !== null
        && eventTime >= Math.min(previousTimestamp, timestamp) && eventTime <= Math.max(previousTimestamp, timestamp);
      const initialPast = previousTimestamp === null && sameDay && eventTime !== null && eventTime <= timestamp;
      const nearby = sameDay && !(position?.altitude > 0) && validLocation(position) && validLocation(memory.location)
        && distanceMeters(position, memory.location) <= 90;
      if ((settled && sameDay) || crossed || initialPast || nearby) {
        revealed.add(memory);
        return true;
      }
      return false;
    },
  };
}

/** Shared decorative frame for the chooser, draft, and geographically placed memory. */
export function createMediaTile(memory, { size = 56 } = {}) {
  const type = TYPES.has(memory.type) ? memory.type : 'photo';
  const tile = document.createElement('span');
  tile.className = `media-tile media-tile--${type}`;
  tile.style.setProperty('--tile-size', `${size}px`);
  tile.setAttribute('aria-hidden', 'true');
  const face = document.createElement('span');
  face.className = 'media-tile__face';
  tile.append(face);

  if (type === 'note' && memory.text?.trim()) {
    const writing = document.createElement('span');
    writing.className = 'media-tile__writing';
    writing.textContent = memory.text;
    face.append(writing);
  } else {
    const image = document.createElement('img');
    image.alt = '';
    image.draggable = false;
    image.decoding = 'async';
    image.src = type === 'audio' ? artwork('chooser-waveform')
      : type === 'note' ? artwork('chooser-note')
      : type === 'video' ? memory.thumbnail || artwork('chooser-landscape')
      : memory.src || memory.thumbnail || artwork('chooser-landscape');
    face.append(image);
  }

  if (type === 'video') {
    const play = document.createElement('span');
    play.className = 'media-tile__play';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 20 20');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M6 3.8a1 1 0 0 1 1.5-.86l9 5.2a1 1 0 0 1 0 1.72l-9 5.2A1 1 0 0 1 6 14.2Z');
    svg.append(path);
    play.append(svg);
    face.append(play);
  }
  return tile;
}

/** Session-only memories. The map owns position; a child tile owns visual motion. */
export function createMemoryLayer({ getMapController, screen, onSelect, onStackSelect,
  loadMarker = () => import('../assets/vendor/maplibre-gl.mjs') }) {
  const records = [];
  const recordIds = new Set();
  const ownedBlobURLs = new Set();
  const activeFlights = new Set();
  let draft = null;
  let draftLabel = null;
  let destroyed = false;
  const playbackFilter = createMemoryPlaybackFilter();
  const ownerPlayback = new Map();
  let selectedDate = null;
  let interactive = true;
  let mapContext = null;
  let clusterFrame = 0;
  let clusterDirty = true;
  let clusterView = '';
  let expandedIds = new Set();
  let expansionZoom = 0;
  const stacks = new Map();
  let resolveDestroyed;
  const destroyedSignal = new Promise(resolve => { resolveDestroyed = resolve; });
  const mapContainer = screen.querySelector('#map');

  function updateEligibility() {
    const scope = screen.dataset.mapScope || 'personal';
    let changed = false;
    for (const record of records) {
      const eligible = record.scope === scope && (ownerPlayback.get(record.memory.ownerId) || playbackFilter).includes(record.memory);
      if (record.eligible !== eligible) { record.eligible = eligible; changed = true; }
    }
    if (changed) clusterDirty = true;
    return changed;
  }
  function syncScope() {
    updateEligibility();
    updateClusters();
  }
  mapContainer?.addEventListener('map-scope-change', syncScope);

  function setDate(date) {
    selectedDate = date;
    for (const filter of ownerPlayback.values()) filter.setDate(date);
    expandedIds.clear();
    clusterDirty = true;
    playbackFilter.setDate(date);
    syncScope();
  }
  function setPlaybackTime(timestamp, options = {}) {
    if (destroyed) return;
    playbackFilter.setPlaybackTime(timestamp, options);
    // The map already schedules position/stack updates while moving. A clock
    // frame only needs extra work when a memory actually becomes eligible.
    if (updateEligibility()) updateClusters();
  }
  function setOwnerPlaybackTime(ownerId, timestamp, options = {}) {
    if (destroyed) return;
    if (!ownerPlayback.has(ownerId)) {
      const filter = createMemoryPlaybackFilter(); filter.setDate(selectedDate); ownerPlayback.set(ownerId, filter);
    }
    ownerPlayback.get(ownerId).setPlaybackTime(timestamp, options);
    if (updateEligibility()) updateClusters();
  }
  function setInteractive(value) {
    if (interactive === Boolean(value)) return;
    interactive = Boolean(value); expandedIds.clear(); clusterDirty = true; syncScope();
  }

  function setRecordVisible(record, visible) {
    const inert = !visible || !interactive;
    if (record.inert !== inert) { record.element.inert = inert; record.inert = inert; }
    if (record.visible === visible) return;
    record.visible = visible;
    record.element.setAttribute('aria-hidden', String(!visible));
    record.element.dataset.visible = String(visible);
  }

  function stackPreview(members) {
    const rank = record => ({ photo: 0, video: 1 }[record.memory.type] ?? 2);
    return [...members].sort((a, b) => rank(a) - rank(b));
  }

  // One tap always separates a stack: zoom straight to the level where it
  // breaks into at least two groups (never a small step that needs a second
  // tap). Memories at the same spot can't be split by zooming, so they fan out.
  function openStack(members) {
    if (!interactive || !mapContext) return;
    const map = mapContext.controller.map;
    const coords = members.map(record => [record.memory.location.longitude, record.memory.location.latitude]);
    const fromZoom = map.getZoom(), bearing = map.getBearing();
    const samePlace = members.every(record => distanceMeters(members[0].memory.location, record.memory.location) < 25);
    // Centre on the middle of the group so every piece lands in view; a
    // same-place stack anchors on a real member rather than a projected average.
    const origin = coords[0][0];
    const lngs = coords.map(coord => origin + ((coord[0] - origin + 540) % 360 - 180)), lats = coords.map(coord => coord[1]);
    const center = samePlace ? coords[0]
      : [(Math.min(...lngs) + Math.max(...lngs)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2];
    let target = Math.min(17.5, fromZoom + 2.8);
    map.stop();
    if (!samePlace) {
      target = splitZoom(coords.map(coord => map.project(coord)), fromZoom);
      // Compensate analytically for the final pitch instead of moving the real
      // camera through up to eight preview positions (which emits tile/events).
      const fromPitch = map.getPitch() * Math.PI / 180;
      const toPitch = viewForZoom({ zoom: target, fromZoom, bearing }).pitch * Math.PI / 180;
      target += Math.max(0, Math.log2(Math.max(.25, Math.cos(fromPitch)) / Math.max(.25, Math.cos(toPitch))));
    }
    expandedIds = new Set(members.map(record => record.key));
    clusterDirty = true;
    expansionZoom = Math.min(map.getMaxZoom(), Math.max(fromZoom, target));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.easeTo({ center, zoom: expansionZoom,
      ...viewForZoom({ zoom: expansionZoom, fromZoom, bearing }),
      duration: reduced ? 0 : 680, essential: false }, { memoryStack: true, autoTilt: true });
    updateClusters();
  }

  function updateClusters() {
    if (clusterFrame) cancelAnimationFrame(clusterFrame);
    clusterFrame = 0;
    if (destroyed || !mapContext) return;
    const { controller: { map }, Marker } = mapContext;
    const zoom = map.getZoom(), center = map.getCenter();
    const padding = map.getPadding?.();
    const view = [zoom, center.lng, center.lat, map.getPitch?.(), map.getBearing?.(),
      padding?.top, padding?.right, padding?.bottom, padding?.left].join('|');
    if (!clusterDirty && clusterView === view) return;
    clusterDirty = false; clusterView = view;
    const projections = new Map();
    const project = location => {
      const key = `${location.longitude},${location.latitude}`;
      if (!projections.has(key)) projections.set(key, map.project([location.longitude, location.latitude]));
      return projections.get(key);
    };
    const points = interactive ? records.filter(record => record.eligible)
      .filter(record => zoom >= 6 || facesCamera(record.memory.location, center))
      .map(record => ({ record, ...project(record.memory.location) }))
      .filter(point => Number.isFinite(point.x) && Number.isFinite(point.y)) : [];
    const groups = groupMemoryPoints(points);
    const clustered = new Set(), offsets = new Map(), live = new Set();
    for (const group of groups) {
      if (group.length < 2) continue;
      const members = group.map(point => point.record);
      const samePlace = members.every(record => distanceMeters(members[0].memory.location, record.memory.location) < 25);
      const expanded = members.every(record => expandedIds.has(record.key)) && zoom >= expansionZoom - .05
        && (samePlace || zoom >= 17.4);
      if (expanded) {
        memoryFanOffsets(members.length).forEach((offset, index) => offsets.set(members[index],
          [offset[0] + group[0].x - group[index].x, offset[1] + group[0].y - group[index].y]));
        continue;
      }
      const key = members.map(record => record.key).sort().join('|');
      live.add(key);
      members.forEach(record => clustered.add(record));
      let stack = stacks.get(key);
      if (!stack) {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'memory-stack';
        element.dataset.memoryCount = String(members.length);
        element.dataset.memoryIds = members.map(record => record.memory.id).join(' ');
        element.setAttribute('aria-label', `${members.length} memories. Zoom in to explore`);
        const fan = document.createElement('span');
        fan.className = 'memory-stack__frames';
        // A photo makes the best preview: put photos on top, then video
        // posters, then notes and voice memos (stable within each kind).
        stackPreview(members).slice(0, 3).reverse().forEach((record, index) => {
          const tile = createMediaTile(record.memory);
          tile.dataset.memoryId = record.memory.id;
          tile.style.setProperty('--stack-layer', String(index));
          fan.append(tile);
        });
        const count = document.createElement('span');
        count.className = 'memory-stack__count';
        count.textContent = String(members.length);
        count.setAttribute('aria-hidden', 'true');
        element.append(fan, count);
        element.addEventListener('click', event => {
          event.stopPropagation();
          // An app hook may take the tap instead (the place view opens a
          // same-place stack directly); otherwise fan the stack out.
          if (onStackSelect?.(members.map(record => record.memory), element)) return;
          openStack(members);
        });
        const marker = new Marker({ element, anchor: 'bottom', offset: [0, -14],
          pitchAlignment: 'viewport', rotationAlignment: 'viewport', opacityWhenCovered: 0 })
          .setLngLat([members[0].memory.location.longitude, members[0].memory.location.latitude]).addTo(map);
        stack = { marker, element };
        stacks.set(key, stack);
      }
    }
    for (const [key, stack] of stacks) {
      if (!live.has(key)) { stack.marker.remove(); stacks.delete(key); }
    }
    for (const record of records) {
      const offset = offsets.get(record) || [0, -14];
      const offsetKey = offset.join(',');
      if (record.offsetKey !== offsetKey) {
        record.marker.setOffset(offset);
        record.offsetKey = offsetKey;
      }
      const fanned = offsets.has(record), inStack = clustered.has(record);
      if (record.fanned !== fanned) { record.element.classList.toggle('is-fanned', fanned); record.fanned = fanned; }
      if (record.clustered !== inStack) { record.element.dataset.clustered = String(inStack); record.clustered = inStack; }
      setRecordVisible(record, record.eligible && !inStack);
    }
    if (mapContainer) {
      if (mapContainer.dataset.memoryStacks !== String(stacks.size)) mapContainer.dataset.memoryStacks = String(stacks.size);
      if (mapContainer.dataset.expandedMemories !== String(offsets.size)) mapContainer.dataset.expandedMemories = String(offsets.size);
    }
  }

  function scheduleClusters() {
    if (!destroyed && !clusterFrame) clusterFrame = requestAnimationFrame(updateClusters);
  }
  function onMapStart(event) {
    if (event.memoryStack) return;
    if (expandedIds.size) clusterDirty = true;
    expandedIds.clear();
  }
  function onMapResize() { clusterDirty = true; scheduleClusters(); }
  function attachMap(context) {
    if (mapContext) return;
    mapContext = context;
    context.controller.map.on('move', scheduleClusters);
    context.controller.map.on('moveend', scheduleClusters);
    context.controller.map.on('movestart', onMapStart);
    context.controller.map.on('resize', onMapResize);
  }

  const getMemories = () => records.map(record => record.memory);

  function clearDraft() {
    draft?.remove();
    draft = null;
    draftLabel = null;
  }

  function updateDraftLocation(location) {
    if (!draft || !draftLabel) return;
    const place = location?.placeName || 'Selected location';
    draftLabel.textContent = place;
    draft.setAttribute('aria-label', `Memory location: ${place}`);
  }

  function showDraft(memory) {
    if (destroyed) return;
    clearDraft();
    draft = document.createElement('div');
    draft.className = 'draft-memory-pin';
    draft.setAttribute('role', 'img');
    draftLabel = document.createElement('span');
    draftLabel.className = 'draft-memory-label';
    draftLabel.setAttribute('aria-hidden', 'true');
    const dot = document.createElement('span');
    dot.className = 'draft-memory-dot';
    dot.setAttribute('aria-hidden', 'true');
    draft.append(draftLabel, dot);
    updateDraftLocation(memory.location);
    screen.append(draft);
  }

  function localCenter(element, screenRect, scale) {
    const rect = element.getBoundingClientRect();
    return { x: (rect.left + rect.width / 2 - screenRect.left) / scale,
      y: (rect.top + rect.height / 2 - screenRect.top) / scale,
      width: rect.width / scale, height: rect.height / scale };
  }

  async function readyMap() {
    if (destroyed) return null;
    const controller = getMapController();
    if (!controller) throw new Error('The map is not ready yet.');
    try { await Promise.race([controller.ready, destroyedSignal]); }
    catch (error) { if (destroyed) return null; throw error; }
    if (destroyed) return null;
    // Keep map bootstrapping behind app.js's existing loading/error boundary.
    const module = await Promise.race([loadMarker(), destroyedSignal]);
    return destroyed || !module ? null : { controller, Marker: module.Marker };
  }

  function addMarker(memory, { controller, Marker }, { hidden = false } = {}) {
    attachMap({ controller, Marker });
    const { longitude, latitude } = memory.location || {};
    if (![longitude, latitude].every(Number.isFinite) || Math.abs(latitude) > 90) {
      throw new TypeError('A memory needs a valid geographic location.');
    }
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'placed-memory-pin';
    element.dataset.memoryType = memory.type;
    element.dataset.experienceDate = memory.experienceDate || '';
    if (memory.id) element.dataset.memoryId = memory.id;
    const label = `${memory.type === 'photo' ? 'Photo' : memory.type[0].toUpperCase() + memory.type.slice(1)} memory`;
    element.setAttribute('aria-label', `${memory.ownerName ? `${memory.ownerName}’s ` : ''}${label}${memory.location.placeName ? ` at ${memory.location.placeName}` : ''}`);
    element.addEventListener('click', event => {
      event.stopPropagation();
      if (interactive && element.dataset.visible === 'true' && element.dataset.clustered !== 'true') onSelect?.(memory, element);
    });
    if (hidden) element.style.visibility = 'hidden';
    const motion = document.createElement('span');
    motion.className = 'memory-pin-motion';
    motion.append(createMediaTile(memory));
    element.append(motion);
    // Keep the geographic point visible beneath the floating memory frame,
    // particularly when the user's history dot is at that same place.
    const marker = new Marker({ element, anchor: 'bottom', offset: [0, -14], pitchAlignment: 'viewport', rotationAlignment: 'viewport', opacityWhenCovered: 0 })
      .setLngLat([longitude, latitude]).addTo(controller.map);
    const record = { memory, element, marker, key: memory.id || `session-${records.length}`, scope: memory.scope || 'personal' };
    records.push(record);
    if (memory.id) recordIds.add(memory.id);
    for (const value of [memory.src, memory.thumbnail]) {
      if (typeof value === 'string' && value.startsWith('blob:')) ownedBlobURLs.add(value);
    }
    return record;
  }

  /** Mount supplied memories once, without performing a creation animation. */
  async function seed(memories) {
    const ready = await readyMap();
    if (!ready) return 0;
    let added = 0;
    for (const memory of memories) {
      if (typeof memory.id !== 'string' || !memory.id) throw new TypeError('Seeded memories need stable IDs.');
      if (recordIds.has(memory.id)) continue;
      const { element } = addMarker(memory, ready);
      element.classList.add('seeded-memory-pin');
      added++;
    }
    syncScope();
    return added;
  }

  async function place(memory, originElement) {
    const ready = await readyMap();
    if (!ready) return;
    const { controller } = ready;
    const { element } = addMarker(memory, ready, { hidden: true });
    syncScope();

    const rect = screen.getBoundingClientRect();
    const scale = rect.width / screen.clientWidth || 1;
    const target = localCenter(element, rect, scale);
    const start = originElement?.isConnected ? localCenter(originElement, rect, scale)
      : draft ? localCenter(draft, rect, scale) : target;
    const flight = document.createElement('div');
    flight.className = 'memory-placement-flight';
    flight.setAttribute('aria-hidden', 'true');
    flight.style.left = `${start.x - 28}px`;
    flight.style.top = `${start.y - 28}px`;
    flight.append(createMediaTile(memory));
    screen.append(flight);
    const currentDraft = draft;
    if (currentDraft) currentDraft.style.visibility = 'hidden';
    const originalVisibility = originElement?.style.visibility;
    if (originElement) originElement.style.visibility = 'hidden';

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? 160 : 1380;
    const deltaX = target.x - start.x;
    const deltaY = target.y - start.y;
    const finalScale = target.width / 56 || 1;
    const startScale = Math.max(1, Math.min(2.1, Math.min(start.width, start.height) / 56));
    const flightTransform = (x, y, size, tilt = 0) =>
      `translate3d(${x}px,${y}px,0) rotateZ(${tilt}deg) scale(${size})`;
    const softEase = 'cubic-bezier(.22,.7,.24,1)';
    // Sample one cubic path, always advancing toward its geographic endpoint.
    // Bending perpendicular to the path gives even a straight-up throw an arc.
    const distance = Math.hypot(deltaX, deltaY) || 1;
    const bend = Math.min(54, distance * .18);
    const sideX = -deltaY / distance * bend;
    const sideY = deltaX / distance * bend;
    const control1 = { x: deltaX * .24 + sideX, y: deltaY * .24 + sideY };
    const control2 = { x: deltaX * .72 + sideX, y: deltaY * .72 + sideY };
    const arcFrames = Array.from({ length: 25 }, (_, index) => {
      const progress = index / 24;
      const t = 1 - (1 - progress) ** 1.3;
      const inverse = 1 - t;
      const x = 3 * inverse ** 2 * t * control1.x + 3 * inverse * t ** 2 * control2.x + t ** 3 * deltaX;
      const y = 3 * inverse ** 2 * t * control1.y + 3 * inverse * t ** 2 * control2.y + t ** 3 * deltaY;
      const lift = Math.sin(Math.PI * t);
      const size = startScale + (finalScale - startScale) * t + .36 * lift;
      return { offset: progress * .84, transform: flightTransform(x, y, size, -3 * lift), opacity: 1,
        filter: `drop-shadow(0 ${2 + 12 * lift}px ${2 + 8 * lift}px #0004)` };
    });
    const frames = reducedMotion ? [
      { transform: flightTransform(deltaX, deltaY, finalScale), opacity: 0 },
      { transform: flightTransform(deltaX, deltaY, finalScale), opacity: 1 },
    ] : [
      ...arcFrames,
      { offset: .9, transform: flightTransform(deltaX, deltaY + 2, finalScale * .965, -1), filter: 'drop-shadow(0 2px 2px #0003)', easing: softEase },
      { offset: .955, transform: flightTransform(deltaX, deltaY - 2, finalScale * 1.018, .4), filter: 'drop-shadow(0 3px 2px #0002)', easing: softEase },
      { offset: 1, transform: flightTransform(deltaX, deltaY, finalScale), opacity: 1, filter: 'drop-shadow(0 0 0 transparent)' },
    ];
    const animations = [];
    const overlays = [flight];
    const operation = {
      cancel() {
        for (const animation of animations) animation.cancel();
        for (const overlay of overlays) overlay.remove();
      },
    };
    activeFlights.add(operation);
    // A camera gesture can interrupt the celebration. Finish immediately on the
    // correct geographic marker instead of sending a clone toward a stale point.
    const interrupt = () => operation.cancel();
    controller.map.on('movestart', interrupt);
    window.addEventListener('resize', interrupt);
    try {
      animations.push(flight.animate(frames, { duration, easing: 'linear', fill: 'both' }));
      if (!reducedMotion) {
        const scrim = document.createElement('div');
        scrim.className = 'memory-placement-scrim';
        scrim.setAttribute('aria-hidden', 'true');
        screen.append(scrim);
        overlays.push(scrim);
        animations.push(scrim.animate([
          { offset: 0, opacity: 0, easing: softEase },
          { offset: .24, opacity: .18, easing: softEase },
          { offset: .76, opacity: 0 },
          { offset: 1, opacity: 0 },
        ], { duration, fill: 'both' }));

        const landing = document.createElement('div');
        landing.className = 'memory-landing-particles';
        landing.setAttribute('aria-hidden', 'true');
        landing.style.left = `${target.x}px`;
        landing.style.top = `${target.y}px`;
        screen.append(landing);
        overlays.push(landing);
        for (let index = 0; index < 8; index++) {
          const speck = document.createElement('span');
          speck.className = 'memory-landing-speck';
          landing.append(speck);
          const angle = index * Math.PI * 2 / 8 + .18;
          const reach = 36 + (index % 3) * 5;
          const startX = Math.cos(angle) * 24 * finalScale;
          const startY = Math.sin(angle) * 20 * finalScale;
          const endX = Math.cos(angle) * reach;
          const endY = Math.sin(angle) * reach * .75 + 8;
          animations.push(speck.animate([
            { offset: 0, transform: `translate(${startX}px,${startY}px) scale(.4)`, opacity: 0 },
            { offset: .16, opacity: .52 },
            { offset: 1, transform: `translate(${endX}px,${endY}px) scale(.1)`, opacity: 0 },
          ], { duration: 250 + (index % 3) * 30, delay: duration * .84, easing: 'cubic-bezier(.16,.6,.3,1)', fill: 'both' }));
        }
      }
      await Promise.all(animations.map(animation => animation.finished));
    } catch {
      // The geographic memory already exists. A cancelled or unavailable visual
      // flourish must not report a failed save and encourage duplicate retries.
    } finally {
      controller.map.off('movestart', interrupt);
      window.removeEventListener('resize', interrupt);
      operation.cancel();
      activeFlights.delete(operation);
      if (!destroyed) element.style.visibility = '';
      if (originElement) originElement.style.visibility = originalVisibility;
      if (draft === currentDraft) clearDraft();
    }
    return memory;
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(clusterFrame);
    if (mapContext) {
      mapContext.controller.map.off('move', scheduleClusters);
      mapContext.controller.map.off('moveend', scheduleClusters);
      mapContext.controller.map.off('movestart', onMapStart);
      mapContext.controller.map.off('resize', onMapResize);
    }
    for (const stack of stacks.values()) stack.marker.remove();
    stacks.clear();
    resolveDestroyed();
    clearDraft();
    for (const operation of activeFlights) operation.cancel();
    activeFlights.clear();
    for (const { marker } of records) marker.remove();
    records.length = 0;
    recordIds.clear();
    mapContainer?.removeEventListener('map-scope-change', syncScope);
    for (const url of ownedBlobURLs) URL.revokeObjectURL(url);
    ownedBlobURLs.clear();
  }

  return { seed, setDate, setPlaybackTime, setOwnerPlaybackTime, setInteractive, getMemories, showDraft, updateDraftLocation, clearDraft, place, destroy };
}
