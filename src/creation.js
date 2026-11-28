/**
 * The tray's open/close motion: 0.75 s on an iOS-sheet-like curve (quick start, long
 * soft settle). CSS uses the same values (--sheet-time, --sheet-ease in styles.css);
 * the map's camera padding follows with the same easing so map and sheet move as one.
 */
export const SHEET_MS = 750;
const SHEET_BEZIER = [.32, .72, 0, 1];
/** cubic-bezier(.32,.72,0,1) evaluated in JS, matching the CSS transition exactly. */
export function sheetEase(t) {
  const [x1, y1, x2, y2] = SHEET_BEZIER;
  const curve = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 24; i++) { u = (lo + hi) / 2; if (curve(x1, x2, u) < t) lo = u; else hi = u; }
  return curve(y1, y2, u);
}

/** Convert the pill's viewport bounds/radius into the tray's local CSS pixels. */
export function pillExpansionClip({ tray, pill, width, height }) {
  const scaleX = width > 0 && tray.width > 0 ? tray.width / width : 1;
  const scaleY = height > 0 && tray.height > 0 ? tray.height / height : 1;
  return `inset(${(pill.top - tray.top) / scaleY}px ${(tray.right - pill.right) / scaleX}px ${(tray.bottom - pill.bottom) / scaleY}px ${(pill.left - tray.left) / scaleX}px round ${pill.height / scaleY / 2}px)`;
}

