/**
 * The entry photo as a handleable print. One pose drives the card's CSS
 * variables (see .entry-photo-card in entry.css):
 *   drag            turn it in 3D; flick sideways to spin (paper back shows place/date)
 *   pinch / wheel   resize        two-finger twist   rotate flat on the page
 *   two-finger drag or Shift+drag   pan
 *   double-tap, the Flat button (shown once moved), F or Enter   snap flat ⇄ back to its hovering pose
 *   arrows turn · +/− resize · 0 restores the pose
 */
export const HOVER_POSE = Object.freeze({ rx: 10, ry: -8, rz: -2.5, s: 1, tx: 0, ty: 0 });

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const near = (a, b, tolerance = .5) => Math.abs(a - b) < tolerance;
const facing = ry => ((ry % 360) + 540) % 360 - 180; // -180…180, 0 = front

/** Flat pose that keeps the current number of full turns, so it never spins backwards. */
export function flatPose(pose) {
  return { rx: 0, ry: Math.round(pose.ry / 360) * 360, rz: 0, s: 1, tx: 0, ty: 0 };
}

/** Untouched: the hovering pose it opened in (any whole number of turns). */
export function isHoverPose(pose) {
  return near(pose.rx, HOVER_POSE.rx) && near(facing(pose.ry), HOVER_POSE.ry) && near(facing(pose.rz), HOVER_POSE.rz)
    && near(pose.s, 1, .02) && near(pose.tx, 0, 1) && near(pose.ty, 0, 1);
}

export function isFlat(pose) {
  return near(pose.rx, 0) && near(facing(pose.ry), 0) && near(facing(pose.rz), 0)
    && near(pose.s, 1, .02) && near(pose.tx, 0, 1) && near(pose.ty, 0, 1);
}

