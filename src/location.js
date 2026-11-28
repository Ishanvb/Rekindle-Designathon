import { Marker } from '../assets/vendor/maplibre-gl.mjs';
import { clusterLabel, clusterFace } from './cluster-label.js';
import { DEMO_FRIENDS, SIMULATED_SELF } from './demo-friends.js';
import { locationStatus, statusLabel, formatUpdated, distanceMeters, formatDistance, directionsUrl, prefersAppleMaps, clusterPoints, clusterPreview, locationClusterBounds, locationFanOffsets } from './location-model.js';
import { viewForZoom } from './tilt.js';

// Live location sharing in the style of Find My / Life360: avatar markers on the
// map (yours and friends'), a callout on tap with freshness, and a bottom sheet
// with location, last update and sharing controls. Friends come from the labelled
// demo fixture and your position is simulated; nothing reads device location.

const TICK_MS = 3000;
const DRIFT_DEGREES = .00008; // ~8 m per tick for live demo friends.
const FOCUS_ZOOM = 15; // Street level: nearby buildings and streets stay visible around the person.
const TOP_CLEARANCE = 150; // Status bar, switcher and profile button.
const CLUSTER_RADIUS = 46; // px: nearby icons gather into one circle of small avatars.
const APPLE_MAPS = prefersAppleMaps(navigator.userAgent, navigator.platform);

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