/** One continuous surface: the handle, choices and map follow the same lift. */
export function initCreationTray({ onOpen, onClose, onSelect, onLayout } = {}) {
  const screen = document.querySelector('#screen');
  const surface = document.querySelector('#map-surface');
  const trigger = document.querySelector('#add-button');
  const tray = document.querySelector('#add-tray');
  const dismiss = document.querySelector('#add-dismiss');
  const handle = document.querySelector('#close-add');
  const status = document.querySelector('#creation-status');
  const options = [...tray.querySelectorAll('.creation-option')];
  const choices = tray.querySelector('.creation-options');
  const composer = tray.querySelector('#memory-composer');
  const REST_LIFT = 294;
  const EXPANDED_LIFT = 450;
  const REST_BOTTOM = 844 * .94 - REST_LIFT;
  const CHOICES_BOTTOM = REST_BOTTOM + 20 + 4 * 62 + 3 * 4;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let isOpen = false;
  let currentLift = 0;
  let drag = null;
  let frame = 0;
  let suppressHandleClick = false;
  let editing = false;
  let busy = false;

  // The card both translates and scales. Invert its lower edge so the grabbed
  // handle follows the finger one-to-one through both open sizes.
  function liftForBottom(bottom) {
    return bottom >= REST_BOTTOM
      ? (844 - bottom) / (1 + 844 * .06 / REST_LIFT)
      : REST_LIFT + (REST_BOTTOM - bottom) / (1 + 844 * .04 / (EXPANDED_LIFT - REST_LIFT));
  }

  function renderLift(lift) {
    currentLift = lift;
    const progress = clamp(lift / REST_LIFT, 0, 1);
    const expansion = clamp((lift - REST_LIFT) / (EXPANDED_LIFT - REST_LIFT), 0, 1);
    const scale = 1 - .06 * progress - .04 * expansion;
    const trayTop = 844 * scale - lift + 20;
    screen.style.setProperty('--creation-lift', `${lift}px`);
    screen.style.setProperty('--creation-scale', String(scale));
    screen.style.setProperty('--creation-radius', `${52 - 8 * progress}px`);
    screen.style.setProperty('--creation-dim', '0');
    screen.style.setProperty('--creation-blur', '0px');
    screen.style.setProperty('--creation-map-bottom', `${844 * scale - lift}px`);
    screen.style.setProperty('--creation-progress', String(progress));
    screen.style.setProperty('--creation-tray-top', `${trayTop}px`);
    screen.style.setProperty('--creation-row-height', `${Math.max(62, (CHOICES_BOTTOM - trayTop - 12) / 4)}px`);
    tray.dataset.expansion = lift > REST_LIFT + 30 ? 'expanded' : 'standard';
    tray.dataset.lift = lift.toFixed(1);
    onLayout?.({ lift, scale, animate: !drag });
  }

  let movingTimer = 0;
  function settle(lift) {
    cancelAnimationFrame(frame);
    frame = 0;
    drag = null;
    screen.classList.remove('creation-dragging');
    // Mark the motion so heavy effects (live blurs) pause until it has finished.
    screen.classList.add('creation-moving');
    clearTimeout(movingTimer);
    movingTimer = setTimeout(() => screen.classList.remove('creation-moving'), SHEET_MS + 60);
    renderLift(lift);
  }

  function setOpen(next, { saved = false } = {}) {
    if (busy) return;
    if (next === isOpen) return;
    cancelExpansion();
    isOpen = next;
    if (next) onOpen?.();
    screen.classList.toggle('creation-open', next);
    trigger.setAttribute('aria-expanded', String(next));
    dismiss.hidden = !next;
    tray.inert = !next;
    settle(next ? REST_LIFT : 0);
    if (next) {
      delete tray.dataset.memoryType;
      for (const option of options) option.setAttribute('aria-pressed', 'false');
      status.textContent = '';
      surface.inert = true;
      const session = selectionSequence;
      requestAnimationFrame(() => {
        if (isOpen && session === selectionSequence && !tray.contains(document.activeElement)) options[0].focus({ preventScroll: true });
      });
    } else {
      surface.inert = false;
      onClose?.({ saved });
      setEditor(false, { resize: false });
      trigger.focus({ preventScroll: true });
    }
  }

  function setEditor(next, { resize = true } = {}) {
    if (!next) cancelExpansion();
    editing = next;
    choices.hidden = next;
    composer.hidden = !next;
    screen.classList.toggle('creation-editing', next);
    tray.setAttribute('aria-modal', String(!next));
    surface.inert = isOpen && !next;
    dismiss.hidden = !isOpen || next;
    if (resize && isOpen) settle(next ? 420 : REST_LIFT);
    if (!next && isOpen) options[0].focus({ preventScroll: true });
  }

  trigger.addEventListener('click', () => setOpen(true));
  dismiss.addEventListener('click', () => setOpen(false));
  handle.addEventListener('click', event => {
    if (suppressHandleClick && event.detail !== 0) {
      suppressHandleClick = false;
      return;
    }
    setOpen(false);
  });
  handle.addEventListener('keydown', event => {
    if (busy) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      settle(EXPANDED_LIFT);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (currentLift > REST_LIFT + 1) settle(REST_LIFT);
      else setOpen(false);
    }
  });

  // Choosing a type: a black shape grows out of the tapped pill to fill the tray, on the
  // tray's own curve, and the editor fades in as it lands.
  const EXPAND_MS = 420;
  let expanding = false, expansion = null, selectionSequence = 0;
  function cancelExpansion() {
    selectionSequence++;
    expanding = false;
    const previous = expansion;
    expansion = null;
    if (!previous) return;
    clearTimeout(previous.timer);
    previous.resolveLanded();
    previous.animation.cancel();
    previous.layer.remove();
  }
  function expandFrom(option, token) {
    const trayBox = tray.getBoundingClientRect();
    const pill = (option.querySelector('.creation-pill') || option).getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'creation-expand';
    layer.setAttribute('aria-hidden', 'true');
    tray.append(layer);
    const from = pillExpansionClip({ tray: trayBox, pill, width: tray.offsetWidth, height: tray.offsetHeight });
    const animation = layer.animate([{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 28px)' }],
      { duration: EXPAND_MS, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' });
    let resolveLanded;
    const landed = new Promise(resolve => { resolveLanded = resolve; });
    const operation = { layer, animation, token, landed, resolveLanded,
      finished: animation.finished.catch(() => {}), timer: 0 };
    operation.timer = setTimeout(() => { operation.timer = 0; resolveLanded(); }, EXPAND_MS * .62);
    expansion = operation;
    return operation;
  }

  for (const option of options) {
    option.addEventListener('click', async () => {
      if (!isOpen || editing || busy || expanding) return;
      const token = ++selectionSequence;
      const type = option.dataset.memoryType;
      tray.dataset.memoryType = type;
      for (const item of options) item.setAttribute('aria-pressed', String(item === option));
      status.textContent = `${option.innerText.trim()} selected`;
      let grow = null;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        expanding = true;
        grow = expandFrom(option, token);
        await grow.landed; // Preserve the shared motion: editor starts once the shape is mostly landed.
        if (!isOpen || token !== selectionSequence) { grow.layer.remove(); return; }
        expanding = false;
      }
      setEditor(true);
      onSelect?.(type);
      if (grow) grow.finished.then(() => {
        if (!isOpen || token !== selectionSequence || expansion !== grow) return;
        grow.animation = grow.layer.animate([{ opacity: 1 }, { opacity: 0 }],
          { duration: 260, easing: 'ease-out', fill: 'forwards' });
        return grow.animation.finished.catch(() => {});
      }).then(() => {
        grow.layer.remove();
        if (expansion === grow) expansion = null;
      });
      if (!isOpen || token !== selectionSequence) return;
      tray.dispatchEvent(new CustomEvent('memory-type-select', {
        bubbles: true,
        detail: { type, scope: screen.dataset.mapScope },
      }));
    });
  }

  document.addEventListener('keydown', event => {
    if (!isOpen || busy) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'Tab' && !editing) {
      const focusable = [handle, ...options];
      const index = focusable.indexOf(document.activeElement);
      if (index === -1 || (event.shiftKey && index === 0) || (!event.shiftKey && index === focusable.length - 1)) {
        event.preventDefault();
        focusable[event.shiftKey ? focusable.length - 1 : 0].focus({ preventScroll: true });
      }
    }
  });

  handle.addEventListener('pointerdown', event => {
    if (!isOpen || busy || event.button !== 0) return;
    suppressHandleClick = false;
    // Interrupt an opening/snap animation from its visible position, not its target.
    const matrix = new DOMMatrixReadOnly(getComputedStyle(surface).transform);
    const visibleLift = -matrix.m42;
    const scale = screen.getBoundingClientRect().height / 844;
    drag = { id: event.pointerId, startY: event.clientY, startLift: visibleLift, startBottom: 844 * matrix.a - visibleLift, scale,
      lastY: event.clientY, lastTime: event.timeStamp, velocity: 0, moved: false };
    screen.classList.add('creation-dragging');
    renderLift(visibleLift);
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const distance = (event.clientY - drag.startY) / drag.scale;
    const elapsed = Math.max(1, event.timeStamp - drag.lastTime);
    const velocity = (event.clientY - drag.lastY) / drag.scale / elapsed;
    drag.velocity = velocity * .65 + drag.velocity * .35;
    drag.lastY = event.clientY;
    drag.lastTime = event.timeStamp;
    if (Math.abs(distance) > 4) drag.moved = suppressHandleClick = true;
    const bottom = drag.startBottom + distance;
    let lift = Math.max(0, liftForBottom(bottom));
    // Gentle resistance beyond the expanded stop, without a hard edge.
    if (lift > EXPANDED_LIFT) lift = EXPANDED_LIFT + Math.min(36, (lift - EXPANDED_LIFT) * .2);
    drag.nextLift = lift;
    drag.nextBottom = bottom;
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      if (drag) renderLift(drag.nextLift ?? currentLift);
    });
  });
  function endDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const gesture = drag;
    cancelAnimationFrame(frame);
    frame = 0;
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
    if (!gesture.moved) { settle(gesture.startLift > REST_LIFT + 30 ? EXPANDED_LIFT : REST_LIFT); return; }
    const recentVelocity = event.timeStamp - gesture.lastTime < 100 ? gesture.velocity : 0;
    const projected = event.type === 'pointercancel' ? gesture.startLift
      : liftForBottom((gesture.nextBottom ?? gesture.startBottom) + recentVelocity * 140);
    const target = projected < REST_LIFT * .5 ? 0 : projected > (REST_LIFT + EXPANDED_LIFT) / 2 ? EXPANDED_LIFT : REST_LIFT;
    if (target === 0) setOpen(false);
    else settle(target);
  }
  handle.addEventListener('pointerup', endDrag);
  handle.addEventListener('pointercancel', endDrag);

  return {
    open: () => setOpen(true), close: options => setOpen(false, options),
    showChoices: () => setEditor(false),
    setBusy(value) { busy = value; handle.disabled = value; },
  };
}
