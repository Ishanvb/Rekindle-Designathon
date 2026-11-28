import { initCreationTray, SHEET_MS, sheetEase } from './creation.js';
import { PROFILE } from './profile.js';
import { DEMO_FRIENDS } from './demo-friends.js';
import { initMemoryComposer } from './memory-composer.js';
import { createMemoryLayer } from './memory-layer.js';
import { createPlaceView } from './place/place.js';
import { initLocationSharing } from './location.js';
let locationSharing;
import { reversePlace } from './geocoder.js';
import { demoPhotos, demoVideos } from './demo-library.js';
import { resolveMediaDate } from './media-metadata.js';
import { createDemoAnnotations } from './demo-annotations.js';
import { initTimeline } from './timeline.js';
import { initMemoryViewer } from './memory-viewer.js';
import { createTripHistory } from './trip-history.js';
import { TRIP_MEDIA } from './trip-media.js';
import { scheduleTripMedia } from './trip-schedule.js';
import { localToday } from './model.js';
import { arrangeDemoMemories } from './demo-trip-memories.js';
import { createLocationHistoryLayer } from './location-history.js';
import { createTravelCamera } from './travel-camera.js';
import { initOnboarding } from './onboarding.js';
import { createFriendHistories, createFriendsHistoryPlayback } from './friend-history.js';

const $ = selector => document.querySelector(selector);
const onboarding = initOnboarding({ root: $('#onboarding'), screen: $('#screen'), onComplete: () => memoryMap?.map.resize() });
let openPanel = null;
let memoryMap;
let mapScope = 'personal';
let timeline;
let memoryViewer;
let placeView;
let timelineCameraPending = false;
let locationHistoryLayer;
let friendsHistoryPlayback;
let travelCamera;
let sky;
let performanceMonitor;
let timelineSunTime = null;
// The uploaded trip media on the scripted demo timeline (src/trip-schedule.js); the blue
// dot follows them (src/trip-history.js).
const tripMedia = scheduleTripMedia(TRIP_MEDIA, localToday());
const locationHistory = createTripHistory({ media: tripMedia });
const friendFixture = createFriendHistories({ startDate: locationHistory.startDate, endDate: locationHistory.endDate });
const mapSegments = [...document.querySelectorAll('.map-segment')];

function selectMapScope(scope, { focus = false } = {}) {
  const changed = mapScope !== scope;
  if (changed) { timelineCameraPending = false; travelCamera?.interrupt(); clearTimeout(restoreCameraTimer); memoryMap?.map.stop(); }
  mapScope = scope;
  memoryMap?.setTimelineTime?.(scope === 'personal' ? timelineSunTime : null);
  memoryViewer?.close();
  timeline?.setVisible(true);
  if (changed) timeline?.setMemories(memoryLayer.getMemories().filter(memory => (memory.scope || 'personal') === scope));
  $('#screen').dataset.mapScope = scope;
  $('#map').dataset.mapScope = scope;
  $('#map').setAttribute('aria-label', `${scope === 'personal' ? 'My map' : 'Friends map'}. Drag to explore, scroll or pinch to zoom. Keyboard: arrows to pan, plus and minus to zoom.`);
  for (const segment of mapSegments) {
    const selected = segment.dataset.scope === scope;
    segment.setAttribute('aria-checked', String(selected));
    segment.tabIndex = selected ? 0 : -1;
    if (selected && focus) segment.focus({ preventScroll: true });
  }
  setPanel(null, { restoreFocus: false });
  // Future media layers can react to scope without replacing the map or camera.
  if (changed) {
    $('#map').dispatchEvent(new CustomEvent('map-scope-change', { bubbles: true, detail: { scope } }));
    memoryLayer.setDate(timeline.getSelection());
    locationHistoryLayer?.setTime(timelineSunTime, { immediate: true });
    friendsHistoryPlayback?.setTime(timelineSunTime, { immediate: true });
    if (scope === 'friends') locationSharing?.frameEveryone();
  }
}

