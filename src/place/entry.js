import { escapeHTML, formatDate } from '../model.js';

// Curved return arrow from the user's entry mockup.
const RETURN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4.5 4.5 9 9 13.5"/><path d="M4.5 9H14a5.5 5.5 0 0 1 0 11h-3.5"/></svg>';
const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 7.2v9.6a.8.8 0 0 0 1.2.7l7.6-4.8a.8.8 0 0 0 0-1.4l-7.6-4.8A.8.8 0 0 0 9 7.2Z"/></svg>';

/** "13:35" → "1:35 PM". Original local time only: no timezone conversion. */
export function formatClockTime(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}

/**
 * One experience: date header with the place's building, photo, time,
 * voice-note control and annotation. Audio is never autoplayed; with no
 * recording attached the play control is shown but inactive.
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
        <button class="entry-play" type="button" aria-disabled="${entry.audio ? 'false' : 'true'}" aria-label="${entry.audio ? 'Play voice note' : 'No voice note added yet'}">${PLAY_ICON}</button>
      </div>
      <p class="entry-annotation">${escapeHTML(entry.annotation ?? entry.title)}</p>
    </article>`;
  return page.querySelector('.entry-back');
}
