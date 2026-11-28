const artwork = name => new URL(`../assets/media/${name}.svg`, import.meta.url).href;
const TYPES = new Set(['photo', 'note', 'audio', 'video']);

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
export function createMemoryLayer({ getMapController, screen }) {
  const records = [];
  const ownedBlobURLs = new Set();
  const activeFlights = new Set();
  let draft = null;
  let destroyed = false;
  const mapContainer = screen.querySelector('#map');

  function syncScope() {
    const scope = screen.dataset.mapScope || 'personal';
    for (const record of records) record.element.hidden = record.scope !== scope;
  }
  mapContainer?.addEventListener('map-scope-change', syncScope);

  function clearDraft() {
    draft?.remove();
    draft = null;
  }

  function showDraft(memory) {
    if (destroyed) return;
    clearDraft();
    draft = document.createElement('div');
    draft.className = 'draft-memory-pin';
    draft.setAttribute('aria-hidden', 'true');
    draft.append(createMediaTile(memory));
    screen.append(draft);
  }

  function localCenter(element, screenRect, scale) {
    const rect = element.getBoundingClientRect();
    return { x: (rect.left + rect.width / 2 - screenRect.left) / scale,
      y: (rect.top + rect.height / 2 - screenRect.top) / scale,
      width: rect.width / scale, height: rect.height / scale };
  }

  async function place(memory, originElement) {
    if (destroyed) return;
    const { longitude, latitude } = memory.location || {};
    if (![longitude, latitude].every(Number.isFinite) || Math.abs(latitude) > 90) {
      throw new TypeError('A memory needs a valid geographic location.');
    }
    const controller = getMapController();
    if (!controller) throw new Error('The map is not ready yet.');
    await controller.ready;
    if (destroyed) return;
    // Keep map bootstrapping behind app.js's existing loading/error boundary.
    const { Marker } = await import('../assets/vendor/maplibre-gl.mjs');
    if (destroyed) return;

    const element = document.createElement('div');
    element.className = 'placed-memory-pin';
    element.setAttribute('role', 'img');
    const label = `${memory.type === 'photo' ? 'Photo' : memory.type[0].toUpperCase() + memory.type.slice(1)} memory`;
    element.setAttribute('aria-label', `${label}${memory.location.placeName ? ` at ${memory.location.placeName}` : ''}`);
    element.style.visibility = 'hidden';
    element.append(createMediaTile(memory));
    const marker = new Marker({ element, anchor: 'center', pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
      .setLngLat([longitude, latitude]).addTo(controller.map);
    const record = { memory, element, marker, scope: memory.scope || 'personal' };
    records.push(record);
    for (const value of [memory.src, memory.thumbnail]) {
      if (typeof value === 'string' && value.startsWith('blob:')) ownedBlobURLs.add(value);
    }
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

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const deltaX = target.x - start.x;
    const deltaY = target.y - start.y;
    const finalScale = target.width / 56 || 1;
    const startScale = Math.max(1, Math.min(2.1, Math.min(start.width, start.height) / 56));
    const flightTransform = (x, y, size, turn = 0, tilt = 0) =>
      `perspective(650px) translate3d(${x}px,${y}px,0) rotateY(${turn}deg) rotateZ(${tilt}deg) scale(${size})`;
    const frames = reducedMotion ? [
      { transform: flightTransform(deltaX, deltaY, finalScale), opacity: 0 },
      { transform: flightTransform(deltaX, deltaY, finalScale), opacity: 1 },
    ] : [
      { offset: 0, transform: flightTransform(0, 0, startScale), opacity: 1, filter: 'drop-shadow(0 12px 12px #0005)' },
      { offset: .38, transform: flightTransform(deltaX * .35, deltaY * .38 - 58, Math.max(1.4, startScale), 155, -13), filter: 'drop-shadow(0 24px 18px #0003)' },
      { offset: .78, transform: flightTransform(deltaX, deltaY - 16, finalScale * 1.12, 355, 5), filter: 'drop-shadow(0 13px 8px #0004)' },
      { offset: .92, transform: flightTransform(deltaX, deltaY + 2, finalScale * .97, 360, -2), filter: 'drop-shadow(0 3px 3px #0002)' },
      { offset: 1, transform: flightTransform(deltaX, deltaY, finalScale, 360), opacity: 1, filter: 'drop-shadow(0 0 0 transparent)' },
    ];
    let animation;
    const operation = { cancel: () => animation?.cancel(), flight };
    activeFlights.add(operation);
    // A camera gesture can interrupt the celebration. Finish immediately on the
    // correct geographic marker instead of sending a clone toward a stale point.
    const interrupt = () => operation.cancel();
    controller.map.on('movestart', interrupt);
    try {
      animation = flight.animate(frames, { duration: reducedMotion ? 140 : 900, easing: 'cubic-bezier(.2,.65,.2,1)', fill: 'both' });
      await animation.finished;
    } catch {
      // The geographic memory already exists. A cancelled or unavailable visual
      // flourish must not report a failed save and encourage duplicate retries.
    } finally {
      controller.map.off('movestart', interrupt);
      animation?.cancel();
      flight.remove();
      activeFlights.delete(operation);
      if (!destroyed) element.style.visibility = '';
      if (draft === currentDraft) clearDraft();
    }
    return memory;
  }

  function destroy() {
    destroyed = true;
    clearDraft();
    for (const operation of activeFlights) { operation.cancel(); operation.flight.remove(); }
    activeFlights.clear();
    for (const { marker } of records) marker.remove();
    records.length = 0;
    mapContainer?.removeEventListener('map-scope-change', syncScope);
    for (const url of ownedBlobURLs) URL.revokeObjectURL(url);
    ownedBlobURLs.clear();
  }

  return { showDraft, clearDraft, place, destroy };
}