for (const segment of mapSegments) {
  segment.addEventListener('click', () => selectMapScope(segment.dataset.scope));
  segment.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? mapSegments.length - 1 : (mapSegments.indexOf(segment) + 1) % mapSegments.length;
    selectMapScope(mapSegments[index].dataset.scope, { focus: true });
  });
}

function setPanel(panel, { restoreFocus = true } = {}) {
  const previous = openPanel;
  openPanel = panel;
  const profileOpen = panel === 'profile';
  if (profileOpen) memoryViewer?.close();
  if (profileOpen) locationSharing?.close({ restoreFocus: false });
  $('#profile-panel').classList.toggle('open', profileOpen);
  $('#profile-panel').inert = !profileOpen;
  $('#profile-button').setAttribute('aria-expanded', String(profileOpen));
  $('#popover-dismiss').hidden = !panel;
  // Reopening the card always starts at the main view.
  if (!profileOpen) setTimeout(() => { if (openPanel !== 'profile') resetProfileViews(); }, 260);
  if (!panel && restoreFocus && previous) {
    $('#profile-button').focus({ preventScroll: true });
  }
}

$('#profile-button').addEventListener('click', () => setPanel(openPanel === 'profile' ? null : 'profile'));
// Profile photo: the avatar opens a photo screen (take, choose, remove). The image
// is kept locally for this session only; nothing is uploaded or saved.
let profilePhotoUrl;
let profilePhotoIsObjectUrl = false;
function setProfilePhoto(file) {
  if (profilePhotoUrl && profilePhotoIsObjectUrl) URL.revokeObjectURL(profilePhotoUrl);
  profilePhotoIsObjectUrl = file instanceof Blob;
  profilePhotoUrl = !file ? null : typeof file === 'string' ? file : URL.createObjectURL(file);
  for (const image of [$('#profile-photo-image'), $('#photo-preview-image')]) {
    image.hidden = !profilePhotoUrl;
    if (profilePhotoUrl) image.src = profilePhotoUrl; else image.removeAttribute('src');
  }
  $('#photo-remove').hidden = !profilePhotoUrl;
  document.dispatchEvent(new CustomEvent('profile-photo-change', { detail: { url: profilePhotoUrl } }));
}
$('#profile-photo').addEventListener('click', () => {
  showProfileView('photo', { opener: $('#profile-photo') });
  profileViews.get('photo').querySelector('.view-back').focus({ preventScroll: true });
});
$('#photo-camera').addEventListener('click', () => $('#photo-camera-input').click());
$('#photo-library').addEventListener('click', () => $('#photo-library-input').click());
for (const input of [$('#photo-camera-input'), $('#photo-library-input')]) {
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setProfilePhoto(file);
    profileBack();
  });
}
$('#photo-remove').addEventListener('click', () => { setProfilePhoto(null); profileBack(); });
// The app's user and friends (src/profile.js, src/demo-friends.js): name, username and
// photo prefilled; the Friends screen lists the friends instead of an empty state.
$('#profile-name').textContent = PROFILE.name;
$('#profile-username').textContent = `@${PROFILE.username}`;
setProfilePhoto(PROFILE.photo);
$('[data-profile-action="manage-friends"] .row-value').textContent = String(DEMO_FRIENDS.length);
{
  const view = document.querySelector('.profile-view[data-view="manage-friends"]');
  const empty = view.querySelector('.view-empty');
  const list = document.createElement('div');
  list.className = 'profile-group friend-list';
  for (const friend of DEMO_FRIENDS) {
    const row = document.createElement('div');
    row.className = 'profile-row friend-row';
    row.style.setProperty('--tint', friend.color);
    const photo = document.createElement('img');
    photo.className = 'friend-photo';
    photo.src = friend.photo;
    photo.alt = '';
    const text = document.createElement('span');
    text.className = 'row-label';
    text.innerHTML = '<span class="friend-name"></span><span class="friend-username"></span>';
    text.querySelector('.friend-name').textContent = friend.name;
    text.querySelector('.friend-username').textContent = `@${friend.username}`;
    row.append(photo, text);
    list.append(row);
  }
  if (DEMO_FRIENDS.length) empty.replaceWith(list);
}
// Profile sub-screens. Views slide within the card and the card's height eases to
// the new view. A small stack lets Back return to wherever a view was opened from.
const profileViews = new Map([...document.querySelectorAll('.profile-view')].map(view => [view.dataset.view, view]));
let profileStack = ['main'];
let profileOpeners = [];
const currentProfileView = () => profileStack.at(-1);

