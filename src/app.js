const $ = selector => document.querySelector(selector);
let openPanel = null;
let memoryMap;

function setPanel(panel, { restoreFocus = true } = {}) {
  const previous = openPanel;
  openPanel = panel;
  const mapsOpen = panel === 'maps';
  const profileOpen = panel === 'profile';
  $('#map-picker').classList.toggle('open', mapsOpen);
  $('#screen').classList.toggle('maps-open', mapsOpen);
  $('#map-selector').setAttribute('aria-expanded', String(mapsOpen));
  $('#map-options').inert = !mapsOpen;
  $('#profile-panel').classList.toggle('open', profileOpen);
  $('#profile-panel').inert = !profileOpen;
  $('#profile-button').setAttribute('aria-expanded', String(profileOpen));
  $('#profile-button').inert = mapsOpen;
  $('#popover-dismiss').hidden = !panel;
  if (!panel && restoreFocus && previous) {
    $(previous === 'maps' ? '#map-selector' : '#profile-button').focus({ preventScroll: true });
  }
}

$('#map-selector').addEventListener('click', () => setPanel(openPanel === 'maps' ? null : 'maps'));
$('#personal-map').addEventListener('click', () => setPanel(null));
$('#profile-button').addEventListener('click', () => setPanel(openPanel === 'profile' ? null : 'profile'));
$('#profile-map').addEventListener('click', () => { setPanel('maps'); $('#map-selector').focus({ preventScroll: true }); });
$('#popover-dismiss').addEventListener('click', () => setPanel(null));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && openPanel) { event.preventDefault(); setPanel(null); }
});
// These are nonmodal popovers: tabbing away closes them without moving focus.
$('#screen').addEventListener('focusout', event => {
  if (!openPanel || !event.relatedTarget) return;
  const allowed = openPanel === 'maps' ? ['#map-picker'] : ['#profile-panel', '#profile-button'];
  if (!allowed.some(selector => $(selector).contains(event.relatedTarget))) setPanel(null, { restoreFocus: false });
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
