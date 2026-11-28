import { isCalendarDate, shiftDay } from './model.js';
import { distanceMeters } from './location-model.js';

const utcDay = timestamp => new Date(timestamp).toISOString().slice(0, 10);
const validPoint = point => Number.isFinite(point?.longitude) && Number.isFinite(point?.latitude);
const dayEpoch = day => Date.parse(`${day}T12:00:00Z`);

/**
 * Assign explicitly fictional dates to the initial demo collection, using real
 * stops in the fictional route. This never edits the gallery or capture metadata.
 * City-precision records keep their approximate location; a nearby stop supplies
 * scenario time only, not proof of the photograph's exact location.
 */
export function arrangeDemoMemories(memories, history) {
  if (!Array.isArray(memories)) throw new TypeError('Expected demo memories');
  const samples = (history?.samples || []).filter(sample =>
    Number.isFinite(sample.timestamp) && validPoint(sample))
    .slice().sort((a, b) => a.timestamp - b.timestamp);
  if (!samples.length) throw new TypeError('Expected dated location history');
  const lastDay = isCalendarDate(history.endDate) ? history.endDate : utcDay(samples.at(-1).timestamp);

  return memories.map(memory => {
    if (!validPoint(memory.location)) throw new TypeError(`Missing location for ${memory.id}`);
    const cityOnly = memory.locationPrecision === 'city';
    const distances = samples.map(sample => ({ sample, distance: distanceMeters(memory.location, sample) }));
    const nearest = Math.min(...distances.map(entry => entry.distance));
    // Exact place records must actually occur in the fixture. Unknown building
    // coordinates must not silently acquire another venue's precise location.
    const candidates = distances.filter(entry => cityOnly
      ? entry.distance <= nearest + 1 && entry.distance < 50_000
      : entry.distance < 1).map(entry => entry.sample);
    if (!candidates.length) throw new RangeError(`No matching demo visit for ${memory.id}`);

    const sourceExperienceDate = Object.hasOwn(memory, 'sourceExperienceDate')
      ? memory.sourceExperienceDate : memory.experienceDate ?? null;
    const sourceDateSource = Object.hasOwn(memory, 'sourceDateSource')
      ? memory.sourceDateSource : memory.dateSource ?? 'unknown';
    let preferredDay = memory.provenance === 'demo' && isCalendarDate(sourceExperienceDate)
      ? sourceExperienceDate : null;
    if (memory.placeId === 'stc-waterloo') preferredDay = lastDay;
    if (memory.placeId === 'kinton-ramen-waterloo') preferredDay = shiftDay(lastDay, -1);

    const exactDay = preferredDay && candidates.filter(sample => utcDay(sample.timestamp) === preferredDay);
    const selected = exactDay?.length ? exactDay[0] : preferredDay
      ? candidates.reduce((closest, sample) =>
        Math.abs(sample.timestamp - dayEpoch(preferredDay)) < Math.abs(closest.timestamp - dayEpoch(preferredDay))
          ? sample : closest)
      : candidates[0];
    return {
      ...memory,
      location: { ...memory.location },
      experienceDate: utcDay(selected.timestamp),
      dateSource: 'demo',
      demoTimestamp: selected.timestamp,
      sourceExperienceDate,
      sourceDateSource,
    };
  });
}
