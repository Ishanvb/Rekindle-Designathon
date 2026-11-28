import { buildTimeline, nearestTimelineStop, nearestDateStop, timelineDateLabel, timelineScrubState, DAY_SPACING } from './timeline-model.js';
import { formatDate } from './model.js';

const TICK_HEIGHT = 10; // uniform day tick
const MINOR_HEIGHT = 7; // uniform between-day tick
const ENVELOPE_PEAK = 26; // height the swell would reach at the centre when active
const ENVELOPE_DECAY = 8; // px: exponential falloff; only the ~3-4 nearest marks rise noticeably
const IDLE_CENTRE = 15; // deactivated centre: the sole slightly larger tick
const ACTIVE_CENTRE = 34; // active centre: large and gold
const BALLOON_MS = 380; // activation overshoots a little, then settles
const RELAX_MS = 220;

/**
 * A continuous daily ruler whose own marks grow into the centered selection.
 *
 * All is a state, not a place on the ruler: the ruler rests on the latest day
 * with its centre tick deactivated and the label reading All. Tapping or
 * swiping activates the centre tick (it balloons, then settles large and gold)
 * and selects that day. Tapping again deactivates it and returns to All
 * without moving the ruler, so scroll progress is kept.
 *
 * Motion: pointer and wheel targets feed one finite RAF chase; release snaps
 * without inertia; onScrub publishes presented phase velocity and whether the
 * user is interacting (for travel playback). The activation balloon shares that
 * same single animation loop.
 */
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
    <span class="sr-only" id="timeline-help">Showing all memories until you choose a day. Tap or drag the ruler to select the centred day; drag right for earlier days, left for later. Tap again to return to All without losing your place. Arrow keys change day, Enter toggles between the day and All, Escape returns to All. Choose the date above to jump.</span>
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
  let level = 0; // presented activation of the centre tick (may overshoot 1 while ballooning)
  let levelAnimation = null;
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
  let inputTarget = 0;
  let inputFrameAt = null;
  let animationKind = null;
  let wheelActive = false;
  let scrubVelocity = 0;
  let dateAnimation = null;
  let railWidth = rail.clientWidth;
  let presentationKey = '';
  let tapeTransform = '';

  // The model keeps a trailing All stop; the ruler never scrolls onto it.
  const dayCount = () => model.stops.length - 1;
  const lastDay = () => Math.max(0, dayCount() - 1);
  const maxX = () => (dayCount() > 0 ? model.stops[lastDay()].x : 0);
  const limit = value => Math.max(0, Math.min(maxX(), value));
  const current = () => model.stops[selected];
  const selection = () => (active && dayCount() > 0 ? current().date : null);
  const scale = () => rail.getBoundingClientRect().width / railWidth || 1;
  const description = () => {
    const date = selection();
    if (date === null) return `All dates, ${model.stops.at(-1).count} ${model.stops.at(-1).count === 1 ? 'memory' : 'memories'}`;
    const stop = current();
    const content = stop.count === 0 ? 'location history, no memories' : `${stop.count} ${stop.count === 1 ? 'memory' : 'memories'}`;
    return `${formatDate(date)}, ${content}`;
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
    const end = maxX();
    const needed = new Set();
    function retain(key, { x, height, alpha, className, outside = false, minor = false, future = false }) {
      needed.add(key);
      if (tickElements.has(key)) return;
      const element = document.createElement('span');
      element.className = className;
      element.style.left = `${x}px`;
      tape.append(element);
      tickElements.set(key, { element, x, height, alpha, outside, minor, future, focus: null });
    }
    for (let index = Math.max(0, first); index <= Math.min(lastDay(), last); index++) {
      const stop = model.stops[index];
      if (stop.date === null) continue; // All has no tick of its own.
      // Every day tick is the same; memory counts don't change its size.
      retain(`day:${index}`, { x: stop.x, height: TICK_HEIGHT, alpha: .78, className: 'timeline-tick' });
    }
    // Only the visible ruler neighborhood is mounted, even for decades of history.
    const minorSpacing = DAY_SPACING / 3;
    for (let index = first * 3; index <= last * 3; index++) {
      const x = index * minorSpacing;
      // Decorative marks beyond the latest day are small round dots.
      const future = x > end;
      const outside = x < 0 || future;
      if (!outside && index % 3 === 0) continue;
      retain(`minor:${index}`, { x, height: future ? 3 : MINOR_HEIGHT, alpha: future ? .35 : outside ? .32 : .56,
        outside, minor: true, future,
        className: `timeline-minor${outside ? ' is-outside' : ''}${future ? ' is-future' : ''}` });
    }
    for (const [key, mark] of tickElements) {
      if (needed.has(key)) continue;
      mark.element.remove();
      tickElements.delete(key);
    }
    // Only day ticks hand the centre to each other; subdivisions never turn gold.
    const dayMarks = [...tickElements.values()].filter(mark => !mark.outside && !mark.minor).sort((a, b) => a.x - b.x);
    for (let index = 0; index < dayMarks.length; index++) {
      const mark = dayMarks[index];
      mark.leftSpan = index ? mark.x - dayMarks[index - 1].x : DAY_SPACING;
      mark.rightSpan = index < dayMarks.length - 1 ? dayMarks[index + 1].x - mark.x : DAY_SPACING;
    }
  }

  // Active: tick heights rise exponentially toward the centre and the centre
  // tick is large and gold. Deactivated (All): every tick is uniform except the
  // centre, which stays the sole slightly larger grey tick.
  function morphTicks() {
    const on = Math.max(0, Math.min(1, level)); // colour/envelope never overshoot
    for (const mark of tickElements.values()) {
      if (mark.outside && mark.focus !== null) continue; // decorative ends never change during a gesture
      let centre = 0;
      if (!mark.outside && !mark.minor) {
        // While active, adjacent day ticks share a broad handoff across the centre;
        // in All only the centre tick itself is raised.
        const span = (position < mark.x ? mark.leftSpan : mark.rightSpan) * (1 + .15 * on);
        const proximity = Math.max(0, 1 - Math.abs(mark.x - position) / span);
        centre = proximity * proximity * (3 - 2 * proximity);
      }
      const distance = Math.abs(mark.x - position);
      // Exponential: flat until the last few marks, then a sharp spike into the centre.
      const envelope = mark.outside ? 0 : Math.exp(-distance / ENVELOPE_DECAY) * on;
      const swell = mark.height + (ENVELOPE_PEAK - mark.height) * envelope;
      // `level` may briefly exceed 1 while activating, so the centre balloons.
      const centreHeight = IDLE_CENTRE + (ACTIVE_CENTRE - IDLE_CENTRE) * level;
      const height = swell + (centreHeight - swell) * centre;
      const width = mark.future ? 3 : 2.5 + centre * (.5 + level);
      // Bright white stems; only the active centre turns gold.
      const gold = centre * on;
      const red = 255 + (246 - 255) * gold;
      const green = 255 + (184 - 255) * gold;
      const blue = 255 + (67 - 255) * gold;
      const lift = Math.max(envelope * .5, centre * (.4 + .6 * on));
      const alpha = mark.alpha + (1 - mark.alpha) * lift;
      // Compare exactly what is written, so a tiny final step is never skipped.
      const values = [`${height.toFixed(3)}px`, `${width.toFixed(3)}px`,
        `rgba(${red.toFixed(2)},${green.toFixed(2)},${blue.toFixed(2)},${alpha.toFixed(4)})`];
      const key = values.join('|');
      if (mark.focus === key) continue;
      mark.focus = key;
      mark.element.style.setProperty('--tick-height', values[0]);
      mark.element.style.setProperty('--tick-width', values[1]);
      mark.element.style.setProperty('--tick-color', values[2]);
    }
  }

  function updateLevel() {
    if (!levelAnimation) return;
    const { from, target, started, duration, ease } = levelAnimation;
    const t = Math.min(1, (now() - started) / duration);
    level = from + (target - from) * ease(t);
    if (t >= 1) { level = target; levelAnimation = null; }
  }

  function paint() {
    updateLevel();
    renderTicks();
    morphTicks();
    const transform = `translate3d(${railWidth / 2 - position}px,0,0)`;
    if (transform !== tapeTransform) { tape.style.transform = transform; tapeTransform = transform; }
    if (!visible || destroyed) return;
    const interacting = Boolean(pointer || wheelActive);
    const scrub = active
      ? { ...timelineScrubState(model, position), scrubVelocity, interacting }
      : { date: null, phase: 0, scrubVelocity: 0, interacting };
    if (previousScrub?.date === scrub.date && previousScrub?.phase === scrub.phase
      && previousScrub?.scrubVelocity === scrub.scrubVelocity && previousScrub?.interacting === scrub.interacting) return;
    previousScrub = scrub;
    onScrub(scrub);
  }

  // The balloon/relax runs in the ruler's one animation loop. When no chase or
  // snap is running, a light frame keeps it going until it finishes.
  function levelTick() {
    frame = 0;
    animationKind = null;
    paint();
    kick();
  }
  function kick() {
    if (!frame && levelAnimation && !destroyed) { animationKind = 'level'; frame = requestFrame(levelTick); }
  }

  function announce() {
    announcement.textContent = description();
    onSettle(selection());
  }

  function select(index, { notify = true } = {}) {
    const previous = selection();
    selected = Math.max(0, Math.min(lastDay(), index));
    const date = selection();
    const key = `${selected}|${date}|${current()?.count}|${dayCount()}|${model.stops.at(-1).count}`;
    // Sub-day frames only move marks. Labels, input values and accessibility
    // attributes change at a day/mode boundary, not at the animation frame rate.
    if (presentationKey !== key) {
      presentationKey = key;
      dateLabel.textContent = timelineDateLabel(date);
      if (previous !== date && !motion.matches) {
        dateAnimation?.cancel();
        dateAnimation = dateLabel.animate?.([{ opacity: .7, translate: '0 2px' }, { opacity: 1, translate: '0 0' }],
          { duration: 140, easing: 'ease-out' });
      }
      dateLabel.setAttribute('aria-label', `${date ? formatDate(date) : 'All memories'}. Choose a date`);
      dateInput.value = current()?.date || '';
      dateInput.disabled = dayCount() < 1;
      dateLabel.disabled = dateInput.disabled;
      container.dataset.selection = date || 'all';
      rail.setAttribute('aria-valuenow', String(selected));
      rail.setAttribute('aria-valuemax', String(lastDay()));
      rail.setAttribute('aria-valuetext', description());
    }
    if (notify && notified !== date) { notified = date; onChange(date); }
  }

  /**
   * Activate (balloon) or deactivate (relax) the centre tick without moving
   * the ruler. `quiet` defers painting to the caller's next paint/frame, so a
   * gesture's first raw event doesn't publish a jump.
   */
  function setActive(on, { animate = true, quiet = false } = {}) {
    on = Boolean(on) && dayCount() > 0;
    if (active === on) return;
    active = on;
    previousScrub = null;
    const target = on ? 1 : 0;
    if (!animate || motion.matches) { level = target; levelAnimation = null; }
    else {
      updateLevel();
      levelAnimation = { from: level, target, started: now(), duration: on ? BALLOON_MS : RELAX_MS,
        ease: on ? t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2 : t => 1 - (1 - t) ** 3 };
    }
    if (!quiet) paint();
    kick();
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
    index = Math.max(0, Math.min(lastDay(), index));
    const from = position;
    const target = model.stops[index].x;
    select(index, { notify });
    if (!animate || motion.matches || Math.abs(from - target) < .2) {
      position = inputTarget = target;
      paint();
      if (notify) announce();
      kick();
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
      else { frame = 0; animationKind = null; inputTarget = position; if (notify) announce(); kick(); }
    }
    frame = requestFrame(tick);
  }

  // Toggle between the centred day and All, keeping the ruler where it is.
  function toggle() {
    cancelMotion();
    if (!active) {
      setActive(true, { quiet: true });
      snap(nearestTimelineStop(model.stops, limit(position)), { animate: false });
    } else {
      setActive(false);
      select(selected);
      announce();
    }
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
    else { inputFrameAt = null; animationKind = null; kick(); }
  }

  function targetInput(value, dt = 1 / 60) {
    const bounded = limit(value);
    inputTarget = bounded + (value - bounded) * .12;
    if (motion.matches) {
      presentPosition(inputTarget, dt, false, true);
      return;
    }
    // A running balloon frame hands over to the chase, which keeps painting it.
    if (animationKind === 'level') { cancelFrame(frame); frame = 0; animationKind = null; }
    if (!frame) { animationKind = 'input'; inputFrameAt = null; frame = requestFrame(chaseInput); }
  }

  listen(rail, 'pointerdown', event => {
    if (!visible || pointer || (event.pointerType === 'mouse' && event.button !== 0)) return;
    cancelMotion();
    rail.setPointerCapture(event.pointerId);
    rail.focus({ preventScroll: true });
    pointer = { id: event.pointerId, startedX: event.clientX, position, scale: scale(),
      lastTime: now(), moved: false };
    inputTarget = position;
    container.classList.add('is-scrubbing');
    paint();
    kick();
    event.preventDefault();
  });

  listen(rail, 'pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const timestamp = now();
    const elapsed = Math.max(8, timestamp - pointer.lastTime);
    pointer.lastTime = timestamp;
    if (!pointer.moved && Math.abs(event.clientX - pointer.startedX) > 3) {
      pointer.moved = true;
      setActive(true, { quiet: true }); // Starting to swipe brings the centre tick alive.
    }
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
    if (!gesture.moved) {
      if (!cancelled) toggle();
      else paint();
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
    setActive(true, { quiet: true });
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
    if (event.key === 'Escape') { if (active) toggle(); return; }
    // The first key press activates the centred day; later ones move from it.
    // Jumps publish only their destination (no balloon frames for long jumps).
    const wasActive = active;
    const single = event.key in moves && Math.abs(moves[event.key]) === 1;
    setActive(true, { quiet: true, animate: single });
    if (event.key === 'Home') snap(0, { animate: false });
    else if (event.key === 'End') snap(lastDay(), { animate: false });
    else snap(wasActive ? selected + moves[event.key] : selected, { animate: single });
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
    setActive(true, { quiet: true, animate: false });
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
    if (dayCount() < 1) { active = false; level = 0; levelAnimation = null; }
    // Keep the ruler on the same day; a fresh ruler rests on the latest day.
    selected = previousDate ? nearestDateStop(model.stops, previousDate) : lastDay();
    selected = Math.min(selected, lastDay());
    select(selected, { notify: false });
    announcement.textContent = description();
    position = inputTarget = model.stops[selected].x;
    paint();
    kick();
    const nowSelected = selection();
    if (nowSelected !== previousSelection) { notified = nowSelected; onChange(nowSelected); announce(); }
    else notified = nowSelected;
  }

  rebuild();
  return {
    setMemories: values => rebuild(values),
    setRange: (startDate, endDate) => rebuild(memories, { startDate, endDate }),
    /** Return to All. The ruler keeps its place unless `latest` is requested. */
    reset({ animate = false, notify = true, latest = false } = {}) {
      cancelMotion();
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
        position = inputTarget = current().x;
        container.classList.remove('is-scrubbing');
        container.classList.add('is-hidden');
        hideTimer = setTimeout(() => { if (!visible) container.hidden = true; }, motion.matches ? 0 : 180);
      }
    },
    destroy() {
      destroyed = true;
      cancelMotion();
      levelAnimation = null;
      dateAnimation?.cancel();
      clearTimeout(hideTimer);
      listeners.abort();
      resize.disconnect();
      container.replaceChildren();
    },
  };
}
