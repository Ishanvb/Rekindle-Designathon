import { maps, fixtures, DEMO_DATE, STORAGE_KEY, MIN_DATE, MAX_DATE, shiftDay, clampDate, localToday, formatDate, isCalendarDate, visibleMemories, escapeHTML as e, loadNotes, saveNotes } from './model.js';

const $ = selector => document.querySelector(selector);
const icons = {
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6ZM9 3v15m6-12v15"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  close: '<path d="m7 7 10 10M7 17 17 7"/>', locate: '<path d="m21 3-7 18-3-8-8-3 18-7Z"/>',
  history: '<path d="M3 11a9 9 0 1 1 2.6 7M3 5v6h6m3-4v5l3 2"/>',
  spark: '<path d="M12 3v5m0 8v5M3 12h5m8 0h5M5.6 5.6l3.5 3.5m5.8 5.8 3.5 3.5M5.6 18.4l3.5-3.5m5.8-5.8 3.5-3.5"/>',
  left: '<path d="m14 6-6 6 6 6"/>', right: '<path d="m10 6 6 6-6 6"/>', check: '<path d="m5 12 4 4L19 6"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.spark}</svg>`;
document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icon(element.dataset.icon); });

let storage;
try { storage = window.localStorage; } catch { storage = { getItem() { throw Error('Storage unavailable'); } }; }
const loaded = loadNotes(storage);
const state = { mapId: 'personal', date: DEMO_DATE, timeline: false, zoom: 1, tx: 0, ty: 0, notes: loaded.notes, overlay: null };
const allMemories = () => [...fixtures, ...state.notes];
const shownMemories = () => visibleMemories(allMemories(), state.mapId, state.timeline ? state.date : null);
let opener = null;
let cameraTimer;
let toastTimer;
let suppressMapClick = false;

