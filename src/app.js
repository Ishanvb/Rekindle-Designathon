import { initCreationTray } from './creation.js';
import { initMemoryComposer } from './memory-composer.js';
import { createMemoryLayer } from './memory-layer.js';

const $ = selector => document.querySelector(selector);
let openPanel = null;
let memoryMap;
let mapScope = 'personal';
const mapSegments = [...document.querySelectorAll('.map-segment')];

function selectMapScope(scope, { focus = false } = {}) {
  const changed = mapScope !== scope;
  mapScope = scope;
  $('#screen').dataset.mapScope = scope;
  $('#map').dataset.mapScope = scope;
  $('#map').setAttribute('aria-label', `${scope === 'personal' ? 'Your map' : 'Friends map'}. Drag to explore, scroll or pinch to zoom. Keyboard: arrows to pan, plus and minus to zoom.`);
  for (const segment of mapSegments) {
    const selected = segment.dataset.scope === scope;
    segment.setAttribute('aria-checked', String(selected));
    segment.tabIndex = selected ? 0 : -1;
    if (selected && focus) segment.focus({ preventScroll: true });
  }
  setPanel(null, { restoreFocus: false });
  // Future media layers can react to scope without replacing the map or camera.
  if (changed) $('#map').dispatchEvent(new CustomEvent('map-scope-change', { bubbles: true, detail: { scope } }));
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
  $('#profile-panel').classList.toggle('open', profileOpen);
  $('#profile-panel').inert = !profileOpen;
  $('#profile-button').setAttribute('aria-expanded', String(profileOpen));
  $('#popover-dismiss').hidden = !panel;
  if (!panel && restoreFocus && previous) {
    $('#profile-button').focus({ preventScroll: true });
  }
}

$('#profile-button').addEventListener('click', () => setPanel(openPanel === 'profile' ? null : 'profile'));
$('#profile-map').addEventListener('click', () => selectMapScope('personal', { focus: true }));
$('#popover-dismiss').addEventListener('click', () => setPanel(null));
document.addEventListener('keydown', event => {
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
const memoryLayer = createMemoryLayer({ getMapController: () => memoryMap, screen: $('#screen') });

function selectedLocation(original) {
  const center = memoryMap?.map.getCenter();
  if (!center) return { longitude: -79.389, latitude: 43.649, placeName: 'Toronto' };
  const unchanged = original && Math.abs(center.lng - original.longitude) < .0002 && Math.abs(center.lat - original.latitude) < .0002;
  return { longitude: center.lng, latitude: center.lat, placeName: unchanged ? original.placeName : 'Selected location' };
}

// Keep the geographic center in the visible upper slice while the full-size
// canvas scales and lifts. Matching the actual CSS transform avoids a camera jump.
function syncSplitCamera() {
  cancelAnimationFrame(paddingFrame);
  const started = performance.now();
  splitSettlesAt = started + 650;
  function tick() {
    const matrix = new DOMMatrixReadOnly(getComputedStyle($('#map-surface')).transform);
    const lift = Math.max(0, -matrix.m42);
    const scale = matrix.a || 1;
    const top = Math.min(780, lift / scale);
    $('#screen').style.setProperty('--creation-visible-bottom', `${844 * scale - lift}px`);
    if (memoryMap && Math.abs(memoryMap.map.getPadding().top - top) > .1) memoryMap.map.setPadding({ top, bottom: 0, left: 0, right: 0 });
    if (performance.now() - started < 650) paddingFrame = requestAnimationFrame(tick);
    else paddingFrame = 0;
  }
  paddingFrame = requestAnimationFrame(tick);
}

const composer = initMemoryComposer($('#memory-composer'), {
  onBack: () => creationTray.showChoices(),
  onClose: options => creationTray.close(options),
  onClearPreview() { previewGeneration++; previewMemory = null; memoryLayer.clearDraft(); memoryMap?.map.stop(); },
  getLocation: selectedLocation,
  async onPreview(memory) {
    const current = ++previewGeneration;
    previewMemory = memory;
    if (!memoryMap) throw new Error('Map unavailable');
    await memoryMap.ready;
    if (current !== previewGeneration) return;
    memoryLayer.showDraft(memory);
    // Let the split settle before flying, so camera padding and flight never
    // compete. A Back/Cancel invalidates this pending transition immediately.
    await new Promise(resolve => setTimeout(resolve, Math.max(0, splitSettlesAt - performance.now() + 30)));
    if (current !== previewGeneration) return;
    const map = memoryMap.map;
    if (memory.locationSource === 'demo') {
      map.stop();
      await new Promise(resolve => {
        map.once('moveend', resolve);
        map.flyTo({ center: [memory.location.longitude, memory.location.latitude], zoom: 14.2,
          pitch: 0, bearing: 0, duration: 1100, animate: !matchMedia('(prefers-reduced-motion: reduce)').matches, essential: false });
      });
    }
    if (current === previewGeneration) composer.updateLocation(selectedLocation(memory.location));
  },
  async onAdd(memory, origin) {
    creationTray.setBusy(true);
    try {
      await new Promise(resolve => setTimeout(resolve, Math.max(0, splitSettlesAt - performance.now() + 30)));
      memoryMap?.map.stop();
      await memoryLayer.place(memory, origin);
    }
    finally { creationTray.setBusy(false); }
  },
});

const creationTray = initCreationTray({
  onOpen() {
    creationSession++;
    clearTimeout(restoreCameraTimer);
    setPanel(null, { restoreFocus: false });
    memoryMap?.map.stop();
    const map = memoryMap?.map;
    cameraBeforeCreation = map ? { center: map.getCenter().toArray(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() } : null;
    selectMapScope('personal');
  },
  onSelect: type => composer.open(type),
  onLayout: syncSplitCamera,
  onClose({ saved }) {
    composer.reset();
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

const screenScale = () => $('#screen').getBoundingClientRect().width / 390;
$('#screen').addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') return;
  const bounds = $('#screen').getBoundingClientRect();
  $('#screen').classList.add('cursor-inside');
  $('#touch-cursor').style.transform = `translate(${(event.clientX - bounds.left) / screenScale()}px,${(event.clientY - bounds.top) / screenScale()}px)`;
});
$('#screen').addEventListener('pointerleave', () => $('#screen').classList.remove('cursor-inside'));
$('#screen').addEventListener('pointerdown', () => $('#touch-cursor').classList.add('pressed'));
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => $('#touch-cursor').classList.remove('pressed'));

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
  memoryMap.map.on('moveend', () => {
    if (previewMemory) composer.updateLocation(selectedLocation(previewMemory.location));
  });
  const timeout = setTimeout(() => showMapError('The map is taking a little longer. Check your connection and try again.'), 30000);
  memoryMap.ready.then(() => {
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

window.addEventListener('pagehide', () => { composer.reset(); memoryLayer.destroy(); cancelAnimationFrame(paddingFrame); clearTimeout(restoreCameraTimer); });