function showProfileView(name, { opener = null, back = false, animate = true } = {}) {
  const from = profileViews.get(currentProfileView());
  const to = profileViews.get(name);
  if (from === to) return;
  const box = $('#profile-views');
  const startHeight = box.offsetHeight;
  if (back) profileStack.pop(); else { profileStack.push(name); profileOpeners.push(opener); }
  from.classList.remove('active');
  from.inert = true;
  to.classList.add('active');
  to.inert = false;
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    box.animate([{ height: `${startHeight}px` }, { height: `${box.offsetHeight}px` }], { duration: 340, easing: 'cubic-bezier(.22,.8,.22,1)' });
  }
}
function profileBack() {
  if (profileStack.length < 2) return;
  const opener = profileOpeners.pop();
  showProfileView(profileStack.at(-2), { back: true });
  opener?.focus({ preventScroll: true });
}
function resetProfileViews() {
  while (profileStack.length > 1) showProfileView(profileStack.at(-2), { back: true, animate: false });
  profileOpeners = [];
}
for (const row of document.querySelectorAll('[data-profile-action]')) {
  row.addEventListener('click', () => {
    showProfileView(row.dataset.profileAction, { opener: row });
    if (row.dataset.profileAction === 'password') refreshPassword(); // Clear any earlier result note.
    const view = profileViews.get(row.dataset.profileAction);
    (view.querySelector('input') || view.querySelector('.view-back')).focus({ preventScroll: true });
  });
}
for (const button of document.querySelectorAll('.view-back')) button.addEventListener('click', profileBack);
for (const button of document.querySelectorAll('[data-profile-go]')) {
  button.addEventListener('click', () => {
    showProfileView(button.dataset.profileGo, { opener: button });
    profileViews.get(button.dataset.profileGo).querySelector('input')?.focus({ preventScroll: true });
  });
}

// Add friends: there is no account service yet, so searches honestly find no one.
$('#friend-search').addEventListener('input', event => {
  const query = event.target.value.trim();
  $('#friend-search-title').textContent = query ? 'No one found' : 'Find your friends';
  $('#friend-search-text').textContent = query
    ? `No results for “${query}”. Friend search will work once accounts are connected.`
    : 'Search for someone by their username to send a friend request.';
});

// Email and phone are kept only in this session's memory and shown in the account rows.
function contactForm({ form, input, submit, remove, row, isValid, emptyValue, addLabel, updateLabel }) {
  let saved = '';
  const refresh = () => {
    const value = $(input).value.trim();
    $(submit).disabled = !isValid(value) || value === saved;
    $(submit).textContent = saved ? updateLabel : addLabel;
    $(remove).hidden = !saved;
  };
  const setSaved = value => {
    saved = value;
    $(`[data-profile-action="${row}"] .row-value`).textContent = value || emptyValue;
    $(input).value = value;
    refresh();
  };
  $(input).addEventListener('input', refresh);
  $(form).addEventListener('submit', event => {
    event.preventDefault();
    const value = $(input).value.trim();
    if (!isValid(value)) return;
    setSaved(value);
    profileBack();
  });
  $(remove).addEventListener('click', () => { setSaved(''); profileBack(); });
  refresh();
}
contactForm({ form: '#email-form', input: '#email-input', submit: '#email-submit', remove: '#email-remove', row: 'email', emptyValue: 'Not linked', addLabel: 'Link email', updateLabel: 'Update email', isValid: value => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) });
contactForm({ form: '#phone-form', input: '#phone-input', submit: '#phone-submit', remove: '#phone-remove', row: 'phone', emptyValue: 'Not added', addLabel: 'Add phone number', updateLabel: 'Update phone number', isValid: value => /^\+?[\d\s().-]+$/.test(value) && value.replace(/\D/g, '').length >= 7 && value.replace(/\D/g, '').length <= 15 });

