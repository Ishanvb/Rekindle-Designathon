import { escapeHTML, formatDate } from '../model.js';
import { makePrintInteractive } from './print.js';
import { createVoiceLine } from './voice.js';

// Filled MingCute back icon, as in the creation composer header.
const RETURN_ICON = '<span class="icon icon-back" aria-hidden="true"></span>';
// Triangle centroid sits exactly at the 12,12 centre (vertices 8.5,6.5 · 8.5,17.5 · 19,12),
// so no optical nudge is needed. Pause bars are centred the same way.
const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 6.5v11L19 12Z"/></svg>';
const PAUSE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7.5" y="6.5" width="3.2" height="11" rx="1.2"/><rect x="13.3" y="6.5" width="3.2" height="11" rx="1.2"/></svg>';

/** "13:35" → "1:35 PM". Original local time only: no timezone conversion. */
export function formatClockTime(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}

/**
 * One experience: date header with the place's building, photo, time,
 * voice line (play · pitch line · time) and annotation. Returns the Back
 * button and a dispose() that stops any playing voice memo.
 */
export function renderEntryDetail(page, { place, entry, buildingSrc }) {
  const date = entry.experiencedOn ? formatDate(entry.experiencedOn, { month: 'short', day: 'numeric' }) : 'Date unknown';
  page.setAttribute('aria-label', `${place.name}, ${date}`);
  page.innerHTML = `
    <header class="entry-header">
      <button class="entry-back" type="button" aria-label="Back to ${escapeHTML(place.name)}">${RETURN_ICON}</button>
      <h2>${entry.experiencedOn ? `<time datetime="${entry.experiencedOn}">${date}</time>` : date}</h2>
      ${buildingSrc ? `<img class="entry-building" src="${escapeHTML(buildingSrc)}" alt="" draggable="false">` : '<span></span>'}
    </header>
    <article class="entry-body${entry.photo ? ' has-photo' : ''}">
      ${entry.photo ? `
      <div class="entry-hero">
        <span class="entry-ground" aria-hidden="true"></span>
        <figure class="entry-photo">
          <div class="entry-photo-card" tabindex="0" role="img" aria-roledescription="movable photo"
            aria-label="${escapeHTML(entry.photo.alt || 'Photo')}. Drag to turn, pinch or scroll to resize, double-tap to lay flat.">
            <div class="entry-print-face entry-print-front"><img src="${escapeHTML(entry.photo.src)}" alt="" draggable="false"></div>
            <div class="entry-print-face entry-print-back" aria-hidden="true"><span>${escapeHTML(place.name)}</span><span>${escapeHTML(date)}</span></div>
          </div>
        </figure>
        <button class="entry-print-toggle glass" type="button" aria-pressed="false">Flat</button>
      </div>` : ''}
      <div class="entry-details">
        <div class="entry-meta">
          <button class="entry-play" type="button" aria-pressed="false">${PLAY_ICON}</button>
          <canvas class="entry-voice${entry.audio ? '' : ' is-empty'}" aria-hidden="true"></canvas>
          ${entry.time ? `<time>${formatClockTime(entry.time)}</time>` : ''}
        </div>
        ${entry.locationLabel ? `<p class="entry-location">${escapeHTML(entry.locationLabel)}${entry.locationContext ? ` · ${escapeHTML(entry.locationContext)}` : ''}</p>` : ''}
        <p class="entry-annotation">${escapeHTML(entry.annotation ?? entry.title)}</p>
      </div>
    </article>`;
  // Play ⇄ pause with the pitch line between play and time. Real playback only
  // when the entry carries a recording; audio never autoplays.
  const voice = createVoiceLine({
    canvas: page.querySelector('.entry-voice'),
    button: page.querySelector('.entry-play'),
    src: entry.audio?.src ?? null,
    playIcon: PLAY_ICON,
    pauseIcon: PAUSE_ICON,
  });
  const card = page.querySelector('.entry-photo-card');
  const print = card ? makePrintInteractive(card, { toggle: page.querySelector('.entry-print-toggle') }) : null;
  return { back: page.querySelector('.entry-back'), dispose() { voice.dispose(); print?.dispose(); } };
}

const ENTRY_MS = 520;
const RETURN_MS = 480;
// Everything on the page except the photo, which travels separately.
const CHROME = '.entry-header, .entry-ground, .entry-print-toggle, .entry-meta, .entry-annotation';
const EASE = 'cubic-bezier(.22,.8,.22,1)';

// Page animations and the floating copy have one owner. Leaving or reopening
// cancels both and restores any hidden map/photo elements synchronously.
function finishMotion(animations, signal, cleanups) {
  const completions = animations.map(animation => animation.finished);
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    signal?.removeEventListener('abort', finish);
    animations.forEach(animation => animation.cancel());
    cleanups.forEach(cleanup => cleanup());
  };
  signal?.addEventListener('abort', finish, { once: true });
  if (signal?.aborted) finish();
  return Promise.allSettled(completions).then(finish);
}

/**
 * A map tile's true square in screen space. The tile is rotated, so its
 * bounding box is larger than the tile: keep the box's centre, use its real
 * (scaled) size, and report its tilt and corner radius.
 */
function tileGeometry(tile, screen) {
  const bounds = screenRect(tile, screen);
  const style = getComputedStyle(tile);
  // Include any enlarged ancestor (e.g. a growing stack's frames), not just the tile.
  let scale = 1;
  for (let node = tile; node && node !== screen; node = node.parentElement) scale *= parseFloat(getComputedStyle(node).scale) || 1;
  const side = tile.offsetWidth * scale;
  return {
    rect: { x: bounds.x + (bounds.width - side) / 2, y: bounds.y + (bounds.height - side) / 2, width: side, height: side },
    tilt: style.getPropertyValue('--tile-tilt').trim() || '0deg',
    radius: (parseFloat(style.borderRadius) || 15) * (side / (tile.offsetWidth || side)),
  };
}

