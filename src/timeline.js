import { buildTimeline, nearestTimelineStop, nearestDateStop, timelineDateLabel, timelineScrubState, DAY_SPACING } from './timeline-model.js';
import { formatDate } from './model.js';

/** A continuous daily ruler whose own marks grow into the centered selection. */
export function initTimeline(container, { onChange = () => {}, onSettle = () => {}, onScrub = () => {},
  requestFrame = callback => requestAnimationFrame(callback), cancelFrame = id => cancelAnimationFrame(id),
  now = () => performance.now(),
} = {}) {
  container.classList.add('memory-timeline');
  container.innerHTML = `
    <button class="timeline-date" type="button" aria-label="Choose a memory date">All</button>
    <input class="timeline-date-input" type="date" aria-label="Jump to a memory date" tabindex="-1" />
    <div class="timeline-rail" role="slider" tabindex="0" aria-label="Memory timeline" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="All memories" aria-describedby="timeline-help">
      <div class="timeline-tape" aria-hidden="true"></div>
      <span class="timeline-edge timeline-edge--soft" aria-hidden="true"></span>
      <span class="timeline-edge timeline-edge--strong" aria-hidden="true"></span>
    </div>
    <span class="sr-only" id="timeline-help">Drag right for earlier days, left for later. Every day includes location history. Tap the ruler to return to All. Arrow keys change day. End or Enter returns to All. Choose the date above to jump.</span>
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
  let inputTarget = 0;
  let inputFrameAt = null;
  let animationKind = null;
  let wheelActive = false;
  let scrubVelocity = 0;
  let dateAnimation = null;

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
    function retain(key, { x, height, alpha, className, outside = false, all = false, minor = false, future = false }) {
      needed.add(key);
      if (tickElements.has(key)) return;
      const element = document.createElement('span');
      element.className = className;
      element.style.left = `${x}px`;
      tape.append(element);
      tickElements.set(key, { element, x, height, alpha, outside, all, minor, future, focus: null });
    }
    for (let index = Math.max(0, first); index <= Math.min(model.stops.length - 1, last); index++) {
      const stop = model.stops[index];
      retain(`day:${index}`, { x: stop.x,
        height: stop.date === null ? 4 : stop.count ? Math.min(22, 17 + stop.count) : stop.weekStart ? 17 : 10,
        alpha: stop.date === null ? 1 : .78, all: stop.date === null,
        className: `timeline-tick${stop.date === null ? ' timeline-tick--all' : ''}` });
    }
    // Only the visible ruler neighborhood is mounted, even for decades of history.
    const minorSpacing = DAY_SPACING / 3;
    for (let index = first * 3; index <= last * 3; index++) {
      const x = index * minorSpacing;
      const outside = x < 0 || x > model.width;
      const future = x > model.width;
      if ((!outside && index % 3 === 0) || Math.abs(x - model.width) < minorSpacing) continue;
      retain(`minor:${index}`, { x, height: future ? 3 : 9, alpha: future ? .35 : outside ? .32 : .56, outside, minor: true, future,
        className: `timeline-minor${outside ? ' is-outside' : ''}${future ? ' is-future' : ''}` });
    }
    for (const [key, mark] of tickElements) {
      if (needed.has(key)) continue;
      mark.element.remove();
      tickElements.delete(key);
    }
    const activeMarks = [...tickElements.values()].filter(mark => !mark.outside && !mark.minor).sort((a, b) => a.x - b.x);
    for (let index = 0; index < activeMarks.length; index++) {
      const mark = activeMarks[index];
      mark.leftSpan = index ? mark.x - activeMarks[index - 1].x : DAY_SPACING;
      mark.rightSpan = index < activeMarks.length - 1 ? activeMarks[index + 1].x - mark.x : DAY_SPACING;
    }
  }

  function morphTicks() {
    const allMark = tickElements.get(`day:${model.stops.length - 1}`);
    const focusFor = mark => {
      if (mark.outside || mark.minor) return 0;
      const span = (position < mark.x ? mark.leftSpan : mark.rightSpan) * (mark.all ? 1 : 1.15);
      const proximity = Math.max(0, 1 - Math.abs(mark.x - position) / span);
      return proximity * proximity * (3 - 2 * proximity);
    };
    const allFocus = allMark ? focusFor(allMark) : 0;
    for (const mark of tickElements.values()) {
      // Adjacent day ticks share a broad handoff. Minor subdivisions stay quiet,
      // avoiding three highlight pulses for every day crossed by the gesture.
      // All retains its quiet white dot with no second gold mark beside it.
      const focus = focusFor(mark) * (mark.all ? 1 : 1 - allFocus);
      if (mark.focus !== null && Math.abs(mark.focus - focus) < .0001) continue;
      mark.focus = focus;
      // The physical tick carries the selection. Nothing is overlaid or hidden;
      // neighboring marks trade their height and color continuously at the center.
      const height = mark.height + ((mark.all ? 4 : 36) - mark.height) * focus;
      const width = mark.all ? 4 : mark.future ? 3 : 2.5 + focus;
      const red = 255 + ((mark.all ? 255 : 246) - 255) * focus;
      const green = 255 + ((mark.all ? 255 : 184) - 255) * focus;
      const blue = 255 + ((mark.all ? 255 : 67) - 255) * focus;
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
    const scrub = { ...timelineScrubState(model, position),
      scrubVelocity, interacting: Boolean(pointer || wheelActive) };
    if (previousScrub?.date === scrub.date && previousScrub?.phase === scrub.phase
      && previousScrub?.scrubVelocity === scrub.scrubVelocity && previousScrub?.interacting === scrub.interacting) return;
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
    if (previous !== stop.date && !motion.matches) {
      dateAnimation?.cancel();
      dateAnimation = dateLabel.animate?.([{ opacity: .7, translate: '0 2px' }, { opacity: 1, translate: '0 0' }],
        { duration: 140, easing: 'ease-out' });
    }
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
    cancelFrame(frame);
    frame = 0;
    animationKind = null;
    inputFrameAt = null;
    wheelActive = false;
    scrubVelocity = 0;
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
      position = inputTarget = target;
      paint();
      if (notify) announce();
      return;
    }
    const started = now();
    let previousAt = started;
    animationKind = 'snap';
    paint(); // Publish gesture release even before the first settling frame.
    function tick(timestamp) {
      const t = Math.min(1, (timestamp - started) / 160);
      const eased = 1 - (1 - t) ** 3;
      presentPosition(from + (target - from) * eased, (timestamp - previousAt) / 1000, t === 1);
      previousAt = timestamp;
      if (t < 1) frame = requestFrame(tick);
      else { frame = 0; animationKind = null; inputTarget = position; if (notify) announce(); }
    }
    frame = requestFrame(tick);
  }

  function presentPosition(value, dt, settled = false, selectNearest = false) {
    const previousPhase = timelineScrubState(model, position).phase;
    position = value;
    const phase = timelineScrubState(model, position).phase;
    const velocity = (phase - previousPhase) / Math.max(1 / 240, dt);
    scrubVelocity = settled || !Number.isFinite(velocity) ? 0 : velocity;
    if (selectNearest) select(nearestTimelineStop(model.stops, limit(position)));
    paint();
  }

  function chaseInput(timestamp) {
    frame = 0;
    const dt = inputFrameAt === null ? 1 / 60 : Math.max(1 / 240, Math.min(1 / 30, (timestamp - inputFrameAt) / 1000));
    inputFrameAt = timestamp;
    const delta = inputTarget - position;
    const step = Math.sign(delta) * Math.min(Math.abs(delta) * (1 - Math.exp(-dt / .05)), 420 * dt);
    const settled = Math.abs(delta - step) < .025;
    presentPosition(settled ? inputTarget : position + step, dt, settled, true);
    if (!settled) frame = requestFrame(chaseInput);
    else { inputFrameAt = null; animationKind = null; }
  }

  function targetInput(value, dt = 1 / 60) {
    const bounded = limit(value);
    inputTarget = bounded + (value - bounded) * .12;
    if (motion.matches) {
      presentPosition(inputTarget, dt, false, true);
      return;
    }
    if (!frame) { animationKind = 'input'; inputFrameAt = null; frame = requestFrame(chaseInput); }
  }

  listen(rail, 'pointerdown', event => {
    if (!visible || pointer || (event.pointerType === 'mouse' && event.button !== 0)) return;
    cancelMotion();
    rail.setPointerCapture(event.pointerId);
    rail.focus({ preventScroll: true });
    pointer = { id: event.pointerId, startedX: event.clientX, position,
      lastTime: now(), moved: false };
    inputTarget = position;
    container.classList.add('is-scrubbing');
    paint();
    event.preventDefault();
  });

  listen(rail, 'pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const timestamp = now();
    const elapsed = Math.max(8, timestamp - pointer.lastTime);
    pointer.lastTime = timestamp;
    pointer.moved ||= Math.abs(event.clientX - pointer.startedX) > 3;
    // Pull the tape with the finger: moving it right brings earlier marks to centre.
    targetInput(pointer.position - (event.clientX - pointer.startedX) / scale() * .72, elapsed / 1000);
    event.preventDefault();
  });

  function release(event, cancelled = false) {
    if (!pointer || pointer.id !== event.pointerId) return;
    const gesture = pointer;
    pointer = null;
    if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    container.classList.remove('is-scrubbing');
    if (!gesture.moved && !cancelled) {
      snap(model.stops.length - 1, { animate: false });
      return;
    }
    // Settle only to the finger's final intent; release adds no extra days of
    // momentum for the route playback to chase after the gesture has stopped.
    snap(nearestTimelineStop(model.stops, limit(cancelled ? position : inputTarget)));
  }
  listen(rail, 'pointerup', event => release(event));
  listen(rail, 'pointercancel', event => release(event, true));
  listen(rail, 'lostpointercapture', event => release(event, true));

  listen(rail, 'wheel', event => {
    if (!visible || pointer) return;
    event.preventDefault();
    event.stopPropagation();
    if (animationKind !== 'input') { cancelMotion(); inputTarget = position; }
    clearTimeout(wheelTimer);
    wheelActive = true;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : -event.deltaY;
    const unit = event.deltaMode === 1 ? 12 : event.deltaMode === 2 ? 120 : 1;
    targetInput(inputTarget + Math.max(-56, Math.min(56, delta * unit * .32)));
    wheelTimer = setTimeout(() => snap(nearestTimelineStop(model.stops, limit(inputTarget))), 95);
  }, { passive: false });

  listen(rail, 'keydown', event => {
    const moves = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 };
    const resetKeys = ['End', 'Escape', 'Enter', ' '];
    if (!(event.key in moves) && event.key !== 'Home' && !resetKeys.includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    snap(event.key === 'Home' ? 0 : resetKeys.includes(event.key) ? model.stops.length - 1 : selected + moves[event.key],
      { animate: event.key in moves && Math.abs(moves[event.key]) === 1 });
  });
  listen(rail, 'click', event => {
    // Assistive activation has no pointer sequence; real taps reset on release.
    if (event.detail === 0 && visible) snap(model.stops.length - 1, { animate: false });
  });
  listen(dateLabel, 'click', () => {
    try { dateInput.showPicker(); }
    catch { dateInput.focus({ preventScroll: true }); dateInput.click(); }
  });
  listen(dateInput, 'change', () => {
    if (!dateInput.value) return;
    snap(nearestDateStop(model.stops, dateInput.value), { animate: false });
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
    reset({ animate = false, notify = true } = {}) {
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
      dateAnimation?.cancel();
      clearTimeout(hideTimer);
      listeners.abort();
      resize.disconnect();
      container.replaceChildren();
    },
  };
}