// Password: validated here, but no account service exists, so nothing is changed or stored.
const passwordFields = ['#password-current', '#password-new', '#password-confirm'];
function refreshPassword() {
  const [current, next, confirm] = passwordFields.map(selector => $(selector).value);
  const error = next && next.length < 8 ? 'Use at least 8 characters.' : confirm && next !== confirm ? 'Passwords don’t match.' : '';
  $('#password-error').textContent = error;
  $('#password-submit').disabled = !current || !next || !confirm || Boolean(error);
  $('#password-note').textContent = '';
}
for (const selector of passwordFields) $(selector).addEventListener('input', refreshPassword);
$('#password-form').addEventListener('submit', event => {
  event.preventDefault();
  if ($('#password-submit').disabled) return;
  for (const selector of passwordFields) $(selector).value = '';
  refreshPassword();
  $('#password-note').textContent = 'No account service is connected yet, so your password was not changed.';
});
$('#popover-dismiss').addEventListener('click', () => setPanel(null));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && openPanel === 'profile' && profileStack.length > 1) { event.preventDefault(); profileBack(); return; }
  if (event.key === 'Escape' && openPanel) { event.preventDefault(); setPanel(null); }
});
// These are nonmodal popovers: tabbing away closes them without moving focus.
$('#screen').addEventListener('focusout', event => {
  if (!openPanel || !event.relatedTarget) return;
  const allowed = ['#profile-panel', '#profile-button'];
  if (!allowed.some(selector => $(selector).contains(event.relatedTarget))) setPanel(null, { restoreFocus: false });
});

let cameraBeforeCreation = null;
let previewMemory = null;
let previewGeneration = 0;
let paddingFrame = 0;
let splitSettlesAt = 0;
let creationSession = 0;
let restoreCameraTimer = 0;
let draftLocation = null;
let previewFlying = false;
let reviewLocked = false;
let lookupTimer = 0;
let lookupController = null;
let lookupVersion = 0;
let lastLookupAt = 0;
const memoryLayer = createMemoryLayer({ getMapController: () => memoryMap, screen: $('#screen'),
  onSelect(memory, element) {
    if ($('#screen').classList.contains('creation-open')) return;
    memoryViewer.close();
    if (placeView?.selectMemory(memory, element)) return;
    memoryViewer.show(memory, element);
  },
  onStackSelect(memories, element) {
    if ($('#screen').classList.contains('creation-open')) return false;
    return Boolean(placeView?.selectStack(memories, element));
  } });

memoryViewer = initMemoryViewer($('#memory-viewer'), {
  onOpen() {
    setPanel(null, { restoreFocus: false });
    locationSharing?.close({ restoreFocus: false });
    timeline?.setVisible(false);
  },
  onClose() { timeline?.setVisible(!$('#screen').classList.contains('creation-open')); },
});

function followHistoryPosition(position, playback = locationHistoryLayer?.getPlayback()) {
  if (!timelineCameraPending || !position || !memoryMap || mapScope !== 'personal'
    || $('#screen').classList.contains('creation-open') || ['place','building'].includes($('#screen').dataset.view)) return;
  travelCamera?.follow(position, playback);
}