export function initLocationSharing({ controller, onOpen } = {}) {
  const map = controller.map;
  const container = map.getContainer();
  const inFriendsScope = () => container.dataset.mapScope === 'friends';
  const sheet = document.querySelector('#location-sheet');
  const body = sheet.querySelector('.location-body');
  const loaded = Date.now();

  const self = { id: 'self', name: 'You', self: true, demo: true, color: '#5aa2ff', ...SIMULATED_SELF, sharing: true, updatedAt: loaded, photo: null };
  const friends = DEMO_FRIENDS.map(friend => ({ ...friend, updatedAt: loaded - friend.minutesAgo * 60_000 }));
  const people = [self, ...friends];
  const markers = new Map();
  let selected = null;
  let sheetOpener = null;
  let destroyed = false;
  const events = new AbortController();
  const listen = (target, type, handler) => target.addEventListener(type, handler, { signal: events.signal });

  // This is the same explicit demo coordinate as the Friends self marker. A
  // personal blue dot is not permission to start device or background tracking.
  const selfDot = document.createElement('div');
  selfDot.className = 'loc-self-dot';
  selfDot.setAttribute('role', 'img');
  selfDot.setAttribute('aria-label', 'Your location (demo)');
  selfDot.innerHTML = '<span class="loc-self-ripple" aria-hidden="true"></span><span class="loc-self-core" aria-hidden="true"></span>';
  const selfDotMarker = new Marker({ element: selfDot, anchor: 'center', opacityWhenCovered: 0 })
    .setLngLat([self.longitude, self.latitude]).addTo(map);

  // ----- Markers -----
  // Profile pictures: the uploaded photo, or a person icon until one exists.
  function avatarHtml(person) {
    if (person.photo) return `<img src="${escapeHtml(person.photo)}" alt="" />`;
    return '<span class="icon icon-user" aria-hidden="true"></span>';
  }

  function renderMarker(person) {
    const now = Date.now();
    const element = markers.get(person.id).getElement();
    const status = person.self && !person.sharing ? 'paused' : locationStatus(person, now);
    element.dataset.status = status;
    element.classList.toggle('selected', selected === person);
    const avatar = element.querySelector('.loc-avatar');
    const html = avatarHtml(person);
    if (avatar.innerHTML !== html) avatar.innerHTML = html;
    const label = person.self ? (person.sharing ? 'Sharing live' : 'Not sharing') : statusLabel(person, now);
    element.querySelector('.loc-callout-name').textContent = person.self ? 'You' : person.name;
    element.querySelector('.loc-callout-status').textContent = label;
    element.setAttribute('aria-label', `${person.self ? 'Your location' : person.name}${person.demo ? ' (demo)' : ''}. ${label}.`);
  }

  for (const person of people) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = `loc-marker${person.self ? ' is-self' : ''}`;
    element.style.setProperty('--tint', person.color);
    element.innerHTML = '<span class="loc-callout" aria-hidden="true"><span class="loc-callout-dot"></span><span><span class="loc-callout-name"></span><span class="loc-callout-status"></span></span></span>'
      + '<span class="loc-pin"><span class="loc-avatar"></span></span>';
    element.addEventListener('click', event => { event.stopPropagation(); select(person); });
    element.inert = !inFriendsScope();
    element.classList.toggle('scope-visible', inFriendsScope());
    const marker = new Marker({ element, anchor: 'center', opacityWhenCovered: 0 }).setLngLat([person.longitude, person.latitude]).addTo(map);
    markers.set(person.id, marker);
    renderMarker(person);
  }

  // ----- Sheet: compact, Find My-style -----
  function batteryHtml(level) {
    if (level == null) return '';
    const low = level <= 20;
    const width = Math.max(1.5, 13 * level / 100).toFixed(1);
    return `<span class="loc-battery${low ? ' low' : ''}" aria-label="Battery ${level}%"><svg viewBox="0 0 22 12" aria-hidden="true"><rect x=".75" y=".75" width="17.5" height="10.5" rx="3" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.2"/><rect x="2.75" y="2.75" width="${width}" height="6.5" rx="1.4" fill="currentColor"/><path d="M20 4.3v3.4c.9-.3 1.4-1 1.4-1.7s-.5-1.4-1.4-1.7z" fill="currentColor" fill-opacity=".55"/></svg>${level}%</span>`;
  }

  function renderSheet() {
    if (!selected) return;
    const person = selected;
    const now = Date.now();
    const status = person.self && !person.sharing ? 'paused' : locationStatus(person, now);
    const statusText = person.self
      ? (person.sharing ? 'Sharing live' : 'Sharing off')
      : status === 'live' ? 'Live' : status === 'paused' ? `Not sharing · seen ${formatUpdated(person.updatedAt, now).toLowerCase()}` : formatUpdated(person.updatedAt, now);
    const meta = [`<span class="loc-live" data-status="${status}"><span class="loc-status-dot" aria-hidden="true"></span>${escapeHtml(statusText)}</span>`];
    if (!person.self) meta.push(`<span>${escapeHtml(formatDistance(distanceMeters(self, person)))}</span>`);
    if (!person.self && person.battery != null) meta.push(batteryHtml(person.battery));
    const action = person.self
      ? `<div class="loc-share"><span id="loc-share-self-label">Share My Location</span><button class="loc-switch" id="loc-share-self" type="button" role="switch" aria-checked="${person.sharing}" aria-labelledby="loc-share-self-label"><span></span></button></div>`
      : `<a class="loc-map-to" href="${escapeHtml(directionsUrl(person, APPLE_MAPS))}" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M17.3 2.2a.6.6 0 0 1 .5.8l-5.2 13.6a.6.6 0 0 1-1.1 0L9.3 10.7 3.4 8.5a.6.6 0 0 1 0-1.1z"/></svg>Map to ${escapeHtml(person.self ? 'here' : person.name)}<span class="sr-only"> in ${APPLE_MAPS ? 'Apple' : 'Google'} Maps (opens in a new tab)</span></a>`;
    body.innerHTML = `
      <div class="loc-head">
        <span class="loc-head-avatar" style="--tint:${escapeHtml(person.color)}" data-status="${status}">${avatarHtml(person)}</span>
        <div class="loc-head-text">
          <h2 id="location-sheet-title">${escapeHtml(person.self ? 'You' : person.name)}${person.demo ? '<span class="loc-demo-tag">Demo</span>' : ''}</h2>
          <p class="loc-meta">${meta.join('<span class="loc-sep" aria-hidden="true">·</span>')}</p>
        </div>
        <button class="loc-close" type="button" aria-label="Close"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 8 8M14 6l-8 8"/></svg></button>
      </div>
      <p class="loc-address">${escapeHtml(person.address)}</p>
      ${action}`;
    body.querySelector('.loc-close').addEventListener('click', () => close());
    body.querySelector('#loc-share-self')?.addEventListener('click', () => setSelfSharing(!self.sharing));
  }

  function setSelfSharing(on) {
    self.sharing = on;
    if (on) self.updatedAt = Date.now();
    renderMarker(self);
    renderSheet();
    body.querySelector('#loc-share-self')?.focus();
  }

  // Bring the person to street level with their avatar and callout in the clear
  // band between the top controls and the sheet. MapLibre's easeTo offset is
  // measured before the camera tilts, so instead we preview the final camera
  // (zoom, tilt curve from tilt.js), find the centre that puts the person at the
  // target spot, restore the camera, and ease there in one move (autoTilt, so
  // tilt.js doesn't re-tilt afterwards).
  function centerOn(person) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const view = viewForZoom({ zoom: FOCUS_ZOOM, fromZoom: map.getZoom(), bearing: map.getBearing() });
    const height = map.getContainer().clientHeight;
    const sheetTop = height - 8 - sheet.offsetHeight;
    // The coordinate is the circle's centre; the callout sits ~60px above it.
    const targetY = TOP_CLEARANCE + (sheetTop - TOP_CLEARANCE) * .5 + 30;
    const spot = [person.longitude, person.latitude];
    const before = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
    const tag = { autoTilt: true, locationPreview: true };
    map.stop();
    // Measure rather than assume where the centre draws (other modules may set map padding);
    // two refinements absorb the perspective of the tilted view.
    let center = spot;
    for (let pass = 0; pass < 3; pass++) {
      map.jumpTo({ center, zoom: FOCUS_ZOOM, ...view }, tag);
      const error = map.project(spot).y - targetY;
      if (Math.abs(error) < 1) break;
      const middle = map.project(map.getCenter());
      center = map.unproject([middle.x, middle.y + error]);
    }
    map.jumpTo(before, tag);
    map.easeTo({ center, zoom: FOCUS_ZOOM, ...view, duration: reduced ? 0 : 900, essential: false }, { autoTilt: true });
  }

  // ----- Clusters: small avatars inside one circle, with bounded overflow -----
  const clusterMarkers = new Map();
  let clusterFrame = 0;
  let expandedGroup = null;

  function clearExpansion() {
    expandedGroup = null;
    for (const marker of markers.values()) marker.setOffset([0, 0]);
    container.dataset.expandedFriends = '0';
  }

  function openCluster(members, keyboard = false) {
    if (!inFriendsScope() || members.length < 2) return;
    const bounds = locationClusterBounds(members);
    if (!bounds) return;
    close({ restoreFocus: false });
    onOpen?.();
    map.stop();
    clearExpansion();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    expandedGroup = { ids: new Set(members.map(person => person.id)), settled: false, keyboard };
    // Fit the complete group, not the face under the pointer. Top-down framing
    // guarantees that everyone clears the status bar and bottom control row.
    map.fitBounds(bounds, { padding: { top: 140, right: 88, bottom: 186, left: 88 },
      maxZoom: 18, pitch: 0, bearing: 0, linear: true,
      duration: reduced ? 0 : 850, easing: t => 1 - (1 - t) ** 3, essential: false },
    { autoTilt: true, friendCluster: true });
  }

  // Zoomed out, a group is one friend's photo in a thin coloured ring, with
  // "4+ friends · 1.2 miles away" (or "· with you") curved around the top. The arc
  // starts at the bottom, so even a long label centred on the top never clips.
  let clusterLabelId = 0;
  function renderCluster(element, members) {
    const face = clusterFace(members);
    const { count, distance } = clusterLabel(members, self);
    const text = `${count} · ${distance}`;
    const signature = `${face.id}:${face.photo || ''}|${text}`;
    // The whole circle is a single button; the label is decoration (aria-label says it).
    if (element.dataset.members === signature) return;
    element.dataset.members = signature;
    const pathId = element.dataset.pathId || (element.dataset.pathId = `loc-cluster-arc-${++clusterLabelId}`);
    element.innerHTML = `<span class="loc-cluster-pin loc-cluster-pin--ring" aria-hidden="true">`
      + `<span class="loc-cluster-face" style="--tint:${escapeHtml(face.color)}">${avatarHtml(face)}</span>`
      + `<svg class="loc-cluster-label" viewBox="0 0 100 100"><defs><path id="${pathId}" d="M 50,83 a 33,33 0 1,1 0,-66 a 33,33 0 1,1 0,66"/></defs>`
      + `<text><textPath href="#${pathId}" startOffset="50%" text-anchor="middle">${escapeHtml(text)}</textPath></text></svg></span>`;
  }

  function updateClusters() {
    clusterFrame = 0;
    if (!inFriendsScope()) return;
    const allPoints = people.map(person => ({ id: person.id, ...map.project([person.longitude, person.latitude]) }));
    const expanded = expandedGroup?.settled ? expandedGroup.ids : new Set();
    const points = allPoints.filter(person => person.id !== selected?.id && !expanded.has(person.id));
    // Only overlap groups need offsets. Their true map coordinates remain intact.
    const fannedPoints = allPoints.filter(person => expanded.has(person.id));
    for (const marker of markers.values()) marker.setOffset([0, 0]);
    const fannedById = new Map(fannedPoints.map(point => [point.id, point]));
    for (const ids of clusterPoints(fannedPoints, 60)) {
      if (ids.length < 2) continue;
      const cx = ids.reduce((sum, id) => sum + fannedById.get(id).x, 0) / ids.length;
      const cy = ids.reduce((sum, id) => sum + fannedById.get(id).y, 0) / ids.length;
      locationFanOffsets(ids.length).forEach((offset, index) => {
        const point = fannedById.get(ids[index]);
        markers.get(point.id).setOffset([cx - point.x + offset[0], cy - point.y + offset[1]]);
      });
    }
    container.dataset.expandedFriends = String(expanded.size);
    const byId = new Map(points.map(point => [point.id, point]));
    const groups = clusterPoints(points, CLUSTER_RADIUS);
    const live = new Set();
    for (const person of people) markers.get(person.id).getElement().classList.remove('clustered');
    for (const ids of groups) {
      if (ids.length < 2) continue;
      const key = ids.join('|');
      live.add(key);
      const members = ids.map(id => people.find(person => person.id === id));
      const cx = ids.reduce((sum, id) => sum + byId.get(id).x, 0) / ids.length;
      const cy = ids.reduce((sum, id) => sum + byId.get(id).y, 0) / ids.length;
      // Members shrink into the cluster point; removing the class flies them back out.
      for (const id of ids) {
        const element = markers.get(id).getElement();
        element.classList.add('clustered');
        element.style.setProperty('--cx', `${cx - byId.get(id).x}px`);
        element.style.setProperty('--cy', `${cy - byId.get(id).y}px`);
      }
      let marker = clusterMarkers.get(key);
      if (!marker) {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'loc-cluster';
        element.addEventListener('click', event => { event.stopPropagation(); openCluster(members, event.detail === 0); });
        renderCluster(element, members);
        marker = new Marker({ element, anchor: 'center', opacityWhenCovered: 0 }).setLngLat(map.unproject([cx, cy])).addTo(map);
        clusterMarkers.set(key, marker);
        // A new circle starts at its collapsed pose before entering.
        requestAnimationFrame(() => {
          if (element.isConnected && !destroyed) element.classList.toggle('scope-visible', inFriendsScope());
        });
      }
      const element = marker.getElement();
      renderCluster(element, members);
      element.inert = false;
      const label = clusterLabel(members, self);
      element.setAttribute('aria-label', `${label.count}, ${label.distance}: ${members.map(person => person.self ? 'you' : person.name).join(', ')}. Zoom in to see everyone.`);
      marker.setLngLat(map.unproject([cx, cy]));
    }
    for (const [key, marker] of clusterMarkers) {
      if (!live.has(key)) { marker.remove(); clusterMarkers.delete(key); }
    }
    container.dataset.friendClusters = String(clusterMarkers.size);
    for (const person of people) {
      const element = markers.get(person.id).getElement();
      const hidden = element.classList.contains('clustered');
      element.tabIndex = hidden ? -1 : 0;
      element.setAttribute('aria-hidden', String(hidden));
      element.inert = hidden;
    }
  }
  const scheduleClusters = () => { if (!destroyed && inFriendsScope() && !clusterFrame) clusterFrame = requestAnimationFrame(updateClusters); };
  map.on('move', scheduleClusters);
  map.on('resize', scheduleClusters);
  const finishExpansion = event => {
    if (!expandedGroup || !event.friendCluster || !inFriendsScope()) return;
    expandedGroup.settled = true;
    updateClusters();
    if (expandedGroup.keyboard) {
      markers.get([...expandedGroup.ids][0])?.getElement().focus({ preventScroll: true });
      expandedGroup.keyboard = false;
    }
  };
  map.on('moveend', finishExpansion);
  const cancelExpansion = event => {
    if (!expandedGroup || event.target.closest?.('.loc-marker,.loc-cluster')) return;
    clearExpansion();
    scheduleClusters();
  };
  for (const type of ['pointerdown', 'wheel', 'keydown']) listen(map.getCanvasContainer(), type, cancelExpansion);

  function select(person) {
    if (!person || !inFriendsScope()) return;
    if (!sheet.contains(document.activeElement)) sheetOpener = document.activeElement;
    const previous = selected;
    selected = person;
    if (previous) renderMarker(previous);
    renderMarker(person);
    onOpen?.();
    sheet.inert = false;
    sheet.classList.add('open');
    sheet.style.removeProperty('--drag');
    renderSheet();
    centerOn(person);
    scheduleClusters();
    body.querySelector('.loc-close').focus({ preventScroll: true });
  }

  function close({ restoreFocus = true } = {}) {
    if (!selected) return;
    const person = selected;
    selected = null;
    if (person) renderMarker(person);
    sheet.classList.remove('open');
    sheet.inert = true;
    scheduleClusters();
    if (restoreFocus && inFriendsScope()) {
      updateClusters();
      const direct = person && markers.get(person.id).getElement();
      const target = direct && !direct.classList.contains('clustered') ? direct
        : person ? container.querySelector(`.loc-cluster [data-person="${person.id}"]`)?.closest('.loc-cluster') : null;
      (target || (sheetOpener?.isConnected ? sheetOpener : null) || container.querySelector('.loc-cluster'))?.focus({ preventScroll: true });
    }
    sheetOpener = null;
  }

  function syncScope() {
    const friendsVisible = inFriendsScope();
    if (!friendsVisible) { close({ restoreFocus: false }); clearExpansion(); }
    for (const marker of [...markers.values(), ...clusterMarkers.values()]) {
      const element = marker.getElement();
      element.classList.toggle('scope-visible', friendsVisible);
      element.inert = !friendsVisible;
    }
    selfDot.classList.toggle('scope-visible', !friendsVisible);
    selfDot.setAttribute('aria-hidden', String(friendsVisible));
    scheduleClusters();
  }
  listen(container, 'map-scope-change', syncScope);
  syncScope();
  updateClusters();

  // Tapping empty map closes the sheet; markers handle their own taps.
  const onMapClick = event => { if (!event.originalEvent?.target?.closest?.('.loc-marker,.loc-cluster')) close({ restoreFocus: false }); };
  map.on('click', onMapClick);
  listen(document, 'keydown', event => {
    if (event.key === 'Escape' && selected) { event.preventDefault(); close(); }
  });

  // Drag the sheet down to dismiss.
  const grabber = sheet.querySelector('.location-grabber');
  let drag = null;
  listen(grabber, 'pointerdown', event => {
    drag = { id: event.pointerId, y: event.clientY, scale: sheet.getBoundingClientRect().height / sheet.offsetHeight || 1 };
    try { grabber.setPointerCapture(event.pointerId); } catch { /* pointer already released */ }
    sheet.classList.add('dragging');
  });
  listen(grabber, 'pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    sheet.style.setProperty('--drag', `${Math.max(0, (event.clientY - drag.y) / drag.scale)}px`);
  });
  const endDrag = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const moved = (event.clientY - drag.y) / drag.scale;
    drag = null;
    sheet.classList.remove('dragging');
    sheet.style.removeProperty('--drag');
    if (moved > 80) close();
  };
  listen(grabber, 'pointerup', endDrag);
  listen(grabber, 'pointercancel', endDrag);
  listen(grabber, 'click', () => close());

  // Live updates: live demo friends drift a little; your simulated position stays put.
  const liveTimer = setInterval(() => {
    // Hidden friend fixtures do not need map updates or cluster work.
    if (!inFriendsScope() || document.hidden) return;
    const now = Date.now();
    for (const friend of friends) {
      if (!friend.live || !friend.sharing) continue;
      friend.longitude += (Math.random() - .5) * DRIFT_DEGREES;
      friend.latitude += (Math.random() - .5) * DRIFT_DEGREES;
      friend.updatedAt = now;
      markers.get(friend.id).setLngLat([friend.longitude, friend.latitude]);
    }
    if (self.sharing) self.updatedAt = now;
    for (const person of people) renderMarker(person);
    scheduleClusters();
    if (selected) {
      // Re-render for fresh times, then put focus back on the same control.
      const focused = sheet.contains(document.activeElement) ? document.activeElement : null;
      const key = focused?.id ? `#${focused.id}` : focused ? `.${[...focused.classList].join('.')}` : null;
      renderSheet();
      if (key) body.querySelector(key)?.focus({ preventScroll: true });
    }
  }, TICK_MS);

  listen(document, 'profile-photo-change', event => {
    self.photo = event.detail.url;
    renderMarker(self);
    scheduleClusters();
    if (selected === self) renderSheet();
  });

  function setSelfPosition(position) {
    if (destroyed || !position || !Number.isFinite(position.longitude) || Math.abs(position.longitude) > 180
      || !Number.isFinite(position.latitude) || Math.abs(position.latitude) > 90) return;
    selfDotMarker.setLngLat([position.longitude, position.latitude]);
    const historical = position.historical === true;
    selfDot.setAttribute('aria-label', `${historical ? 'Your past location' : 'Your location'} (demo)${position.placeName ? ` at ${position.placeName}` : ''}`);
    selfDot.dataset.historical = String(historical);
    selfDot.dataset.longitude = position.longitude.toFixed(6);
    selfDot.dataset.latitude = position.latitude.toFixed(6);
    selfDot.dataset.mode = position.mode || 'stay';
    // Scrubbing personal history never rewinds Friends' current location.
    if (!historical) {
      Object.assign(self, { longitude: position.longitude, latitude: position.latitude,
        ...(position.placeName ? { place: position.placeName, address: position.placeName } : {}) });
      markers.get(self.id).setLngLat([self.longitude, self.latitude]);
      renderMarker(self);
      scheduleClusters();
      if (selected === self) renderSheet();
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    events.abort();
    clearInterval(liveTimer);
    cancelAnimationFrame(clusterFrame);
    map.off('move', scheduleClusters);
    map.off('resize', scheduleClusters);
    map.off('moveend', finishExpansion);
    map.off('click', onMapClick);
    for (const marker of [...markers.values(), ...clusterMarkers.values(), selfDotMarker]) marker.remove();
    markers.clear();
    clusterMarkers.clear();
    sheet.classList.remove('open');
    sheet.inert = true;
  }

  return { close, select: id => select(people.find(person => person.id === id)), setSelfPosition, destroy };
}
