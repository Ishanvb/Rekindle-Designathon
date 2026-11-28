export const STORAGE_KEY = 'rekindle.prototype.notes.v1';
export const DEMO_DATE = '2026-11-28';
export const MIN_DATE = '1900-01-01';
export const MAX_DATE = '2100-12-31';

export const maps = [
  { id: 'personal', name: 'Your map', initial: 'J', subtitle: 'Your own little world', color: '#cfae93' },
  { id: 'roommates', name: 'Our Waterloo', initial: 'W', subtitle: 'A place we made our own · sample group', color: '#9ba992' },
  { id: 'friend', name: 'Maya’s map', initial: 'M', subtitle: 'A different perspective · sample friend', color: '#b4a7c4' },
];

export const fixtures = [
  { id: 'park', type: 'photo', title: 'The long way home', description: 'We took the long way, just because. No plans, no rush. I wish I could bottle how the light felt that afternoon.', placeName: 'Waterloo Park', experiencedOn: '2026-11-28', createdAt: '2026-11-28T18:10:00Z', creator: 'You', maps: ['personal', 'roommates'], visibility: 'private', x: 402, y: 508, rotation: -9, image: 'assets/park.jpg', alt: 'Warm afternoon light falling through a quiet forest' },
  { id: 'coffee', type: 'photo', title: 'Our usual, please', description: 'One coffee turned into three hours. The table by the window is starting to feel like ours.', placeName: 'A little café, Uptown', experiencedOn: '2026-11-27', createdAt: '2026-11-28T14:20:00Z', creator: 'You', maps: ['personal', 'roommates'], visibility: 'private', x: 588, y: 706, rotation: 8, image: 'assets/coffee.jpg', alt: 'A warm café interior with wooden tables and hanging lights' },
  { id: 'night', type: 'photo', title: 'No reason to go home yet', description: 'The city was quiet, but we still had so much to say. Walked until our hands went cold.', placeName: 'Uptown after dark', experiencedOn: '2026-11-25', createdAt: '2026-11-26T03:00:00Z', creator: 'You', maps: ['personal', 'friend'], visibility: 'private', x: 418, y: 846, rotation: -5, image: 'assets/evening.jpg', alt: 'A city street at night reflecting blue and purple lights' },
  { id: 'friday', type: 'note', title: 'Same bench. Every Friday.', description: 'We used to sit here every Friday. Sometimes for ten minutes, sometimes until the streetlights came on.', placeName: 'Near the park', experiencedOn: '2026-11-27', createdAt: '2026-11-28T15:00:00Z', creator: 'You', maps: ['personal'], visibility: 'private', x: 600, y: 442, rotation: 5 },
  { id: 'home', type: 'note', title: 'Starting to feel like home.', description: 'I knew the way back without checking my phone today. Funny how a place slowly becomes yours.', placeName: 'The walk home', experiencedOn: '2026-11-28', createdAt: '2026-11-28T20:00:00Z', creator: 'You', maps: ['personal', 'roommates'], visibility: 'private', x: 385, y: 728, rotation: -6 },
  { id: 'first', type: 'note', title: 'The beginning of something.', description: 'First week here. Everything feels unfamiliar in the nicest way.', placeName: 'Waterloo, Ontario', experiencedOn: '2026-09-07', createdAt: '2026-09-08T12:00:00Z', creator: 'You', maps: ['personal', 'friend'], visibility: 'private', x: 610, y: 864, rotation: 4 },
];

export function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function shiftDay(value, days) {
  if (!isCalendarDate(value) || !Number.isInteger(days)) throw new TypeError('Expected a calendar date and integer day offset');
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function clampDate(value) {
  return value < MIN_DATE ? MIN_DATE : value > MAX_DATE ? MAX_DATE : value;
}

export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function formatDate(value, options = { month: 'long', day: 'numeric', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-CA', { ...options, timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
}

export function visibleMemories(memories, mapId, date = null) {
  return memories.filter(memory => memory.maps.includes(mapId) && (!date || memory.experiencedOn === date));
}

export function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function validNote(note) {
  return note && typeof note.id === 'string' && note.id.startsWith('local-') && note.type === 'note' &&
    typeof note.title === 'string' && note.title.length <= 80 && typeof note.description === 'string' && note.description.length <= 2000 &&
    isCalendarDate(note.experiencedOn) && note.experiencedOn >= MIN_DATE && note.experiencedOn <= MAX_DATE &&
    typeof note.createdAt === 'string' && Number.isFinite(Date.parse(note.createdAt)) &&
    Number.isFinite(note.x) && Number.isFinite(note.y) && Number.isFinite(note.rotation) &&
    Array.isArray(note.maps) && note.maps.length > 0 && note.maps.every(id => maps.some(map => map.id === id));
}

export function loadNotes(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { notes: [], error: false };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { notes: [], error: true };
    const notes = parsed.filter(validNote).map(note => ({ ...note, creator: 'You', visibility: 'private' }));
    return { notes, error: notes.length !== parsed.length };
  } catch { return { notes: [], error: true }; }
}

export function saveNotes(storage, notes) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(notes)); return true; }
  catch { return false; }
}
