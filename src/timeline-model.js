import { isCalendarDate, localToday, formatDate, MIN_DATE, MAX_DATE } from './model.js';

const DAY = 86_400_000;
export const DAY_SPACING = 22;
const dateNumber = value => Date.parse(`${value}T12:00:00Z`);
const supportedDate = value => isCalendarDate(value) && value >= MIN_DATE && value <= MAX_DATE;

/** Dates are experience dates, never upload timestamps. Undated records remain in All. */
export function memoriesOnDay(memories, date) {
  return date === null ? [...memories] : memories.filter(memory => memory.experienceDate === date);
}

/** Every calendar day has a stop, including days represented only by location history. */
export function buildTimeline(memories, { startDate, endDate } = {}) {
  if ((startDate !== undefined || endDate !== undefined) && (!supportedDate(startDate) || !supportedDate(endDate))) {
    throw new TypeError(`Timeline range needs calendar dates from ${MIN_DATE} through ${MAX_DATE}`);
  }
  if (startDate > endDate) throw new RangeError('Timeline start date must not follow its end date');
  const counts = new Map();
  for (const memory of memories) {
    if (!supportedDate(memory.experienceDate)) continue;
    counts.set(memory.experienceDate, (counts.get(memory.experienceDate) || 0) + 1);
  }
  const dates = [...counts.keys()].sort();
  const first = [startDate, dates[0]].filter(Boolean).sort()[0];
  const last = [endDate, dates.at(-1)].filter(Boolean).sort().at(-1);
  const stops = [];
  let x = 0;
  if (first && last) {
    const from = dateNumber(first);
    const through = dateNumber(last);
    for (let time = from; time <= through; time += DAY) {
      const date = new Date(time);
      const calendar = date.toISOString().slice(0, 10);
      x = stops.length * DAY_SPACING;
      stops.push({ date: calendar, count: counts.get(calendar) || 0, x, weekStart: date.getUTCDay() === 1 });
    }
  }
  // All sits one day-step past the last day, on the same mark grid, so the
  // spacing either side of the All dot matches the rest of the ruler.
  if (stops.length) x += DAY_SPACING;
  stops.push({ date: null, count: memories.length, x });
  return { stops, width: x };
}

export function nearestTimelineStop(stops, position) {
  if (stops.length < 2) return 0;
  const last = stops.length - 1;
  if (position > (stops[last].x + stops[last - 1].x) / 2) return last;
  return Math.max(0, Math.min(last - 1, Math.round(position / DAY_SPACING)));
}

export function nearestDateStop(stops, date) {
  if (!isCalendarDate(date)) return stops.length - 1;
  if (stops.length < 2) return 0;
  return Math.max(0, Math.min(stops.length - 2, Math.round((dateNumber(date) - dateNumber(stops[0].date)) / DAY)));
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
  const before = Math.min(last - 1, Math.floor(bounded / DAY_SPACING));
  const after = Math.min(last, before + 1);
  const start = stops[before];
  const end = stops[after];
  const amount = end.x === start.x ? 0 : (bounded - start.x) / (end.x - start.x);
  const startTime = dateNumber(start.date || today);
  const endTime = dateNumber(end.date || today);
  return { date: startTime + (endTime - startTime) * amount, phase: before - last + amount };
}

/** Month jumps preserve the day where possible and clamp to available history. */
export function timelineMonthTargets(stops, date) {
  const days = stops.filter(stop => stop.date);
  if (!days.length) return { previous: null, next: null };
  const first = days[0].date, last = days.at(-1).date, anchor = date || last;
  const jump = delta => {
    const value = new Date(`${anchor}T12:00:00Z`), day = value.getUTCDate();
    value.setUTCDate(1); value.setUTCMonth(value.getUTCMonth() + delta);
    const end = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 0)).getUTCDate();
    value.setUTCDate(Math.min(day, end));
    const target = value.toISOString().slice(0, 10);
    return target < first ? first : target > last ? last : target;
  };
  return { previous: anchor.slice(0, 7) > first.slice(0, 7) ? jump(-1) : null,
    next: date && anchor.slice(0, 7) < last.slice(0, 7) ? jump(1) : null };
}
