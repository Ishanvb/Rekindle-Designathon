import { buildTimeline, nearestTimelineStop, nearestDateStop, timelineDateLabel, timelineScrubState, timelineMonthTargets, DAY_SPACING } from './timeline-model.js';
import { formatDate } from './model.js';

const TICK_HEIGHT = 10; // uniform day tick
const MINOR_HEIGHT = 7; // uniform between-day tick
const ENVELOPE_PEAK = 26; // height the swell would reach at the centre
const ENVELOPE_DECAY = 8; // px: exponential falloff; only the ~3-4 nearest marks rise noticeably
const CENTRE_HEIGHT = 34; // the centred tick: large and gold
const ALL_DOT = 4; // All is a small white dot at the right end

const ARROW_LEFT = '<span class="timeline-arrow timeline-arrow--left" aria-hidden="true"></span>';
const ARROW_RIGHT = '<span class="timeline-arrow timeline-arrow--right" aria-hidden="true"></span>';

/**
 * A continuous daily ruler whose own marks grow into the centered selection.
 *
 * All is a white dot at the right end. Tapping the ruler on a date jumps to All;
 * tapping again at All jumps back to the date you were on. Grey month controls flank the date; the latest month leads to All.
 *
 * Ticks are uniform; heights rise exponentially toward the centre, where any
 * mark (day or subdivision) turns large and gold. Releasing snaps to the
 * nearest day (or All).
 *
 * Motion: pointer and wheel targets feed one finite RAF chase; release snaps
 * without inertia; onScrub publishes presented phase velocity and whether the
 * user is interacting (for travel playback).
 */