timeline = initTimeline($('#memory-timeline'), {
  onScrub({ date, phase, scrubVelocity, interacting }) {
    // Returning to All keeps the current view: the dot updates, the camera stays.
    if (date === null) { timelineCameraPending = false; travelCamera?.interrupt(); }
    {
      // The final interval travels from today's noon to the latest recorded
      // sample, so returning to All never teleports the location dot.
      const latestTime = locationHistory.samples.at(-1).timestamp;
      const time = date !== null && phase > -1
        ? Math.min(date, latestTime) + (latestTime - Math.min(date, latestTime)) * (phase + 1) : date;
      timelineSunTime = time;
      memoryMap?.setTimelineTime(time, { continuous: true });
      locationHistoryLayer?.setTime(time, { scrubVelocity, interacting, immediate: mapScope === 'friends' });
      friendsHistoryPlayback?.setTime(time, { scrubVelocity, interacting, immediate: mapScope !== 'friends' || matchMedia('(prefers-reduced-motion: reduce)').matches });
    }
  },
  onChange(date) {
    timelineCameraPending = date !== null;
    clearTimeout(restoreCameraTimer);
    memoryViewer.close();
    locationSharing?.close({ restoreFocus: false });
    memoryLayer.setDate(date);
  },
});
timeline.setRange(locationHistory.startDate, locationHistory.endDate);
for (const eventName of ['pointerdown', 'wheel', 'keydown', 'change']) {
  $('#memory-timeline').addEventListener(eventName, () => {
    timelineCameraPending = true;
    clearTimeout(restoreCameraTimer);
    memoryMap?.map.stop();
  }, { capture: true, passive: true });
}

function samePlace(a, b) {
  return a && b && Math.abs(a.longitude - b.longitude) < .00002 && Math.abs(a.latitude - b.latitude) < .00002;
}

function mapPoint() {
  const center = memoryMap?.map.getCenter();
  return center ? { longitude: center.lng, latitude: center.lat } : { longitude: -79.389, latitude: 43.649 };
}

function mapPlaceName() {
  const map = memoryMap?.map;
  if (!map?.isStyleLoaded()) return 'Map location';
  const center = map.project(map.getCenter());
  const features = map.queryRenderedFeatures([[center.x - 22, center.y - 22], [center.x + 22, center.y + 22]])
    .filter(feature => feature.layer.type === 'symbol');
  for (const feature of features) {
    const name = feature.properties['name:en'] || feature.properties.name_en || feature.properties.name;
    if (name) return name;
  }
  return 'Map location';
}

function selectedLocation(original) {
  const point = mapPoint();
  const known = samePlace(point, draftLocation) ? draftLocation : samePlace(point, original) ? original : null;
  return { ...(known || { placeName: mapPlaceName(), nameSource: 'map' }), ...point };
}

function clearLocationLookup() {
  clearTimeout(lookupTimer);
  lookupController?.abort();
  lookupController = null;
  lookupVersion++;
}

function displayDraftLocation(location, options) {
  draftLocation = location;
  memoryLayer.updateDraftLocation(location);
  composer.updateLocation(location, options);
}

async function resolveDraftLocation(location) {
  clearLocationLookup();
  const request = lookupVersion;
  const preview = previewGeneration;
  lookupController = new AbortController();
  const signal = lookupController.signal;
  try {
    await new Promise(resolve => setTimeout(resolve, Math.max(0, 1100 - (performance.now() - lastLookupAt))));
    if (signal.aborted || request !== lookupVersion) return null;
    lastLookupAt = performance.now();
    const resolved = await reversePlace(location, { zoom: memoryMap.map.getZoom(), signal });
    if (request !== lookupVersion || preview !== previewGeneration || reviewLocked) return null;
    const result = resolved || location;
    displayDraftLocation(result);
    return result;
  } catch {
    if (signal.aborted || request !== lookupVersion || preview !== previewGeneration || reviewLocked) return null;
    displayDraftLocation(location);
    return location;
  }
}

function queueLocationLookup() {
  if (!previewMemory || previewFlying || reviewLocked || performance.now() < splitSettlesAt) return;
  const point = selectedLocation();
  if (samePlace(point, draftLocation) && ['photon', 'team'].includes(draftLocation?.nameSource)) {
    displayDraftLocation(point);
    return;
  }
  clearLocationLookup();
  displayDraftLocation(point, { pending: true });
  lookupTimer = setTimeout(() => { void resolveDraftLocation(point); }, 650);
}