function renderMemories() {
  const memories = shownMemories().sort((a, b) => (a.type === 'photo' ? 1 : 0) - (b.type === 'photo' ? 1 : 0));
  const stack = Math.max(0, Math.min(1, (1 - state.zoom) / .38));
  $('#memories').innerHTML = memories.map((memory, index) => {
    const stacked = stack > .9;
    const x = memory.x + (500 + index * 4 - memory.x) * stack;
    const y = memory.y + (650 - index * 4 - memory.y) * stack;
    const rotate = memory.rotation * (1 - stack) + (index * 5 - 10) * stack;
    const transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${1 / state.zoom}) rotate(${rotate}deg)`;
    const hiddenBehindStack = stacked && index < memories.length - 3;
    const cover = stacked && index === memories.length - 1;
    return `<button class="memory ${memory.type}" data-memory="${e(memory.id)}" style="transform:${transform};z-index:${stack > .7 ? index + 1 : memory.type === 'photo' ? 3 : 2};opacity:${hiddenBehindStack ? 0 : 1}" ${hiddenBehindStack ? 'tabindex="-1" aria-hidden="true"' : ''} aria-label="${cover ? `Open stack of ${memories.length} memories` : e(`${memory.title}, ${formatDate(memory.experiencedOn)}`)}"><span class="memory-art ${memory.type === 'photo' ? 'photo-art' : 'note-art'}">${memory.type === 'photo' ? `<img src="${e(memory.image)}" alt="${e(memory.alt)}" draggable="false" /><span class="photo-caption">${e(memory.title)}</span>` : `<span class="note-text">${e(memory.title)}</span><span class="note-spark">✳</span>`}${cover ? `<span class="stack-count">${memories.length} moments</span>` : ''}</span><span class="memory-dot"></span></button>`;
  }).join('');
  $('#collection-count').textContent = `${memories.length} little ${memories.length === 1 ? 'moment' : 'moments'}, kept.`;
}

function renderCamera() {
  $('#map-world').style.transform = `translate(-50%,-50%) translate(${state.tx}px,${state.ty}px) scale(${state.zoom})`;
  $('#zoom-in').disabled = state.zoom >= 1.6;
  $('#zoom-out').disabled = state.zoom <= .62;
}

function renderTimeline() {
  $('#timeline-panel').hidden = !state.timeline;
  $('#map-bottom').hidden = state.timeline;
  $('#screen').classList.toggle('timeline-active', state.timeline);
  $('#timeline-toggle').setAttribute('aria-pressed', String(state.timeline));
  $('#selected-date').textContent = formatDate(state.date);
  $('#date-jump').value = state.date;
  const count = shownMemories().length;
  $('#day-summary').textContent = `${formatDate(state.date, { weekday: 'long' })} · ${count ? `${count} ${count === 1 ? 'moment' : 'moments'} to revisit` : 'No memories recorded. A quiet little day.'}`;
  $('#previous-day').disabled = state.date <= MIN_DATE;
  $('#next-day').disabled = state.date >= MAX_DATE;
  $('#ruler-strip').innerHTML = Array.from({ length: 17 }, (_, index) => {
    const day = shiftDay(state.date, index - 8);
    const hasMemory = visibleMemories(allMemories(), state.mapId, day).length > 0;
    return `<span class="tick ${Number(day.slice(-2)) % 5 === 0 ? 'major' : ''} ${hasMemory ? 'has-memory' : ''}" aria-hidden="true">${Number(day.slice(-2))}</span>`;
  }).join('');
  document.querySelectorAll('[data-scene]').forEach(button => button.classList.toggle('active', button.dataset.scene === (state.overlay === 'create' ? 'create' : state.timeline ? 'timeline' : 'explore')));
}

function render() { renderMemories(); renderCamera(); renderTimeline(); }

function focusDay() {
  clearTimeout(cameraTimer);
  cameraTimer = setTimeout(() => {
    const memories = shownMemories();
    if (!state.timeline || !memories.length) return;
    const x = memories.reduce((sum, item) => sum + item.x, 0) / memories.length;
    const y = memories.reduce((sum, item) => sum + item.y, 0) / memories.length;
    state.tx = (500 - x) * state.zoom;
    state.ty = (650 - y) * state.zoom - 55;
    renderCamera();
  }, 85);
}

function selectDate(value) {
  if (!isCalendarDate(value)) return;
  state.date = clampDate(value);
  render();
  focusDay();
}

function timelineMode(active) {
  closeSheet();
  clearTimeout(cameraTimer);
  state.timeline = active;
  state.zoom = 1;
  if (!active) { state.tx = 0; state.ty = 0; }
  render();
  if (active) { focusDay(); $('#ruler').focus({ preventScroll: true }); }
}

function zoomBy(amount) {
  clearTimeout(cameraTimer);
  const next = Math.max(.62, Math.min(1.6, Number((state.zoom + amount).toFixed(2))));
  // Preserve the world point at the viewport centre when scaling.
  state.tx *= next / state.zoom;
  state.ty *= next / state.zoom;
  state.zoom = next;
  renderMemories(); renderCamera();
}

function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4200);
}

function sheet(title, content, kind) {
  if ($('#overlay-layer').hidden) opener = document.activeElement;
  state.overlay = kind;
  $('#overlay-layer').innerHTML = `<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="sheet-handle" aria-hidden="true"></div><header class="sheet-header"><h2 id="sheet-title" tabindex="-1">${e(title)}</h2><button class="soft-button icon-button" data-dismiss aria-label="Close ${e(title)}">${icon('close')}</button></header>${content}</section>`;
  $('#overlay-layer').hidden = false;
  renderTimeline();
  $('#sheet-title').focus({ preventScroll: true });
}

function closeSheet() {
  if ($('#overlay-layer').hidden) return;
  $('#overlay-layer').hidden = true;
  $('#overlay-layer').innerHTML = '';
  state.overlay = null;
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  opener = null;
  renderTimeline();
}

function openMemory(id) {
  const memory = allMemories().find(item => item.id === id);
  if (!memory) return;
  sheet(memory.title, `${memory.image ? `<img class="detail-photo" src="${e(memory.image)}" alt="${e(memory.alt)}" />` : '<div class="eyebrow">A LITTLE NOTE TO REMEMBER</div>'}<div class="detail-meta">${icon('pin')}<span>${e(memory.placeName || 'A place on your map')}</span><span>·</span><span>${e(formatDate(memory.experiencedOn))}</span></div><p class="detail-description">${e(memory.description)}</p><div class="contributor"><span class="mini-avatar">J</span><span>Kept by you</span><span class="privacy-chip">${memory.id.startsWith('local-') ? 'On this browser' : 'Sample memory'}</span></div>`, 'detail');
}

function openMapSelector() {
  sheet('A world of memories', `<p class="sheet-description">Different maps. Familiar faces.</p>${maps.map(map => `<button class="map-option" data-map="${map.id}"><span class="mini-avatar" style="background:${map.color}">${map.initial}</span><span class="option-copy"><span>${e(map.name)}</span><small>${e(map.subtitle)}</small></span>${state.mapId === map.id ? `<span class="option-check">${icon('check')}</span>` : ''}</button>`).join('')}<p class="form-footnote">These collections are sample maps, all on this browser.</p>`, 'maps');
}

function openProfile() {
  sheet('Your little corner', `<div class="profile-card"><span class="mini-avatar">J</span><div><h3>Jamie</h3><p>A collector of little moments.</p></div></div><div class="info-block"><h3>Just for this prototype</h3><p>Jamie and these memories are fictional. New notes stay in this browser. The map is an illustration; shared collections are samples.</p></div><div class="info-block"><h3>Your memories, on your terms</h3><p>The product is designed around private memories and intentional sharing. Accounts and sharing controls are still to come.</p></div><button class="save-button" data-list>${icon('map')}Explore your memories</button>`, 'profile');
}

function openList() {
  const memories = shownMemories().sort((a, b) => b.experiencedOn.localeCompare(a.experiencedOn));
  sheet('Little moments, kept', `<p class="sheet-description">${state.timeline ? e(formatDate(state.date)) : 'A few pieces of your world. Pick one to revisit.'}</p>${memories.length ? memories.map(memory => `<button class="memory-list-item" data-detail="${e(memory.id)}">${memory.image ? `<img class="list-thumb" src="${e(memory.image)}" alt="" />` : '<span class="list-thumb">✳</span>'}<span class="option-copy"><span>${e(memory.title)}</span><small>${e(formatDate(memory.experiencedOn))}</small></span></button>`).join('') : '<div class="info-block"><h3>A quiet little day.</h3><p>No memories were recorded on this date. Try another day or keep a new moment.</p></div>'}`, 'list');
}

function openCreate() {
  const date = state.timeline ? state.date : clampDate(localToday());
  sheet('Keep a little moment', `<p class="sheet-description">It doesn’t have to be extraordinary.<br />Just something you’d like to come back to.</p><form id="memory-form"><label class="form-field">Give it a name<input name="title" required maxlength="80" placeholder="The kind of afternoon I’ll miss" autocomplete="off" /></label><label class="form-field">What do you want to remember?<textarea name="description" required maxlength="2000" placeholder="The people, the place, the little details…"></textarea></label><label class="form-field">When it happened<input type="date" name="experiencedOn" required value="${date}" min="${MIN_DATE}" max="${MAX_DATE}" /></label><div class="info-block"><h3>A note, right here</h3><p>This moment will appear at the centre of your map. Saved only in this browser, with its original date.</p></div><button class="save-button" type="submit">${icon('spark')}Keep this moment</button><p class="form-footnote">A private note · no upload or live location</p></form>`, 'create');
}

function openReset() {
  sheet('A fresh little start?', `<p class="sheet-description">This removes the ${state.notes.length} ${state.notes.length === 1 ? 'note' : 'notes'} you’ve added in this browser and brings back the starting view. The sample memories stay.</p><button class="save-button" data-confirm-reset>Reset prototype</button><button class="text-button" data-dismiss>Keep exploring</button>`, 'reset');
}

$('#memories').addEventListener('click', event => {
  const target = event.target.closest('[data-memory]');
  if (!target || suppressMapClick) return;
  if (state.zoom < .72) { state.zoom = 1; renderMemories(); renderCamera(); return; }
  openMemory(target.dataset.memory);
});
$('#map-selector').addEventListener('click', openMapSelector);
$('#profile-button').addEventListener('click', openProfile);
$('#memory-list').addEventListener('click', openList);
$('#create-button').addEventListener('click', openCreate);
$('#timeline-toggle').addEventListener('click', () => timelineMode(true));
$('#timeline-close').addEventListener('click', () => { timelineMode(false); $('#timeline-toggle').focus(); });
$('#previous-day').addEventListener('click', () => selectDate(shiftDay(state.date, -1)));
$('#next-day').addEventListener('click', () => selectDate(shiftDay(state.date, 1)));
$('#date-jump').addEventListener('change', event => selectDate(event.target.value));
$('#zoom-in').addEventListener('click', () => zoomBy(.15));
$('#zoom-out').addEventListener('click', () => zoomBy(-.15));
$('#recenter').addEventListener('click', () => {
  clearTimeout(cameraTimer);
  state.tx = 0; state.ty = 0; state.zoom = 1;
  renderMemories(); renderCamera();
});
$('#reset-button').addEventListener('click', openReset);
document.querySelectorAll('[data-scene]').forEach(button => button.addEventListener('click', () => {
  if (button.dataset.scene === 'create') openCreate();
  else timelineMode(button.dataset.scene === 'timeline');
}));

$('#overlay-layer').addEventListener('click', event => {
  if (event.target === $('#overlay-layer') || event.target.closest('[data-dismiss]')) { closeSheet(); return; }
  const map = event.target.closest('[data-map]');
  if (map) {
    state.mapId = map.dataset.map;
    $('#map-name').textContent = maps.find(item => item.id === state.mapId).name;
    closeSheet(); state.tx = 0; state.ty = 0; state.zoom = 1; render();
    if (state.timeline) focusDay();
  }
  const detail = event.target.closest('[data-detail]');
  if (detail) openMemory(detail.dataset.detail);
  if (event.target.closest('[data-list]')) openList();
  if (event.target.closest('[data-confirm-reset]')) {
    let cleared = true;
    try { storage.removeItem(STORAGE_KEY); } catch { cleared = false; }
    state.notes = []; state.mapId = 'personal'; state.date = DEMO_DATE;
    $('#map-name').textContent = 'Your map';
    timelineMode(false);
    toast(cleared ? 'A fresh start. Your sample memories are right here.' : 'View reset. Browser storage couldn’t be cleared; saved notes may return on reload.');
  }
});

$('#overlay-layer').addEventListener('submit', event => {
  if (event.target.id !== 'memory-form') return;
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  const title = String(data.get('title')).trim();
  const description = String(data.get('description')).trim();
  if (!title || !description) { toast('Give your moment a name and a few words.'); return; }
  const experiencedOn = String(data.get('experiencedOn'));
  if (!isCalendarDate(experiencedOn) || experiencedOn < MIN_DATE || experiencedOn > MAX_DATE) return;
  const note = { id: `local-${crypto.randomUUID()}`, type: 'note', title, description, experiencedOn, createdAt: new Date().toISOString(), creator: 'You', visibility: 'private', placeName: 'A place on your map', maps: [state.mapId], x: 500 - state.tx / state.zoom, y: 650 - state.ty / state.zoom, rotation: (state.notes.length % 3 - 1) * 4 };
  state.notes.push(note);
  const persisted = saveNotes(storage, state.notes);
  // Retain current camera so the newly created note stays at the viewport centre.
  closeSheet(); clearTimeout(cameraTimer); state.timeline = false; render();
  toast(persisted ? 'A little moment, kept. Saved on this browser.' : 'Kept for now. Browser storage is unavailable, so this note won’t survive a reload.');
});

document.addEventListener('keydown', event => {
  if (!$('#overlay-layer').hidden) {
    if (event.key === 'Escape') { event.preventDefault(); closeSheet(); return; }
    if (event.key === 'Tab') {
      const focusable = [...$('#overlay-layer').querySelectorAll('button:not(:disabled),input,textarea,[tabindex="0"]')];
      const first = focusable[0]; const last = focusable.at(-1);
      const atTitle = document.activeElement === $('#sheet-title');
      if (event.shiftKey && (document.activeElement === first || atTitle)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    return;
  }
  if (state.timeline && !['INPUT', 'TEXTAREA'].includes(event.target.tagName) && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault(); selectDate(shiftDay(state.date, event.key === 'ArrowLeft' ? -1 : 1));
  }
  if (event.key === 'Escape' && state.timeline) { timelineMode(false); $('#timeline-toggle').focus(); }
});

// Pointer gestures use screen-local CSS pixels, accounting for the scaled hardware.
const screenScale = () => $('#screen').getBoundingClientRect().width / 390;
let pan = null;
$('#map-viewport').addEventListener('pointerdown', event => {
  if (event.button !== 0 || event.target.closest('button')) return;
  clearTimeout(cameraTimer);
  pan = { id: event.pointerId, x: event.clientX, y: event.clientY, tx: state.tx, ty: state.ty, moved: false };
  $('#map-viewport').setPointerCapture(event.pointerId);
  $('#map-world').classList.add('dragging');
});
$('#map-viewport').addEventListener('pointermove', event => {
  if (!pan || event.pointerId !== pan.id) return;
  const dx = (event.clientX - pan.x) / screenScale(); const dy = (event.clientY - pan.y) / screenScale();
  pan.moved ||= Math.abs(dx) + Math.abs(dy) > 5;
  const maxX = Math.max(0, 500 * state.zoom - 195); const maxY = Math.max(0, 650 * state.zoom - 422);
  state.tx = Math.max(-maxX, Math.min(maxX, pan.tx + dx));
  state.ty = Math.max(-maxY, Math.min(maxY, pan.ty + dy));
  renderCamera();
});
function finishPan() {
  if (!pan) return;
  suppressMapClick = pan.moved; pan = null;
  $('#map-world').classList.remove('dragging');
  setTimeout(() => { suppressMapClick = false; }, 0);
}
$('#map-viewport').addEventListener('pointerup', finishPan);
$('#map-viewport').addEventListener('pointercancel', finishPan);
$('#map-viewport').addEventListener('lostpointercapture', finishPan);
$('#map-viewport').addEventListener('wheel', event => { event.preventDefault(); zoomBy(event.deltaY > 0 ? -.06 : .06); }, { passive: false });

let scrub = null;
$('#ruler').addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  scrub = { id: event.pointerId, x: event.clientX, date: state.date };
  $('#ruler').setPointerCapture(event.pointerId);
});
$('#ruler').addEventListener('pointermove', event => {
  if (!scrub || event.pointerId !== scrub.id) return;
  const distance = (event.clientX - scrub.x) / screenScale();
  const steps = -Math.round(distance / 24);
  const next = clampDate(shiftDay(scrub.date, steps));
  if (next !== state.date) selectDate(next);
  $('#ruler-strip').style.transform = `translateX(calc(-50% + ${distance + steps * 24}px))`;
});
function finishScrub() { scrub = null; $('#ruler-strip').style.transform = 'translateX(-50%)'; }
$('#ruler').addEventListener('pointerup', finishScrub);
$('#ruler').addEventListener('pointercancel', finishScrub);
$('#ruler').addEventListener('lostpointercapture', finishScrub);

$('#screen').addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') return;
  const bounds = $('#screen').getBoundingClientRect();
  $('#screen').classList.add('cursor-inside');
  $('#touch-cursor').style.transform = `translate(${(event.clientX - bounds.left) / screenScale()}px,${(event.clientY - bounds.top) / screenScale()}px)`;
});
$('#screen').addEventListener('pointerleave', () => $('#screen').classList.remove('cursor-inside'));
$('#screen').addEventListener('pointerdown', () => $('#touch-cursor').classList.add('pressed'));
window.addEventListener('pointerup', () => $('#touch-cursor').classList.remove('pressed'));
window.addEventListener('pointercancel', () => $('#touch-cursor').classList.remove('pressed'));

function fitPhone() {
  const narrow = window.innerWidth <= 700;
  const availableHeight = Math.max(narrow ? 420 : 510, window.innerHeight - (narrow ? 190 : 260));
  const width = Math.min(narrow ? window.innerWidth - 42 : $('.device-area').clientWidth, 414);
  const scale = Math.min(1, availableHeight / 868, width / 414);
  $('#phone').style.transform = `scale(${scale})`;
  $('#phone-fit').style.width = `${414 * scale}px`;
  $('#phone-fit').style.height = `${868 * scale}px`;
}
window.addEventListener('resize', fitPhone);
fitPhone(); render();
if (loaded.error) toast('Some saved notes couldn’t be loaded. The sample memories are still here.');
