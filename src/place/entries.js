import { isCalendarDate } from '../model.js';
import { PLACE_ENTRIES } from './fixtures.js';

const TYPE_TITLES = { photo: 'Photo', video: 'Video', note: 'Note', audio: 'Voice memo' };

/**
 * One map memory (from memory-layer.js getMemories()) as a place-sheet entry.
 * Uses only what the memory already carries: its own date, title/text/alt,
 * image and provenance. Nothing is invented; demo fixtures stay marked demo.
 */
export function entryFromMemory(memory) {
  const image = memory.type === 'photo' ? memory.src || memory.thumbnail
    : memory.type === 'video' ? memory.thumbnail : null;
  const firstLine = typeof memory.text === 'string' ? memory.text.trim().split('\n')[0] : '';
  return {
    id: memory.id,
    memoryId: memory.id,
    type: memory.type,
    experiencedOn: isCalendarDate(memory.experienceDate) ? memory.experienceDate : null,
    title: memory.title || firstLine || memory.alt || TYPE_TITLES[memory.type] || 'Memory',
    annotation: memory.type === 'note' ? memory.text : memory.type === 'audio' ? memory.transcript : memory.alt,
    ...(image ? { photo: { src: image, alt: memory.alt || '' } } : {}),
    ...(memory.type === 'audio' && memory.src ? { audio: { src: memory.src, duration: memory.duration } } : {}),
    demo: memory.provenance === 'demo',
  };
}

/**
 * Entries for a place: the user's hand-written fixtures where they exist
 * (STC), otherwise every personal map memory pinned to that place.
 */
export function entriesForPlace(placeId, memories = []) {
  if (PLACE_ENTRIES[placeId]) return PLACE_ENTRIES[placeId];
  return memories
    .filter(memory => memory?.placeId === placeId && (memory.scope || 'personal') === 'personal')
    .map(entryFromMemory);
}
