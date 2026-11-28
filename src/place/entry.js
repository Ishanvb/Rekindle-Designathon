import { escapeHTML, formatDate } from '../model.js';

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
 * voice-note control and annotation. Audio is never autoplayed; the play
 * control toggles to pause, but no recording is attached yet.
 */
export function renderEntryDetail(page, { place, entry, buildingSrc }) {
  const date = formatDate(entry.experiencedOn, { month: 'short', day: 'numeric' });
  page.setAttribute('aria-label', `${place.name}, ${date}`);
  page.innerHTML = `
    <header class="entry-header">
      <button class="entry-back" type="button" aria-label="Back to ${escapeHTML(place.name)}">${RETURN_ICON}</button>
      <h2><time datetime="${entry.experiencedOn}">${date}</time></h2>
      <img class="entry-building" src="${escapeHTML(buildingSrc)}" alt="" draggable="false">
    </header>
    <article class="entry-body">
      ${entry.photo ? `<figure class="entry-photo"><img src="${escapeHTML(entry.photo.src)}" alt="${escapeHTML(entry.photo.alt)}" draggable="false"></figure>` : ''}
      <div class="entry-meta">
        ${entry.time ? `<time>${formatClockTime(entry.time)}</time>` : '<span></span>'}
        <button class="entry-play" type="button" aria-pressed="false" aria-label="Play voice note">${PLAY_ICON}</button>
      </div>
      <p class="entry-annotation">${escapeHTML(entry.annotation ?? entry.title)}</p>
    </article>`;
  // Play ⇄ pause toggle. Visual state only: no recording is attached yet, so
  // nothing plays (and audio never autoplays).
  const play = page.querySelector('.entry-play');
  play.addEventListener('click', () => {
    const playing = play.getAttribute('aria-pressed') !== 'true';
    play.setAttribute('aria-pressed', String(playing));
    play.setAttribute('aria-label', playing ? 'Pause voice note' : 'Play voice note');
    play.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
  });
  return page.querySelector('.entry-back');
}

const ENTRY_MS = 520;
const EASE = 'cubic-bezier(.22,.8,.22,1)';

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
export function animateEntryIn(page, { screen, sourceTile }) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const animations = [];
  animations.push(page.animate([{ backgroundColor: 'rgba(16,19,23,0)' }, { backgroundColor: '#101317' }], { duration: 320, easing: 'ease-out' }));
  for (const element of page.querySelectorAll('.entry-header, .entry-meta, .entry-annotation')) {
    animations.push(element.animate(
      [{ opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0)' }],
      { duration: 380, delay: sourceTile ? 220 : 80, easing: 'ease-out', fill: 'backwards' },
    ));
  }

  const frame = page.querySelector('.entry-photo');
  const photo = frame?.querySelector('img');
  if (frame && photo && sourceTile?.isConnected) {
    // The tile is rotated, so its bounding box is larger than the tile: keep the
    // box's centre but use the tile's real (scaled) size.
    const bounds = screenRect(sourceTile, screen);
    const side = sourceTile.offsetWidth * (parseFloat(getComputedStyle(sourceTile).scale) || 1);
    const from = { x: bounds.x + (bounds.width - side) / 2, y: bounds.y + (bounds.height - side) / 2, width: side, height: side };
    const to = screenRect(frame, screen);
    const tilt = getComputedStyle(sourceTile).getPropertyValue('--tile-tilt').trim() || '0deg';
    const fromRadius = (parseFloat(getComputedStyle(sourceTile).borderRadius) || 15) * (from.width / sourceTile.offsetWidth || 1);
    const flight = document.createElement('div');
    flight.className = 'entry-flight';
    flight.innerHTML = `<img src="${escapeHTML(photo.getAttribute('src'))}" alt="" draggable="false">`;
    screen.append(flight);
    frame.style.visibility = 'hidden';
    sourceTile.style.visibility = 'hidden';
    const box = r => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px` });
    const flightAnimation = flight.animate([
      { ...box(from), borderRadius: `${fromRadius}px`, transform: `rotate(${tilt})` },
      { ...box(to), borderRadius: '16px', transform: 'rotate(0deg)' },
    ], { duration: ENTRY_MS, easing: EASE, fill: 'forwards' });
    animations.push(flightAnimation);
    flightAnimation.finished.catch(() => {}).finally(() => {
      frame.style.visibility = '';
      flight.remove();
    });
  } else if (frame) {
    animations.push(frame.animate([{ opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 380, delay: 40, easing: 'ease-out', fill: 'backwards' }));
  }
  return Promise.allSettled(animations.map(animation => animation.finished)).then(() => {});
}