export function makePrintInteractive(card, { toggle } = {}) {
  const pose = { ...HOVER_POSE };
  const pointers = new Map(), listeners = [];
  const listen = (element, type, handler, options) => { if (!element) return; element.addEventListener(type, handler, options); listeners.push(() => element.removeEventListener(type, handler, options)); };
  let pinch = null;
  let last = null;
  let moved = 0;
  let velocity = 0;
  let spinFrame = 0;
  let lastTap = 0;
  let settleTimer = 0;
  const screenScale = () => (card.closest('.screen')?.getBoundingClientRect().width || 390) / 390;

  function apply() {
    card.style.setProperty('--rx', `${pose.rx}deg`);
    card.style.setProperty('--ry', `${pose.ry}deg`);
    card.style.setProperty('--rz', `${pose.rz}deg`);
    card.style.setProperty('--s', String(pose.s));
    card.style.setProperty('--tx', `${pose.tx}px`);
    card.style.setProperty('--ty', `${pose.ty}px`);
    const flat = isFlat(pose);
    card.classList.toggle('is-flat', flat);
    card.classList.toggle('is-back', Math.abs(facing(pose.ry)) > 90);
    if (toggle) {
      // Only offered once the photo has been played with; back at its
      // original hovering pose there is nothing to flatten or restore.
      // Flat already needs no control (double-tap or F still tilts it back).
      toggle.hidden = flat || (isHoverPose(pose) && !card.classList.contains('is-handled'));
      toggle.textContent = flat ? 'Tilt' : 'Flat';
      toggle.setAttribute('aria-pressed', String(flat));
      toggle.setAttribute('aria-label', flat ? 'Tilt the photo' : 'Lay the photo flat');
    }
  }

  function stopSpin() { cancelAnimationFrame(spinFrame); spinFrame = 0; }

  /** Animated move to a pose (CSS transition on the variables' transform). */
  function settle(target) {
    stopSpin();
    clearTimeout(settleTimer);
    card.classList.add('is-settling');
    Object.assign(pose, target);
    apply();
    settleTimer = setTimeout(() => card.classList.remove('is-settling'), 520);
  }

  const toggleFlat = () => settle(isFlat(pose) ? { ...HOVER_POSE, ry: HOVER_POSE.ry + flatPose(pose).ry } : flatPose(pose));

  function spin() {
    if (!card.isConnected || Math.abs(velocity) < .01) { spinFrame = 0; return; }
    pose.ry += velocity * 16 * .45;
    velocity *= .95;
    apply();
    spinFrame = requestAnimationFrame(spin);
  }

  function pinchState() {
    const [a, b] = [...pointers.values()];
    return { distance: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  listen(card, 'pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    stopSpin();
    try { card.setPointerCapture(event.pointerId); } catch { /* synthetic or already-released pointer */ }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    card.classList.add('is-handled');
    if (pointers.size === 1) { last = { x: event.clientX, y: event.clientY, t: event.timeStamp }; moved = 0; velocity = 0; }
    if (pointers.size === 2) pinch = { ...pinchState(), s: pose.s, rz: pose.rz, tx: pose.tx, ty: pose.ty };
  });

  listen(card, 'pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const k = screenScale();
    if (pointers.size >= 2 && pinch) {
      const now = pinchState();
      pose.s = clamp(pinch.s * now.distance / Math.max(1, pinch.distance), .7, 1.8);
      pose.rz = pinch.rz + (now.angle - pinch.angle);
      pose.tx = clamp(pinch.tx + (now.x - pinch.x) / k, -90, 90);
      pose.ty = clamp(pinch.ty + (now.y - pinch.y) / k, -70, 70);
      moved = 99;
    } else if (last) {
      const dx = (event.clientX - last.x) / k;
      const dy = (event.clientY - last.y) / k;
      const dt = Math.max(1, event.timeStamp - last.t);
      moved += Math.abs(dx) + Math.abs(dy);
      if (event.shiftKey) {
        pose.tx = clamp(pose.tx + dx, -90, 90);
        pose.ty = clamp(pose.ty + dy, -70, 70);
      } else {
        pose.ry += dx * .45;
        pose.rx = clamp(pose.rx - dy * .45, -70, 70);
        // Capped so even a hard fling spins about one turn, not several.
        velocity = clamp(velocity * .4 + (dx / dt) * .6, -3, 3);
      }
      last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
    }
    apply();
  });

  function release(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size === 1) {
      const [rest] = pointers.values();
      last = { x: rest.x, y: rest.y, t: event.timeStamp };
      pinch = null;
      return;
    }
    if (pointers.size) return;
    pinch = null;
    card.classList.remove('is-handled');
    apply();
    if (moved < 6) {
      // A tap: two in quick succession lay it flat (or tilt it back up).
      if (event.timeStamp - lastTap < 320) { lastTap = 0; toggleFlat(); } else lastTap = event.timeStamp;
      return;
    }
    lastTap = 0;
    if (Math.abs(velocity) > .25 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) spinFrame = requestAnimationFrame(spin);
  }
  listen(card, 'pointerup', release);
  listen(card, 'pointercancel', release);

  listen(card, 'wheel', event => {
    event.preventDefault();
    stopSpin();
    pose.s = clamp(pose.s * (1 - event.deltaY * .0015), .7, 1.8);
    apply();
  }, { passive: false });

  listen(card, 'keydown', event => {
    const turns = { ArrowLeft: ['ry', -10], ArrowRight: ['ry', 10], ArrowUp: ['rx', 10], ArrowDown: ['rx', -10] }[event.key];
    if (turns) {
      event.preventDefault();
      settle({ [turns[0]]: turns[0] === 'rx' ? clamp(pose.rx + turns[1], -70, 70) : pose.ry + turns[1] });
    } else if (event.key === '+' || event.key === '=') { event.preventDefault(); settle({ s: clamp(pose.s * 1.1, .7, 1.8) }); }
    else if (event.key === '-') { event.preventDefault(); settle({ s: clamp(pose.s / 1.1, .7, 1.8) }); }
    else if (event.key === '0') { event.preventDefault(); settle({ ...HOVER_POSE, ry: HOVER_POSE.ry + flatPose(pose).ry }); }
    else if (event.key === 'f' || event.key === 'F' || event.key === 'Enter') { event.preventDefault(); toggleFlat(); }
  });

  listen(toggle, 'click', toggleFlat);
  apply();
  return { pose, toggleFlat, settle, dispose() { stopSpin(); clearTimeout(settleTimer); pointers.clear(); listeners.forEach(remove => remove()); } };
}