// Keep the geographic center in the visible upper slice while the full-size
// canvas scales and lifts. Matching the actual CSS transform avoids a camera jump.
// The map's camera padding follows the sheet on the same curve, inside MapLibre's own
// render loop (map.easeTo), instead of reading the CSS transform back every frame.
function syncSplitCamera({ lift = 0, scale = 1, animate = true } = {}) {
  cancelAnimationFrame(paddingFrame);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = animate && !reduced ? SHEET_MS : 0;
  const top = Math.min(780, lift / scale);
  const targetBottom = 844 * scale - lift;
  const padding = { top, bottom: 0, left: 0, right: 0 };
  const started = performance.now();
  splitSettlesAt = started + duration;
  if (memoryMap && Math.abs(memoryMap.map.getPadding().top - top) > .1) {
    if (duration) memoryMap.map.easeTo({ padding, duration, easing: sheetEase, essential: false });
    else memoryMap.map.setPadding(padding);
  }
  // The draft pin sits mid-way down the visible map; move it on the same curve.
  const screenEl = $('#screen');
  const fromBottom = parseFloat(screenEl.style.getPropertyValue('--creation-visible-bottom')) || 844;
  function tick() {
    const t = duration ? Math.min(1, (performance.now() - started) / duration) : 1;
    screenEl.style.setProperty('--creation-visible-bottom', `${fromBottom + (targetBottom - fromBottom) * sheetEase(t)}px`);
    if (t < 1) paddingFrame = requestAnimationFrame(tick);
    else {
      paddingFrame = 0;
      if (animate) queueLocationLookup();
    }
  }
  tick();
}

const composer = initMemoryComposer($('#memory-composer'), {
  onBack: () => creationTray.showChoices(),
  onClose: options => creationTray.close(options),
  onClearPreview() {
    previewGeneration++; previewMemory = null; previewFlying = false; reviewLocked = false;
    clearLocationLookup(); draftLocation = null; memoryLayer.clearDraft(); memoryMap?.map.stop();
    $('#map-surface').inert = false;
  },
  onReview(memory) {
    reviewLocked = true;
    clearLocationLookup();
    memoryMap?.map.stop();
    displayDraftLocation(memory.location);
    $('#map-surface').inert = true;
  },
  getLocation: selectedLocation,
  async onPreview(memory) {
    const current = ++previewGeneration;
    previewMemory = memory;
    previewFlying = true;
    reviewLocked = false;
    clearLocationLookup();
    $('#map-surface').inert = false;
    if (!memoryMap) throw new Error('Map unavailable');
    await memoryMap.ready;
    if (current !== previewGeneration) return;
    memoryLayer.showDraft(memory);
    draftLocation = memory.location;
    // Let the split settle before flying, so camera padding and flight never
    // compete. A Back/Cancel invalidates this pending transition immediately.
    await new Promise(resolve => setTimeout(resolve, Math.max(0, splitSettlesAt - performance.now() + 30)));
    if (current !== previewGeneration) return;
    const map = memoryMap.map;
    if (!samePlace(mapPoint(), memory.location)) {
      map.stop();
      await new Promise(resolve => {
        map.once('moveend', resolve);
        map.flyTo({ center: [memory.location.longitude, memory.location.latitude], zoom: memory.location.zoom || 14.2,
          pitch: 0, bearing: 0, duration: 1100, animate: !matchMedia('(prefers-reduced-motion: reduce)').matches, essential: false }, { autoTilt: true });
      });
    }
    if (current !== previewGeneration) return;
    previewFlying = false;
    const point = selectedLocation(memory.location);
    if (samePlace(point, memory.location) && ['photon', 'team'].includes(memory.location.nameSource)) {
      displayDraftLocation(point);
      return point;
    }
    return resolveDraftLocation(point);
  },
  async onAdd(memory, origin) {
    creationTray.setBusy(true);
    try {
      await new Promise(resolve => setTimeout(resolve, Math.max(0, splitSettlesAt - performance.now() + 30)));
      memoryMap?.map.stop();
      await memoryLayer.place(memory, origin);
      timeline.setMemories(memoryLayer.getMemories().filter(memory => (memory.scope || 'personal') === mapScope));
    }
    finally { creationTray.setBusy(false); }
  },
});

