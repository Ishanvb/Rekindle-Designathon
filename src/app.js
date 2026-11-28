import { initCreationTray } from './creation.js';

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
  $('#map').setAttribute('aria-label', `${scope === 'personal' ? 'My map' : 'Friends map'}. Drag to explore, scroll or pinch to zoom. Keyboard: arrows to pan, plus and minus to zoom.`);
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
  // Reopening the card always starts at the main view.
  if (!profileOpen) setTimeout(() => { if (openPanel !== 'profile') resetProfileViews(); }, 260);
  if (!panel && restoreFocus && previous) {
    $('#profile-button').focus({ preventScroll: true });
  }
}

$('#profile-button').addEventListener('click', () => setPanel(openPanel === 'profile' ? null : 'profile'));
// Profile photo: chosen locally for this session only; nothing is uploaded or saved.
let profilePhotoUrl;
$('#profile-photo').addEventListener('click', () => $('#profile-photo-input').click());
$('#profile-photo-input').addEventListener('change', event => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (profilePhotoUrl) URL.revokeObjectURL(profilePhotoUrl);
  profilePhotoUrl = URL.createObjectURL(file);
  $('#profile-photo-image').src = profilePhotoUrl;
  $('#profile-photo-image').hidden = false;
  event.target.value = '';
});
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

initCreationTray({
  onOpen() {
    setPanel(null, { restoreFocus: false });
    memoryMap?.map.stop();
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
  import('./sky.js').then(({ createSky }) => createSky($('#screen'), memoryMap.map)).catch(error => console.warn('Sky backdrop unavailable:', error));
  memoryMap.ready.then(() => import('./markers.js')).then(({ createPlaceMarkers }) => createPlaceMarkers(memoryMap.map)).catch(error => console.warn('Place markers unavailable:', error));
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
