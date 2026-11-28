import { buildTimeline, nearestTimelineStop, nearestDateStop, timelineDateLabel, timelineScrubState, DAY_SPACING } from './timeline-model.js';
import { formatDate } from './model.js';

/** A continuous daily ruler and a fixed cursor. Camera work is deferred until settling. */
export function initTimeline(container, { onChange = () => {}, onSettle = () => {}, onScrub = () => {} } = {}) {
  container.classList.add('memory-timeline');
  container.innerHTML = `
    <button class="timeline-reset" type="button" hidden><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.141 8.737c4.283-4.561 11.548-4.289 15.346.745a10 10 0 0 1 1.985 5.272c.03.405.082.872-.066 1.269-.437 1.178-2.068 1.317-2.701.234-.251-.428-.19-.884-.231-1.361l-.076-.59a7 7 0 0 0-1.054-2.661c-2.553-3.862-8.206-4.232-11.189-.659l2.863-.505c1.701-.222 2.429 1.945 1.02 2.771a1.5 1.5 0 0 1-.499.183L4.63 14.477a1.54 1.54 0 0 1-1.12-.248c-.328-.234-.529-.581-.617-.968L1.851 7.352l-.023-.27c.005-1.26 1.497-1.948 2.462-1.142.279.233.437.54.515.891Z"/></svg>Go back to All</button>
    <button class="timeline-date" type="button" aria-label="Choose a memory date">All</button>
    <input class="timeline-date-input" type="date" aria-label="Jump to a memory date" tabindex="-1" />
    <div class="timeline-rail" role="slider" tabindex="0" aria-label="Memory timeline" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="All memories" aria-describedby="timeline-help">
      <div class="timeline-tape" aria-hidden="true"></div>
      <span class="timeline-cursor" aria-hidden="true"></span>
      <span class="timeline-edge timeline-edge--soft" aria-hidden="true"></span>
      <span class="timeline-edge timeline-edge--strong" aria-hidden="true"></span>
    </div>
    <span class="sr-only" id="timeline-help">Swipe left for earlier days, right for later. Every day includes location history. Arrow keys change day. End returns to All. Choose the date above to jump.</span>
    <span class="sr-only timeline-announcement" role="status" aria-live="polite"></span>`;
  const rail = container.querySelector('.timeline-rail');
  const tape = container.querySelector('.timeline-tape');
  const dateLabel = container.querySelector('.timeline-date');
  const dateInput = container.querySelector('.timeline-date-input');
  const resetButton = container.querySelector('.timeline-reset');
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
  // Official MingCute Core Filled back-2.svg above, Apache-2.0 (local icon LICENSE).
  // https://github.com/mingcute-design/mingcute-icons/blob/9dc7d3ad074fb16477096a6a8109a6467d0e2fe3/packages/svg/core-filled/back-2.svg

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
    const first = Math.floor((position - margin) / DAY_SPACING);
    const last = Math.ceil((position + margin) / DAY_SPACING);
    const key = `${first}:${last}`;
    if (renderedWindow === key) return;
    renderedWindow = key;
    tape.replaceChildren();
    tickElements = new Map();
    for (let index = Math.max(0, first); index <= Math.min(model.stops.length - 1, last); index++) {
      const stop = model.stops[index];
      const tick = document.createElement('span');
      tick.className = `timeline-tick${stop.date === null ? ' timeline-tick--all' : ''}${index === selected ? ' is-current' : ''}`;
      tick.style.left = `${stop.x}px`;
      tick.style.setProperty('--tick-height', `${stop.count ? Math.min(22, 17 + stop.count) : stop.weekStart ? 17 : 10}px`);
      tape.append(tick);
      tickElements.set(index, tick);
    }
    // Only the visible ruler neighborhood is mounted, even for decades of history.
    const minorSpacing = DAY_SPACING / 3;
    for (let index = first * 3; index <= last * 3; index++) {
      const x = index * minorSpacing;
      const outside = x < 0 || x > model.width;
      if ((!outside && index % 3 === 0) || Math.abs(x - model.width) < 4) continue;
      const minor = document.createElement('span');
      minor.className = `timeline-minor${outside ? ' is-outside' : ''}`;
      minor.style.left = `${x}px`;
      tape.append(minor);
    }
  }

  function paint() {
    renderTicks();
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
    tickElements.get(selected)?.classList.remove('is-current');
    selected = index;
    const stop = current();
    tickElements.get(index)?.classList.add('is-current');
    dateLabel.textContent = timelineDateLabel(stop.date);
    dateLabel.setAttribute('aria-label', `${stop.date ? formatDate(stop.date) : 'All memories'}. Choose a date`);
    dateInput.value = stop.date || model.stops.at(-2)?.date || '';
    dateInput.disabled = model.stops.length < 2;
    dateLabel.disabled = dateInput.disabled;
    resetButton.hidden = stop.date === null;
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
      const rect = rail.getBoundingClientRect();
      const x = (event.clientX - rect.left) / scale();
      snap(nearestTimelineStop(model.stops, position + x - rail.clientWidth / 2));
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
    if (!(event.key in moves) && !['Home', 'End', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    snap(event.key === 'Home' ? 0 : ['End', 'Escape'].includes(event.key) ? model.stops.length - 1 : selected + moves[event.key]);
  });
  listen(resetButton, 'click', () => {
    snap(model.stops.length - 1);
    rail.focus({ preventScroll: true });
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