export function initTimeline(container, { onChange = () => {}, onSettle = () => {}, onScrub = () => {},
  requestFrame = callback => requestAnimationFrame(callback), cancelFrame = id => cancelAnimationFrame(id),
  now = () => performance.now(),
} = {}) {
  container.classList.add('memory-timeline');
  container.innerHTML = `
    <button class="timeline-hint timeline-hint--back" type="button" hidden>${ARROW_LEFT}<span class="timeline-hint-date"></span></button>
    <button class="timeline-date" type="button" aria-label="Choose a memory date">All</button>
    <button class="timeline-hint timeline-hint--all" type="button" aria-label="Go to All memories" hidden><span class="timeline-hint-next">All</span>${ARROW_RIGHT}</button>
    <input class="timeline-date-input" type="date" aria-label="Jump to a memory date" tabindex="-1" />
    <div class="timeline-rail" role="slider" tabindex="0" aria-label="Memory timeline" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="All memories" aria-describedby="timeline-help">
      <div class="timeline-tape" aria-hidden="true"></div>
      <span class="timeline-edge timeline-edge--soft" aria-hidden="true"></span>
      <span class="timeline-edge timeline-edge--strong" aria-hidden="true"></span>
    </div>
    <span class="sr-only" id="timeline-help">Drag right for earlier days, left for later. All is at the right end. Tap the ruler on a date to jump to All; tap again at All to return to that date. Arrow keys change day, Enter toggles between the date and All, End goes to All. Choose the date above to jump.</span>
    <span class="sr-only timeline-announcement" role="status" aria-live="polite"></span>`;
  const rail = container.querySelector('.timeline-rail');
  const tape = container.querySelector('.timeline-tape');
  const dateLabel = container.querySelector('.timeline-date');
  const dateInput = container.querySelector('.timeline-date-input');
  const announcement = container.querySelector('.timeline-announcement');
  const backHint = container.querySelector('.timeline-hint--back');
  const backHintDate = container.querySelector('.timeline-hint-date');
  const allHint = container.querySelector('.timeline-hint--all');
  const nextHintText = container.querySelector('.timeline-hint-next');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const listen = (element, type, listener, options = {}) => element.addEventListener(type, listener, { ...options, signal: listeners.signal });
  let model = buildTimeline([]);
  let selected = 0;
  let position = 0;
  let returnDate = null; // the date a tap at All goes back to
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
  let staticAll = null; // { position } held while shown as a static All ruler
  let railWidth = rail.clientWidth;
  let presentationKey = '';
  let tapeTransform = '';

  const allIndex = () => model.stops.length - 1;
  const limit = value => Math.max(0, Math.min(model.width, value));
  const current = () => model.stops[selected];
  const scale = () => rail.getBoundingClientRect().width / railWidth || 1;
  // Where a tap at All goes: the last date you were on, else the latest day.
  const backIndex = () => (allIndex() < 1 ? null
    : returnDate ? nearestDateStop(model.stops, returnDate) : allIndex() - 1);
  const description = () => {
    const stop = current();
    const content = stop.date && stop.count === 0 ? 'location history, no memories' : `${stop.count} ${stop.count === 1 ? 'memory' : 'memories'}`;
    return `${stop.date ? formatDate(stop.date) : 'All dates'}, ${content}`;
  };

  function renderTicks() {
    const margin = railWidth / 2 + 44;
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
    for (let index = Math.max(0, first); index <= Math.min(allIndex(), last); index++) {
      const stop = model.stops[index];
      const all = stop.date === null;
      // Every day tick is the same; memory counts don't change its size.
      retain(`day:${index}`, { x: stop.x, height: all ? ALL_DOT : TICK_HEIGHT, alpha: all ? 1 : .78, all,
        className: `timeline-tick${all ? ' timeline-tick--all' : ''}` });
    }
    // Only the visible ruler neighborhood is mounted, even for decades of history.
    const minorSpacing = DAY_SPACING / 3;
    for (let index = first * 3; index <= last * 3; index++) {
      const x = index * minorSpacing;
      // Decorative marks beyond All are small round dots.
      const future = x > model.width;
      const outside = x < 0 || future;
      // All sits on this grid, so only a mark exactly on the All dot is skipped.
      if ((!outside && index % 3 === 0) || Math.abs(x - model.width) < minorSpacing / 2) continue;
      retain(`minor:${index}`, { x, height: future ? 3 : MINOR_HEIGHT, alpha: future ? .35 : outside ? .32 : .56,
        outside, minor: true, future,
        className: `timeline-minor${outside ? ' is-outside' : ''}${future ? ' is-future' : ''}` });
    }
    for (const [key, mark] of tickElements) {
      if (needed.has(key)) continue;
      mark.element.remove();
      tickElements.delete(key);
    }
    // Every mark hands the centre to its neighbours while dragging.
    const marks = [...tickElements.values()].filter(mark => !mark.outside).sort((a, b) => a.x - b.x);
    for (let index = 0; index < marks.length; index++) {
      const mark = marks[index];
      mark.leftSpan = index ? mark.x - marks[index - 1].x : minorSpacing;
      mark.rightSpan = index < marks.length - 1 ? marks[index + 1].x - mark.x : minorSpacing;
    }
  }

  function centreFocus(mark) {
    if (mark.outside) return 0;
    const span = (position < mark.x ? mark.leftSpan : mark.rightSpan) * 1.15;
    const proximity = Math.max(0, 1 - Math.abs(mark.x - position) / span);
    return proximity * proximity * (3 - 2 * proximity);
  }

  // Heights rise exponentially toward the centre and the centred mark is large
  // and gold. As the centre reaches All, the swell fades and All stays a dot.
  function morphTicks() {
    const allMark = tickElements.get(`day:${allIndex()}`);
    const on = 1 - (allMark ? centreFocus(allMark) : 0);
    for (const mark of tickElements.values()) {
      if (mark.outside && mark.focus !== null) continue; // decorative ends never change during a gesture
      let values;
      if (mark.all) {
        values = [`${ALL_DOT.toFixed(3)}px`, `${ALL_DOT.toFixed(3)}px`, 'rgba(255.00,255.00,255.00,1.0000)'];
      } else {
        const centre = centreFocus(mark) * on;
        const distance = Math.abs(mark.x - position);
        // Exponential: flat until the last few marks, then a sharp spike into the centre.
        const envelope = mark.outside ? 0 : Math.exp(-distance / ENVELOPE_DECAY) * on;
        const swell = mark.height + (ENVELOPE_PEAK - mark.height) * envelope;
        const height = swell + (CENTRE_HEIGHT - swell) * centre;
        const width = mark.future ? 3 : 2.5 + centre * 1.5;
        // Bright white stems; only the centred mark turns gold.
        const red = 255 + (246 - 255) * centre;
        const green = 255 + (184 - 255) * centre;
        const blue = 255 + (67 - 255) * centre;
        const alpha = mark.alpha + (1 - mark.alpha) * Math.max(envelope * .5, centre);
        values = [`${height.toFixed(3)}px`, `${width.toFixed(3)}px`,
          `rgba(${red.toFixed(2)},${green.toFixed(2)},${blue.toFixed(2)},${alpha.toFixed(4)})`];
      }
      // Compare exactly what is written, so a tiny final step is never skipped.
      const key = values.join('|');
      if (mark.focus === key) continue;
      mark.focus = key;
      mark.element.style.setProperty('--tick-height', values[0]);
      mark.element.style.setProperty('--tick-width', values[1]);
      mark.element.style.setProperty('--tick-color', values[2]);
    }
  }

  // `publishAt` reports a different presented position (a glide's destination)
  // while the tape is still drawn mid-glide.
  function paint({ publish = true, publishAt = pointer && !pointer.moved ? pointer.publishAt
    : animationKind === 'glide' ? inputTarget : position } = {}) {
    renderTicks();
    morphTicks();
    const transform = `translate3d(${railWidth / 2 - position}px,0,0)`;
    if (transform !== tapeTransform) { tape.style.transform = transform; tapeTransform = transform; }
    if (!visible || destroyed || !publish || staticAll) return;
    const scrub = { ...timelineScrubState(model, publishAt),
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

  // Corner hints show where a tap goes: All from a date, back to the date from All.
  function updateHints() {
    if (staticAll) { allHint.hidden = true; backHint.hidden = true; return; }
    const date = current().date;
    const { previous, next } = timelineMonthTargets(model.stops, date);
    backHint.hidden = !previous;
    allHint.hidden = date === null;
    backHintDate.textContent = 'Last month';
    backHint.setAttribute('aria-label', previous ? `Last month, ${formatDate(previous)}` : 'Last month');
    nextHintText.textContent = next ? 'Next month' : 'All';
    allHint.setAttribute('aria-label', next ? `Next month, ${formatDate(next)}` : 'Go to All memories');
  }

  function select(index, { notify = true } = {}) {
    index = Math.max(0, Math.min(allIndex(), index));
    const previous = current()?.date;
    selected = index;
    const stop = current();
    if (stop.date) returnDate = stop.date;
    const key = `${selected}|${stop.date}|${stop.count}|${allIndex()}|${returnDate}|${model.stops.at(-2)?.date}`;
    // Sub-day frames only move marks; labels and accessibility change at a
    // selected-day boundary or when the model / return hint actually changes.
    if (presentationKey !== key) {
      presentationKey = key;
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
      rail.setAttribute('aria-valuemax', String(allIndex()));
      rail.setAttribute('aria-valuetext', description());
      updateHints();
    }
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
    index = Math.max(0, Math.min(allIndex(), index));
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

  // A tap on a date jumps to All; a tap at All jumps back to that date.
  // Jumps publish only their destination (no intervening days).
  // A glide scrolls the tape visibly to the destination, but travel playback
  // hears only the destination (published once, at the start), never the days
  // passed over on the way.
  function glide(index, { notify = true } = {}) {
    cancelMotion();
    index = Math.max(0, Math.min(allIndex(), index));
    const from = position;
    const target = model.stops[index].x;
    select(index, { notify });
    if (motion.matches || Math.abs(from - target) < .2) {
      position = inputTarget = target;
      paint();
      if (notify) announce();
      return;
    }
    inputTarget = target;
    paint({ publishAt: target });
    const started = now();
    const duration = Math.max(300, Math.min(650, 260 + Math.abs(target - from) * .12));
    animationKind = 'glide';
    function tick(timestamp) {
      const t = Math.min(1, (timestamp - started) / duration);
      const eased = t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      position = from + (target - from) * eased;
      paint({ publish: false });
      if (t < 1) frame = requestFrame(tick);
      else { frame = 0; animationKind = null; position = target; paint(); if (notify) announce(); }
    }
    frame = requestFrame(tick);
  }

  function toggle() {
    if (current().date !== null) { glide(allIndex()); return; }
    const back = backIndex();
    if (back !== null) glide(back);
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
    const interruptedGlide = animationKind === 'glide';
    cancelMotion();
    rail.setPointerCapture(event.pointerId);
    rail.focus({ preventScroll: true });
    pointer = { id: event.pointerId, startedX: event.clientX, position, scale: scale(),
      lastTime: now(), moved: false, publishAt: interruptedGlide ? current().x : position };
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
    if (!pointer.moved) return;
    // Pull the tape with the finger: moving it right brings earlier marks to centre.
    targetInput(pointer.position - (event.clientX - pointer.startedX) / pointer.scale * .72, elapsed / 1000);
    event.preventDefault();
  });

  function release(event, cancelled = false) {
    if (!pointer || pointer.id !== event.pointerId) return;
    const gesture = pointer;
    pointer = null;
    if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    container.classList.remove('is-scrubbing');
    if (!gesture.moved && !cancelled) {
      toggle();
      return;
    }
    // Settle only to the finger's final intent (the nearest day, or All);
    // release adds no momentum for the route playback to chase.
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
    const known = event.key in moves || ['Home', 'End', 'Enter', ' ', 'Escape'].includes(event.key);
    if (!known) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Enter' || event.key === ' ') { toggle(); return; }
    if (event.key === 'Escape' || event.key === 'End') { snap(allIndex(), { animate: false }); return; }
    if (event.key === 'Home') { snap(0, { animate: false }); return; }
    snap(selected + moves[event.key], { animate: Math.abs(moves[event.key]) === 1 });
  });
  listen(rail, 'click', event => {
    // Assistive activation has no pointer sequence; real taps toggle on release.
    if (event.detail === 0 && visible) toggle();
  });
  listen(allHint, 'click', () => {
    const { next } = timelineMonthTargets(model.stops, current().date);
    glide(next ? nearestDateStop(model.stops, next) : allIndex()); rail.focus({ preventScroll: true });
  });
  listen(backHint, 'click', () => {
    const { previous } = timelineMonthTargets(model.stops, current().date);
    if (previous) glide(nearestDateStop(model.stops, previous)); rail.focus({ preventScroll: true });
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
  const resize = new ResizeObserver(() => {
    railWidth = rail.clientWidth;
    if (pointer) pointer.scale = scale();
    paint();
  });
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
    position = inputTarget = current().x;
    if (staticAll) {
      // Stay parked on All; remember where the real ruler is for later.
      staticAll.position = position;
      position = model.width;
      presentationKey = '';
      dateLabel.textContent = timelineDateLabel(null);
      container.dataset.selection = 'all';
      updateHints();
    }
    paint();
    if (current().date !== previous) { onChange(current().date); announce(); }
  }

  rebuild();
  return {
    setMemories: values => rebuild(values),
    setRange: (startDate, endDate) => rebuild(memories, { startDate, endDate }),
    /** Go to All (the right-end dot). The date you were on stays as the way back. */
    reset({ animate = false, notify = true } = {}) {
      snap(allIndex(), { animate, notify });
      if (!notify) announcement.textContent = description();
    },
    getSelection: () => current().date,
    /**
     * Show the ruler parked on All as a static, non-interactive display (the
     * Friends tab) without touching the real selection. Turning it off restores
     * the exact date and ruler position from before.
     */
    setStatic(value) {
      value = Boolean(value);
      if (value === Boolean(staticAll)) return;
      cancelMotion();
      const captured = pointer?.id;
      pointer = null;
      if (captured !== undefined && rail.hasPointerCapture(captured)) rail.releasePointerCapture(captured);
      container.classList.remove('is-scrubbing');
      if (value) {
        staticAll = { position };
        position = model.width;
        dateLabel.textContent = timelineDateLabel(null);
        container.dataset.selection = 'all';
      } else {
        position = inputTarget = staticAll.position;
        staticAll = null;
        previousScrub = null;
        presentationKey = ''; // the label showed "All" while static: rewrite it
        select(selected, { notify: false });
      }
      container.classList[value ? 'add' : 'remove']('is-static');
      container.inert = value || !visible;
      updateHints();
      paint();
    },
    setVisible(value) {
      visible = Boolean(value);
      previousScrub = null;
      clearTimeout(hideTimer);
      container.inert = !visible || Boolean(staticAll);
      if (visible) { container.hidden = false; container.classList.remove('is-hidden'); paint(); }
      else {
        cancelMotion();
        const captured = pointer?.id;
        pointer = null;
        if (captured !== undefined && rail.hasPointerCapture(captured)) rail.releasePointerCapture(captured);
        if (!staticAll) position = inputTarget = current().x;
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