const creationTray = initCreationTray({
  onOpen() {
    creationSession++;
    timelineCameraPending = false;
    travelCamera?.interrupt();
    memoryLayer.setInteractive(false);
    clearTimeout(restoreCameraTimer);
    setPanel(null, { restoreFocus: false });
    memoryViewer.close();
    // Creation returns to the complete collection so a new date cannot hide the
    // tile being placed. Keep the current camera rather than running a reset flight.
    timeline.reset({ animate: false, notify: false });
    memoryLayer.setDate(null);
    locationHistoryLayer?.setTime(null, { immediate: true });
    locationSharing?.close({ restoreFocus: false });
    memoryMap?.map.stop();
    const map = memoryMap?.map;
    cameraBeforeCreation = map ? { center: map.getCenter().toArray(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() } : null;
    selectMapScope('personal');
    timeline.setVisible(false);
  },
  onSelect: type => composer.open(type),
  onLayout: syncSplitCamera,
  onClose({ saved }) {
    composer.reset();
    memoryLayer.setInteractive(true);
    timeline.setVisible(true);
    const restore = cameraBeforeCreation;
    const session = ++creationSession;
    // setPadding interrupts camera flights. Restore only once the closing split
    // has settled, and discard the restore if another editor opens meanwhile.
    if (!saved && restore) restoreCameraTimer = setTimeout(() => {
      if (session === creationSession) memoryMap?.map.flyTo({ ...restore, duration: 900, essential: false });
    }, Math.max(0, splitSettlesAt - performance.now() + 30));
    cameraBeforeCreation = null;
  },
});

function fitPhone() {
  const padding = window.innerWidth <= 500 ? 30 : 52;
  const scale = Math.max(.1, Math.min(1, (window.innerHeight - padding) / 868, (window.innerWidth - padding) / 414));
  $('#phone').style.transform = `scale(${scale})`;
  $('#phone-fit').style.width = `${414 * scale}px`;
  $('#phone-fit').style.height = `${868 * scale}px`;
  memoryMap?.map.resize();
}
window.addEventListener('resize', fitPhone);
fitPhone();

const cursorScreen = $('#screen'), touchCursor = $('#touch-cursor');
let cursorFrame = 0, cursorPoint = null, cursorInside = false;
cursorScreen.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') return;
  cursorPoint = { x: event.clientX, y: event.clientY };
  if (!cursorInside) { cursorInside = true; cursorScreen.classList.add('cursor-inside'); }
  if (!cursorFrame) cursorFrame = requestAnimationFrame(() => {
    cursorFrame = 0;
    const bounds = cursorScreen.getBoundingClientRect(), scale = bounds.width / 390;
    touchCursor.style.transform = `translate(${(cursorPoint.x - bounds.left) / scale}px,${(cursorPoint.y - bounds.top) / scale}px)`;
  });
});
cursorScreen.addEventListener('pointerleave', () => { cursorInside = false; cancelAnimationFrame(cursorFrame); cursorFrame = 0; cursorScreen.classList.remove('cursor-inside'); });
cursorScreen.addEventListener('pointerdown', () => touchCursor.classList.add('pressed'));
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => touchCursor.classList.remove('pressed'));

function showMapError(message) {
  $('#map-loading').hidden = true;
  $('#map-error-message').textContent = message;
  $('#map-error').hidden = false;
  $('#map').setAttribute('aria-busy', 'false');
}
$('#retry-map').addEventListener('click', () => window.location.reload());

