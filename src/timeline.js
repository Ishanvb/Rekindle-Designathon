import { buildTimeline, nearestTimelineStop, nearestDateStop, timelineDateLabel, timelineScrubState, DAY_SPACING } from './timeline-model.js';
import { formatDate } from './model.js';

/** A continuous daily ruler whose own marks grow into the centered selection. */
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
    <span class="sr-only" id="timeline-help">Swipe left for earlier days, right for later. Every day includes location history. Tap the ruler to return to All. Arrow keys change day. End or Enter returns to All. Choose the date above to jump.</span>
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

  const limit = value => Math.max(0, Math.min(model.width, value));
  const current = () => model.stops[selected];
  const scale = () => rail.getBoundingClientRect().width / rail.clientWidth || 1;
  const description = () => {
    const stop = current();
    const content = stop.date && stop.count === 0 ? 'location history, no memories' : `${stop.count} ${stop.count === 1 ? 'memory' : 'memories'}`;
    return `${stop.date ? formatDate(stop.date) : 'All dates'}, ${content}`;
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
    const needed = new Set();
    function retain(key, { x, height, alpha, className, outside = false, all = false }) {
      needed.add(key);
      if (tickElements.has(key)) return;
      const element = document.createElement('span');
      element.className = className;
      element.style.left = `${x}px`;
      tape.append(element);
      tickElements.set(key, { element, x, height, alpha, outside, all, focus: null });
    }
    for (let index = Math.max(0, first); index <= Math.min(model.stops.length - 1, last); index++) {
      const stop = model.stops[index];
      retain(`day:${index}`, { x: stop.x,
        height: stop.date === null ? 20 : stop.count ? Math.min(22, 17 + stop.count) : stop.weekStart ? 17 : 10,
        alpha: stop.date === null ? .79 : .46, all: stop.date === null,
        className: `timeline-tick${stop.date === null ? ' timeline-tick--all' : ''}` });
    }
    // Only the visible ruler neighborhood is mounted, even for decades of history.
    const minorSpacing = DAY_SPACING / 3;
    for (let index = first * 3; index <= last * 3; index++) {
      const x = index * minorSpacing;
      const outside = x < 0 || x > model.width;
      if ((!outside && index % 3 === 0) || Math.abs(x - model.width) < minorSpacing) continue;
      retain(`minor:${index}`, { x, height: 9, alpha: outside ? .15 : .29, outside,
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

  function morphTicks() {
    for (const mark of tickElements.values()) {
      const span = position < mark.x ? mark.leftSpan : mark.rightSpan;
      const proximity = mark.outside ? 0 : Math.max(0, 1 - Math.abs(mark.x - position) / span);
      const focus = proximity * proximity * (3 - 2 * proximity);
      if (mark.focus !== null && Math.abs(mark.focus - focus) < .0001) continue;
      mark.focus = focus;
      // The physical tick carries the selection. Nothing is overlaid or hidden;
      // neighboring marks trade their height and color continuously at the center.
      const height = mark.height + ((mark.all ? 4 : 36) - mark.height) * focus;
      const width = 2.5 + (mark.all ? 1.5 : 1) * focus;
      const red = 245 + ((mark.all ? 255 : 246) - 245) * focus;
      const green = 245 + ((mark.all ? 255 : 184) - 245) * focus;
      const blue = 244 + ((mark.all ? 255 : 67) - 244) * focus;
      const alpha = mark.alpha + (1 - mark.alpha) * focus;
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
    const scrub = timelineScrubState(model, position);
    if (previousScrub?.date === scrub.date && previousScrub?.phase === scrub.phase) return;
    previousScrub = scrub;
    onScrub(scrub);
  }

  function announce() {
    announcement.textContent = description();
    onSettle(current().date);
  }

  function select(index, { notify = true } = {}) {
    index = Math.max(0, Math.min(model.stops.length - 1, index));
    const previous = current()?.date;
    selected = index;
    const stop = current();
    dateLabel.textContent = timelineDateLabel(stop.date);
    dateLabel.setAttribute('aria-label', `${stop.date ? formatDate(stop.date) : 'All memories'}. Choose a date`);
    dateInput.value = stop.date || model.stops.at(-2)?.date || '';
    dateInput.disabled = model.stops.length < 2;
    dateLabel.disabled = dateInput.disabled;
    container.dataset.selection = stop.date || 'all';
    rail.setAttribute('aria-valuenow', String(index));
    rail.setAttribute('aria-valuemax', String(model.stops.length - 1));
    rail.setAttribute('aria-valuetext', description());
    if (notify && previous !== stop.date) onChange(stop.date);
  }

  function cancelMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(wheelTimer);
    wheelTimer = 0;
  }

  function snap(index, { animate = true, notify = true } = {}) {
    cancelMotion();
    index = Math.max(0, Math.min(model.stops.length - 1, index));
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
    pointer.moved ||= Math.abs(event.clientX - pointer.startedX) > 3;
    // Like a horizontal scrubber: dragging left selects older dates; All is its right endpoint.
    updatePosition(pointer.position + (event.clientX - pointer.startedX) / scale());
    event.preventDefault();
  });

  function release(event, cancelled = false) {
    if (!pointer || pointer.id !== event.pointerId) return;
    const gesture = pointer;
    pointer = null;
    if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    container.classList.remove('is-scrubbing');
    if (!gesture.moved && !cancelled) {
      snap(model.stops.length - 1);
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
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : -event.deltaY;
    const unit = event.deltaMode === 1 ? 12 : event.deltaMode === 2 ? 120 : 1;
    updatePosition(position + Math.max(-90, Math.min(90, delta * unit * .55)));
    wheelTimer = setTimeout(() => snap(nearestTimelineStop(model.stops, limit(position))), 110);
  }, { passive: false });

  listen(rail, 'keydown', event => {
    const moves = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 };
    const resetKeys = ['End', 'Escape', 'Enter', ' '];
    if (!(event.key in moves) && event.key !== 'Home' && !resetKeys.includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    snap(event.key === 'Home' ? 0 : resetKeys.includes(event.key) ? model.stops.length - 1 : selected + moves[event.key]);
  });
  listen(rail, 'click', event => {
    // Assistive activation has no pointer sequence; real taps reset on release.
    if (event.detail === 0 && visible) snap(model.stops.length - 1);
  });
  listen(dateLabel, 'click', () => {
    try { dateInput.showPicker(); }
    catch { dateInput.focus({ preventScroll: true }); dateInput.click(); }
  });
  listen(dateInput, 'change', () => {
    if (!dateInput.value) return;
    snap(nearestDateStop(model.stops, dateInput.value));
    rail.focus({ preventScroll: true });
  });
  const resize = new ResizeObserver(paint);
  resize.observe(rail);

  function rebuild(nextMemories = memories, nextRange = range) {
    if (destroyed) return;
    const nextModel = buildTimeline(nextMemories, nextRange);
    const previous = current().date;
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
    dateInput.max = model.stops.at(-2)?.date || '';
    const match = model.stops.findIndex(stop => stop.date === previous);
    selected = match < 0 ? nearestDateStop(model.stops, previous) : match;
    select(selected, { notify: false });
    announcement.textContent = description();
    position = current().x;
    paint();
    if (current().date !== previous) { onChange(current().date); announce(); }
  }

  rebuild();
  return {
    setMemories: values => rebuild(values),
    setRange: (startDate, endDate) => rebuild(memories, { startDate, endDate }),
    reset({ animate = true, notify = true } = {}) {
      snap(model.stops.length - 1, { animate, notify });
      if (!notify) announcement.textContent = description();
    },
    getSelection: () => current().date,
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
      clearTimeout(hideTimer);
      listeners.abort();
      resize.disconnect();
      container.replaceChildren();
    },
  };
}