/** An element's rectangle in the 390×844 phone-screen coordinate space. */
function screenRect(element, screen) {
  const outer = screen.getBoundingClientRect();
  const scale = outer.width / 390;
  const rect = element.getBoundingClientRect();
  return { x: (rect.left - outer.left) / scale, y: (rect.top - outer.top) / scale, width: rect.width / scale, height: rect.height / scale };
}

/**
 * Entry opening motion. If a source tile is given (the enlarged map photo
 * tile), a framed copy of it expands from the tile into the page's photo frame.
 * The page backdrop fades in, and the header, time and annotation blur in.
 * Resolves when finished; reduced motion shows the page immediately.
 */
export function animateEntryIn(page, { screen, sourceTile, signal }) {
  if (signal?.aborted || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const animations = [], cleanups = [];
  animations.push(page.animate([{ backgroundColor: 'rgba(16,19,23,0)' }, { backgroundColor: '#101317' }], { duration: 320, easing: 'ease-out' }));
  for (const element of page.querySelectorAll(CHROME)) {
    animations.push(element.animate(
      [{ opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0)' }],
      { duration: 380, delay: sourceTile ? 220 : 80, easing: 'ease-out', fill: 'backwards' },
    ));
  }

  // The figure is the untransformed slot; its card carries the hovering 3D pose.
  const frame = page.querySelector('.entry-photo');
  const card = frame?.querySelector('.entry-photo-card');
  const photo = frame?.querySelector('img');
  if (frame && photo && sourceTile?.isConnected) {
    const { rect: from, tilt, radius: fromRadius } = tileGeometry(sourceTile, screen);
    const to = screenRect(frame, screen);
    const flight = document.createElement('div');
    flight.className = 'entry-flight';
    flight.innerHTML = `<img src="${escapeHTML(photo.getAttribute('src'))}" alt="" draggable="false">`;
    screen.append(flight);
    const frameVisibility = frame.style.visibility, sourceVisibility = sourceTile.style.visibility;
    frame.style.visibility = 'hidden';
    sourceTile.style.visibility = 'hidden';
    const box = r => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px` });
    // End in exactly the card's tilted pose, so the hand-off is seamless.
    const pose = card ? getComputedStyle(card).transform : 'none';
    const flightAnimation = flight.animate([
      { ...box(from), borderRadius: `${fromRadius}px`, padding: '2px', transform: `perspective(1000px) rotate(${tilt})` },
      { ...box(to), borderRadius: '18px', padding: '7px', transform: pose === 'none' ? 'none' : pose },
    ], { duration: ENTRY_MS, easing: EASE, fill: 'forwards' });
    animations.push(flightAnimation);
    cleanups.push(() => {
      frame.style.visibility = frameVisibility;
      sourceTile.style.visibility = sourceVisibility;
      flight.remove();
    });
  } else if (frame) {
    animations.push(frame.animate([{ opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 380, delay: 40, easing: 'ease-out', fill: 'backwards' }));
  }
  return finishMotion(animations, signal, cleanups);
}

/**
 * Return motion, the reverse of animateEntryIn: the print (in whatever pose the
 * user left it) flies back down into its map tile while the rest of the page
 * blurs away and the backdrop clears to reveal the sheet. Without a matching
 * tile, the print sinks and blurs out with everything else.
 */
export function animateEntryOut(page, { screen, targetTile, signal }) {
  if (signal?.aborted || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const cleanups = [];
  const animations = [
    page.animate([{ backgroundColor: '#101317' }, { backgroundColor: 'rgba(16,19,23,0)' }], { duration: 340, delay: 140, easing: 'ease-in', fill: 'forwards' }),
  ];
  for (const element of page.querySelectorAll(CHROME)) {
    animations.push(element.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(10px)' }], { duration: 240, easing: 'ease-in', fill: 'forwards' }));
  }
  const frame = page.querySelector('.entry-photo');
  const card = frame?.querySelector('.entry-photo-card');
  const photo = card?.querySelector('img');
  if (frame && photo && targetTile?.isConnected) {
    const from = screenRect(frame, screen);
    const { rect: to, tilt, radius } = tileGeometry(targetTile, screen);
    const flight = document.createElement('div');
    flight.className = 'entry-flight';
    flight.innerHTML = `<img src="${escapeHTML(photo.getAttribute('src'))}" alt="" draggable="false">`;
    screen.append(flight);
    const pose = getComputedStyle(card).transform;
    const cardVisibility = card.style.visibility, targetVisibility = targetTile.style.visibility;
    card.style.visibility = 'hidden';
    targetTile.style.visibility = 'hidden';
    const box = r => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px` });
    const flightAnimation = flight.animate([
      { ...box(from), borderRadius: '18px', padding: '7px', transform: pose === 'none' ? 'none' : pose },
      { offset: .55, filter: 'drop-shadow(0 18px 18px #0008)' },
      { ...box(to), borderRadius: `${radius}px`, padding: '2px', transform: `perspective(1000px) rotate(${tilt})`, filter: 'drop-shadow(0 0 0 #0000)' },
    ], { duration: RETURN_MS, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
    animations.push(flightAnimation);
    cleanups.push(() => {
      card.style.visibility = cardVisibility;
      targetTile.style.visibility = targetVisibility;
      flight.remove();
    });
  } else if (frame) {
    animations.push(frame.animate([{ opacity: 1, filter: 'blur(0)', transform: 'none' }, { opacity: 0, filter: 'blur(12px)', transform: 'translateY(24px) scale(.92)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' }));
  }
  return finishMotion(animations, signal, cleanups);
}
