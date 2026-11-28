import { isCalendarDate, localToday, formatDate } from './model.js';

const DAY = 86_400_000;
export const DAY_SPACING = 34;
const dateNumber = value => Date.parse(`${value}T12:00:00Z`);

/** Dates are experience dates, never upload timestamps. Undated records remain in All. */
export function memoriesOnDay(memories, date) {
  return date === null ? [...memories] : memories.filter(memory => memory.experienceDate === date);
}

/** A bounded-width gap records real elapsed days without thousands of empty stops. */
export function buildTimeline(memories) {
  const counts = new Map();
  for (const memory of memories) {
    if (!isCalendarDate(memory.experienceDate)) continue;
    counts.set(memory.experienceDate, (counts.get(memory.experienceDate) || 0) + 1);
  }
  const dates = [...counts.keys()].sort();
  const stops = [];
  const gaps = [];
  let x = 0;
  for (let index = 0; index < dates.length; index++) {
    if (index) {
      const emptyDays = Math.round((dateNumber(dates[index]) - dateNumber(dates[index - 1])) / DAY) - 1;
      if (emptyDays > 0) {
        const width = Math.min(90, 44 + Math.log2(emptyDays + 1) * 6);
        gaps.push({ x: x + DAY_SPACING / 2 + width / 2, width, days: emptyDays,
          after: dates[index - 1], before: dates[index] });
        x += width;
      }
      x += DAY_SPACING;
    }
    stops.push({ date: dates[index], count: counts.get(dates[index]), x });
  }
  if (stops.length) x += 48;
  stops.push({ date: null, count: memories.length, x });
  return { stops, gaps, width: x };
}

export function nearestTimelineStop(stops, position) {
  let closest = 0;
  let distance = Infinity;
  for (let index = 0; index < stops.length; index++) {
    const next = Math.abs(stops[index].x - position);
    if (next < distance) { distance = next; closest = index; }
  }
  return closest;
}

export function nearestDateStop(stops, date) {
  if (!isCalendarDate(date)) return stops.length - 1;
  const number = dateNumber(date);
  let closest = stops.length - 1;
  let distance = Infinity;
  for (let index = 0; index < stops.length; index++) {
    if (stops[index].date === null) continue;
    const next = Math.abs(dateNumber(stops[index].date) - number);
    if (next < distance) { distance = next; closest = index; }
  }
  return closest;
}

export function timelineDateLabel(date, today = localToday()) {
  if (date === null) return 'All';
  if (date === today) return 'Today';
  return formatDate(date, { day: 'numeric', month: 'short', ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) });
}

/** Continuous presentation time; filtering still uses the nearest exact day. */
export function timelineScrubState({ stops }, position, today = localToday()) {
  const last = stops.length - 1;
  if (last < 1 || position >= stops[last].x) return { date: null, phase: 0 };
  const bounded = Math.max(stops[0].x, position);
  let before = 0;
  while (before + 1 < stops.length && stops[before + 1].x <= bounded) before++;
  const after = Math.min(last, before + 1);
  const start = stops[before];
  const end = stops[after];
  const amount = end.x === start.x ? 0 : (bounded - start.x) / (end.x - start.x);
  const startTime = dateNumber(start.date || today);
  const endTime = dateNumber(end.date || today);
  return { date: startTime + (endTime - startTime) * amount, phase: before - last + amount };
}