// Dynamic import lets us show a useful error if the locally served SDK is missing.
try {
  const { createMemoryMap } = await import('./map.js');
  memoryMap = createMemoryMap($('#map'));
  onboarding.attachMap(memoryMap);
  travelCamera = createTravelCamera(memoryMap.map);
  if (new URLSearchParams(location.search).get('perf') === '1') {
    const { monitorPerformance } = await import('./performance-monitor.js');
    performanceMonitor = monitorPerformance(memoryMap.map);
  }
  placeView = createPlaceView($('#screen'), memoryMap.map, { getMemories: () => memoryLayer.getMemories() });
  for (const eventName of ['pointerdown', 'wheel', 'keydown']) {
    memoryMap.map.getCanvasContainer().addEventListener(eventName, () => {
      timelineCameraPending = false;
      travelCamera?.interrupt();
      clearTimeout(restoreCameraTimer);
    }, { capture: true, passive: true });
  }
  import('./sky.js').then(({ createSky }) => { sky = createSky($('#screen'), memoryMap.map); }).catch(error => console.warn('Sky backdrop unavailable:', error));
  memoryMap.ready.then(async () => {
    const collection = await Promise.all([...demoPhotos, ...demoVideos].filter(memory => memory.provenance === 'team')
      .map(async memory => ({ ...memory, ...await resolveMediaDate(memory), scope: 'personal' })));
    // Trip media keep their real capture dates and positions; the place fixtures and demo
    // annotations are dated by their visit in the same history.
    const tripMemories = tripMedia.map(memory => ({ ...memory, location: { ...memory.location }, scope: 'personal' }));
    await memoryLayer.seed([...arrangeDemoMemories([...collection, ...createDemoAnnotations()], locationHistory), ...tripMemories, ...friendFixture.memories]);
    timeline.setMemories(memoryLayer.getMemories().filter(memory => (memory.scope || 'personal') === mapScope));
  }).catch(error => console.warn('Memory collection unavailable:', error));
  memoryMap.map.on('movestart', event => {
    if (!previewMemory || previewFlying || reviewLocked || (performance.now() < splitSettlesAt && !event.originalEvent)) return;
    clearLocationLookup();
    composer.updateLocation(selectedLocation(), { pending: true });
  });
  memoryMap.map.on('moveend', queueLocationLookup);
  const timeout = setTimeout(() => showMapError('The map is taking a little longer. Check your connection and try again.'), 30000);
  memoryMap.ready.then(() => {
    try {
      locationSharing = initLocationSharing({ controller: memoryMap, historyPlayback: true, onOpen: () => { setPanel(null, { restoreFocus: false }); memoryViewer.close(); } });
      locationHistoryLayer = createLocationHistoryLayer({ controller: memoryMap, history: locationHistory,
        onPosition: (position, playback) => {
          locationSharing.setSelfPosition(position);
          memoryLayer.setPlaybackTime(position.historical ? position.timestamp : null, { position, settled: playback.settled });
          followHistoryPosition(position, playback);
        } });
      locationHistoryLayer.setTime(null);
      friendsHistoryPlayback = createFriendsHistoryPlayback({ fixture: friendFixture,
        onPosition(id, position, playback) {
          locationSharing.setFriendPosition(id, position);
          memoryLayer.setOwnerPlaybackTime(id, position.historical ? position.timestamp : null, { position, settled: playback.settled });
        },
      });
      friendsHistoryPlayback.setTime(null);
      timeline.setVisible(!$('#screen').classList.contains('creation-open'));
    } catch (error) {
      console.error('Location sharing failed to start:', error); // Keep the map usable.
    }
    clearTimeout(timeout);
    $('#map-loading').hidden = true;
    $('#map-error').hidden = true;
  }).catch(() => {
    clearTimeout(timeout);
    showMapError('The map couldn’t load. Check your connection and try again.');
  });
} catch (error) {
  console.error('Map initialization failed:', error);
  showMapError('The map needs WebGL and a network connection. Please try another browser.');
}

window.addEventListener('pagehide', () => { cancelAnimationFrame(cursorFrame); performanceMonitor?.destroy(); placeView?.destroy(); sky?.destroy(); travelCamera?.destroy(); composer.reset(); timeline.destroy(); memoryViewer.destroy(); locationHistoryLayer?.destroy(); friendsHistoryPlayback?.destroy(); locationSharing?.destroy(); memoryLayer.destroy(); cancelAnimationFrame(paddingFrame); clearTimeout(restoreCameraTimer); });
