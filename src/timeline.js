import { buildTimeline, nearestTimelineStop, nearestDateStop, timelineDateLabel, timelineScrubState, DAY_SPACING } from './timeline-model.js';
import { formatDate } from './model.js';

/**
 * A continuous daily ruler whose own marks grow into the centered selection.
 *
 * All is a state, not a place on the ruler: the ruler rests on the latest day
 * with its centre tick deactivated and the label reading All. Tapping or
 * swiping activates the centre tick (it grows slightly and turns gold) and
 * selects that day. Tapping again deactivates it and returns to All without
 * moving the ruler, so scroll progress is kept.
 */
const TICK_HEIGHT = 10; // uniform day tick
const MINOR_HEIGHT = 7; // uniform between-day tick
const ENVELOPE_PEAK = 26; // height the swell would reach at the centre when active
const ENVELOPE_DECAY = 8; // px: exponential falloff; only the ~3-4 nearest marks rise noticeably
const IDLE_CENTRE = 15; // deactivated centre: the sole slightly larger tick
const ACTIVE_CENTRE = 34; // active centre: large and gold

export function initTimeline(container, { onChange = () => {}, onSettle = () => {}, onScrub = () => {} } = {}) {
  container.classList.add('memory-timeline');
  container.innerHTML = `
    <button class="timeline-date" type="button" aria-label="Choose a memory date">All</button>
    <input class="timeline-date-input" type="date" aria-label="Jump to a memory date" tabindex="-1" />
    <div class="timeline-rail" role="slider" tabindex="0" aria-label="Memory timeline" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="All memories" aria-describedby="timeline-help">
      <div class="timeline-tape" aria-hidden="true"></div>
      <span class="timeline-edge timeline-edge--soft" aria-hidden="true"></span>
      <span class="timeline-edge timeline-edge--strong" aria-hidden="true"></span>
    </div>
    <span class="sr-only" id="timeline-help">Showing all memories until you choose a day. Tap or swipe the ruler to select the centred day; swipe left for earlier days, right for later. Tap again to return to All without losing your place. Arrow keys change day, Enter toggles between the day and All, Escape returns to All. Choose the date above to jump.</span>
    <span class="sr-only timeline-announcement" role="status" aria-live="polite"></span>`;
  const rail = container.querySelector('.timeline-rail');
  const tape = container.querySelector('.timeline-tape');
  const dateLabel = container.querySelector('.timeline-date');
  const dateInput = container.querySelector('.timeline-date-input');
  const announcement = container.querySelector('.timeline-announcement');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const listen = (element, type, listener, options = {}) => element.addEventListener(type, listener, { ...options, signal: listeners.signal });
  let model = buildTimeline([]);
  let selected = 0;
  let position = 0;
  let active = false; // false = All (centre tick deactivated)
  let level = 0; // 0..1 animated activation of the centre tick
  let levelFrame = 0;
  let notified; // last selection reported through onChange
  let frame = 0;
  let wheelTimer = 0;
  let hideTimer = 0;
  let pointer = null;
  let destroyed = false;
  let visible = true;
  let tickElements = new Map();
  let renderedWindow = '';
  let range = {};
  let memories = [];
  let previousScrub = null;

  // The model keeps a trailing All stop; the ruler never scrolls onto it.
  const dayCount = () => model.stops.length - 1;
  const lastDay = () => Math.max(0, dayCount() - 1);
  const maxX = () => (dayCount() > 0 ? model.stops[lastDay()].x : 0);
  const limit = value => Math.max(0, Math.min(maxX(), value));
  const current = () => model.stops[selected];
  const selection = () => (active && dayCount() > 0 ? current().date : null);
  const scale = () => rail.getBoundingClientRect().width / rail.clientWidth || 1;
  const description = () => {
    const date = selection();
    if (date === null) return `All dates, ${model.stops.at(-1).count} ${model.stops.at(-1).count === 1 ? 'memory' : 'memories'}`;
    const stop = current();
    const content = stop.count === 0 ? 'location history, no memories' : `${stop.count} ${stop.count === 1 ? 'memory' : 'memories'}`;
    return `${formatDate(date)}, ${content}`;
  };

  function renderTicks() {
    const margin = rail.clientWidth / 2 + 44;
    // Renew the small edge buffer in four-day chunks, preserving every mark
    // that stays in view instead of rebuilding the tape during a gesture.
    const first = Math.floor((position - margin) / (DAY_SPACING * 4)) * 4;
    const last = Math.ceil((position + margin) / (DAY_SPACING * 4)) * 4;
    const key = `${first}:${last}`;
    if (renderedWindow === key) return;
    renderedWindow = key;
    const end = maxX();
    const needed = new Set();
    function retain(key, { x, height, alpha, className, outside = false }) {
      needed.add(key);
      if (tickElements.has(key)) return;
      const element = document.createElement('span');
      element.className = className;
      element.style.left = `${x}px`;
      tape.append(element);
      tickElements.set(key, { element, x, height, alpha, outside, focus: null });
    }
    for (let index = Math.max(0, first); index <= Math.min(lastDay(), last); index++) {
      const stop = model.stops[index];
      if (stop.date === null) continue; // All has no tick of its own.
      // Every day tick is the same; memory counts don't change its size.
      retain(`day:${index}`, { x: stop.x, height: TICK_HEIGHT, alpha: .46, className: 'timeline-tick' });
    }
    // Only the visible ruler neighborhood is mounted, even for decades of history.
    const minorSpacing = DAY_SPACING / 3;
    for (let index = first * 3; index <= last * 3; index++) {
      const x = index * minorSpacing;
      const outside = x < 0 || x > end;
      if (!outside && index % 3 === 0) continue;
      retain(`minor:${index}`, { x, height: MINOR_HEIGHT, alpha: outside ? .15 : .29, outside,
        className: `timeline-minor${outside ? ' is-outside' : ''}` });
    }
    for (const [key, mark] of tickElements) {
      if (needed.has(key)) continue;
      mark.element.remove();
      tickElements.delete(key);
    }
    const activeMarks = [...tickElements.values()].filter(mark => !mark.outside).sort((a, b) => a.x - b.x);
    for (let index = 0; index < activeMarks.length; index++) {
      const mark = activeMarks[index];
      mark.leftSpan = index ? mark.x - activeMarks[index - 1].x : DAY_SPACING / 3;
      mark.rightSpan = index < activeMarks.length - 1 ? activeMarks[index + 1].x - mark.x : DAY_SPACING / 3;
    }
  }

  // Active: tick heights swell toward the centre (a smooth envelope) and the
  // centre tick is tall and gold. Deactivated (All): every tick is uniform
  // except the centre, which stays the sole slightly larger grey tick.
  function morphTicks() {
    const on = Math.max(0, Math.min(1, level)); // colour/envelope never overshoot
    for (const mark of tickElements.values()) {
      const span = position < mark.x ? mark.leftSpan : mark.rightSpan;
      const proximity = mark.outside ? 0 : Math.max(0, 1 - Math.abs(mark.x - position) / span);
      const centre = proximity * proximity * (3 - 2 * proximity);
      const distance = Math.abs(mark.x - position);
      // Exponential: flat until the last few marks, then a sharp spike into the centre.
      const envelope = mark.outside ? 0 : Math.exp(-distance / ENVELOPE_DECAY) * on;
      const swell = mark.height + (ENVELOPE_PEAK - mark.height) * envelope;
      // `level` may briefly exceed 1 while activating, so the centre balloons.
      const centreHeight = IDLE_CENTRE + (ACTIVE_CENTRE - IDLE_CENTRE) * level;
      const height = swell + (centreHeight - swell) * centre;
      const width = 2.5 + centre * (.5 + level);
      const gold = centre * on;
      const red = 245 + (246 - 245) * gold;
      const green = 245 + (184 - 245) * gold;
      const blue = 244 + (67 - 244) * gold;
      const lift = Math.max(envelope * .5, centre * (.4 + .6 * on));
      const alpha = mark.alpha + (1 - mark.alpha) * lift;
      const key = `${height.toFixed(2)}|${width.toFixed(2)}|${gold.toFixed(3)}|${alpha.toFixed(3)}`;
      if (mark.focus === key) continue;
      mark.focus = key;
      mark.element.style.setProperty('--tick-height', `${height.toFixed(3)}px`);
      mark.element.style.setProperty('--tick-width', `${width.toFixed(3)}px`);
      mark.element.style.setProperty('--tick-color', `rgba(${red.toFixed(2)},${green.toFixed(2)},${blue.toFixed(2)},${alpha.toFixed(4)})`);
    }
  }

  function paint() {
    renderTicks();
    morphTicks();
    tape.style.transform = `translate3d(${rail.clientWidth / 2 - position}px,0,0)`;
    if (!visible || destroyed) return;
    const scrub = active ? timelineScrubState(model, position) : { date: null, phase: 0 };
    if (previousScrub?.date === scrub.date && previousScrub?.phase === scrub.phase) return;
    previousScrub = scrub;
    onScrub(scrub);
  }

  function announce() {
    announcement.textContent = description();
    onSettle(selection());
  }

  function select(index, { notify = true } = {}) {
    selected = Math.max(0, Math.min(lastDay(), index));
    const date = selection();
    dateLabel.textContent = timelineDateLabel(date);
    dateLabel.setAttribute('aria-label', `${date ? formatDate(date) : 'All memories'}. Choose a date`);
    dateInput.value = current()?.date || '';
    dateInput.disabled = dayCount() < 1;
    dateLabel.disabled = dateInput.disabled;
    container.dataset.selection = date || 'all';
    rail.setAttribute('aria-valuenow', String(selected));
    rail.setAttribute('aria-valuemax', String(lastDay()));
    rail.setAttribute('aria-valuetext', description());
    if (notify && notified !== date) { notified = date; onChange(date); }
  }

  // Grow (or relax) the centre tick without moving the ruler.
  function setActive(on, { animate = true } = {}) {
    on = Boolean(on) && dayCount() > 0;
    if (active === on) return;
    active = on;
    previousScrub = null;
    cancelAnimationFrame(levelFrame);
    const target = on ? 1 : 0;
    if (!animate || motion.matches) { level = target; paint(); return; }
    const from = level;
    const started = performance.now();
    // Activating overshoots a little (the centre balloons), then settles.
    const ease = on ? t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2 : t => 1 - (1 - t) ** 3;
    const duration = on ? 380 : 220;
    function step(now) {
      const t = Math.min(1, (now - started) / duration);
      level = from + (target - from) * ease(t);
      paint();
      if (t < 1) levelFrame = requestAnimationFrame(step);
    }
    levelFrame = requestAnimationFrame(step);
    paint();
  }

  function cancelMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(wheelTimer);
    wheelTimer = 0;
  }

  function snap(index, { animate = true, notify = true } = {}) {
    cancelMotion();
    index = Math.max(0, Math.min(lastDay(), index));
    const from = position;
    const target = model.stops[index].x;
    select(index, { notify });
    if (!animate || motion.matches || Math.abs(from - target) < .2) {
      position = target;
      paint();
      if (notify) announce();
      return;
    }
    const started = performance.now();
    function tick(now) {
      const t = Math.min(1, (now - started) / 360);
      // A critically damped settle retains velocity without an elastic wobble.
      const eased = 1 - (1 - t) ** 4;
      position = from + (target - from) * eased;
      paint();
      if (t < 1) frame = requestAnimationFrame(tick);
      else { frame = 0; if (notify) announce(); }
    }
    frame = requestAnimationFrame(tick);
  }

  // Toggle between the centred day and All, keeping the ruler where it is.
  function toggle() {
    cancelMotion();
    setActive(!active);
    if (active) snap(nearestTimelineStop(model.stops, limit(position)));
    else { select(selected); announce(); }
  }

  function updatePosition(value) {
    const bounded = limit(value);
    position = bounded + (value - bounded) * .16;
    paint();
    select(nearestTimelineStop(model.stops, bounded));
  }

  listen(rail, 'pointerdown', event => {
    if (!visible || pointer || (event.pointerType === 'mouse' && event.button !== 0)) return;
    cancelMotion();
    rail.setPointerCapture(event.pointerId);
    rail.focus({ preventScroll: true });
    pointer = { id: event.pointerId, x: event.clientX, startedX: event.clientX, position,
      lastTime: performance.now(), velocity: 0, moved: false };
    container.classList.add('is-scrubbing');
    event.preventDefault();
  });

  listen(rail, 'pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const now = performance.now();
    const delta = (event.clientX - pointer.x) / scale();
    const elapsed = Math.max(8, now - pointer.lastTime);
    pointer.velocity = pointer.velocity * .55 + Math.max(-1.5, Math.min(1.5, delta / elapsed)) * .45;
    pointer.x = event.clientX;
    pointer.lastTime = now;
    if (!pointer.moved && Math.abs(event.clientX - pointer.startedX) > 3) {
      pointer.moved = true;
      setActive(true); // Starting to swipe brings the centre tick alive.
    }
    if (!pointer.moved) return;
    // Like a horizontal scrubber: dragging left selects older dates.
    updatePosition(pointer.position + (event.clientX - pointer.startedX) / scale());
    event.preventDefault();
  });

  function release(event, cancelled = false) {
    if (!pointer || pointer.id !== event.pointerId) return;
    const gesture = pointer;
    pointer = null;
    if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    container.classList.remove('is-scrubbing');
    if (!gesture.moved) {
      if (!cancelled) toggle();
      return;
    }
    const velocity = performance.now() - gesture.lastTime < 90 && !cancelled ? gesture.velocity : 0;
    const projected = limit(position + (motion.matches ? 0 : velocity * 110));
    snap(nearestTimelineStop(model.stops, projected));
  }
  listen(rail, 'pointerup', event => release(event));
  listen(rail, 'pointercancel', event => release(event, true));
  listen(rail, 'lostpointercapture', event => release(event, true));

  listen(rail, 'wheel', event => {
    if (!visible) return;
    event.preventDefault();
    event.stopPropagation();
    cancelMotion();
    setActive(true);
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : -event.deltaY;
    const unit = event.deltaMode === 1 ? 12 : event.deltaMode === 2 ? 120 : 1;
    updatePosition(position + Math.max(-90, Math.min(90, delta * unit * .55)));
    wheelTimer = setTimeout(() => snap(nearestTimelineStop(model.stops, limit(position))), 110);
  }, { passive: false });

  listen(rail, 'keydown', event => {
    const moves = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 };
    const known = event.key in moves || ['Home', 'End', 'Enter', ' ', 'Escape'].includes(event.key);
    if (!known) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Enter' || event.key === ' ') { toggle(); return; }
    if (event.key === 'Escape') { if (active) toggle(); return; }
    // The first key press activates the centred day; later ones move from it.
    const wasActive = active;
    setActive(true);
    if (event.key === 'Home') snap(0);
    else if (event.key === 'End') snap(lastDay());
    else snap(wasActive ? selected + moves[event.key] : selected);
  });
  listen(rail, 'click', event => {
    // Assistive activation has no pointer sequence; real taps toggle on release.
    if (event.detail === 0 && visible) toggle();
  });
  listen(dateLabel, 'click', () => {
    try { dateInput.showPicker(); }
    catch { dateInput.focus({ preventScroll: true }); dateInput.click(); }
  });
  listen(dateInput, 'change', () => {
    if (!dateInput.value) return;
    setActive(true);
    snap(nearestDateStop(model.stops, dateInput.value));
    rail.focus({ preventScroll: true });
  });
  const resize = new ResizeObserver(paint);
  resize.observe(rail);

  function rebuild(nextMemories = memories, nextRange = range) {
    if (destroyed) return;
    const nextModel = buildTimeline(nextMemories, nextRange);
    const previousDate = model.stops.length > 1 ? current()?.date : null;
    const previousSelection = selection();
    cancelMotion();
    const captured = pointer?.id;
    pointer = null;
    if (captured !== undefined && rail.hasPointerCapture(captured)) rail.releasePointerCapture(captured);
    container.classList.remove('is-scrubbing');
    memories = [...nextMemories];
    range = { ...nextRange };
    model = nextModel;
    tape.replaceChildren();
    tickElements.clear();
    renderedWindow = '';
    previousScrub = null;
    dateInput.min = model.stops[0]?.date || '';
    dateInput.max = model.stops[lastDay()]?.date || '';
    if (dayCount() < 1) { active = false; level = 0; }
    // Keep the ruler on the same day; a fresh ruler rests on the latest day.
    selected = previousDate ? nearestDateStop(model.stops, previousDate) : lastDay();
    selected = Math.min(selected, lastDay());
    select(selected, { notify: false });
    announcement.textContent = description();
    position = model.stops[selected].x;
    paint();
    const now = selection();
    if (now !== previousSelection) { notified = now; onChange(now); announce(); }
    else notified = now;
  }

  rebuild();
  return {
    setMemories: values => rebuild(values),
    setRange: (startDate, endDate) => rebuild(memories, { startDate, endDate }),
    /** Return to All. The ruler keeps its place unless `latest` is requested. */
    reset({ animate = true, notify = true, latest = false } = {}) {
      setActive(false, { animate });
      if (latest) snap(lastDay(), { animate, notify });
      else { select(selected, { notify }); if (notify) announce(); }
      if (!notify) announcement.textContent = description();
    },
    getSelection: () => selection(),
    setVisible(value) {
      visible = Boolean(value);
      previousScrub = null;
      clearTimeout(hideTimer);
      container.inert = !visible;
      if (visible) { container.hidden = false; container.classList.remove('is-hidden'); paint(); }
      else {
        cancelMotion();
        const captured = pointer?.id;
        pointer = null;
        if (captured !== undefined && rail.hasPointerCapture(captured)) rail.releasePointerCapture(captured);
        position = current().x;
        container.classList.remove('is-scrubbing');
        container.classList.add('is-hidden');
        hideTimer = setTimeout(() => { if (!visible) container.hidden = true; }, motion.matches ? 0 : 180);
      }
    },
    destroy() {
      destroyed = true;
      cancelMotion();
      cancelAnimationFrame(levelFrame);
      clearTimeout(hideTimer);
      listeners.abort();
      resize.disconnect();
      container.replaceChildren();
    },
  };
}
