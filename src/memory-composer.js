import { demoPhotos, demoVideos } from './demo-library.js';
import { mountAudioRecorder } from './audio-recorder.js';
import { mountNoteEditor } from './note-editor.js';
import { DEMO_FRIENDS } from './demo-friends.js';
import { searchPlaces } from './geocoder.js';
import { resolveMediaDate } from './media-metadata.js';
import { localToday, isCalendarDate } from './model.js';
import { PLACES } from './places.js';

const NOTE_PLACE = PLACES.find(place => place.id === 'stc-waterloo');

const titles = { photo: 'Photo', note: 'Note', audio: 'Audio', video: 'Video' };
const time = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(text, className, action) {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

/** One editor surface; drafts and microphone capture never outlive the tray. */
export function initMemoryComposer(container, { onBack, onClose, onPreview, onReview, onClearPreview, onAdd, getLocation }) {
  let type;
  let selected = null;
  let noteText = '';
  let recorder = null;
  let objectURL = null;
  let generation = 0;
  let busy = false;
  let viewCleanup = null;
  let updateLocationView = null;
  let viewGeneration = 0;

  function clearView() {
    viewGeneration++;
    updateLocationView = null;
    viewCleanup?.();
    viewCleanup = null;
    recorder?.destroy();
    recorder = null;
    for (const media of container.querySelectorAll('video,audio')) {
      media.pause();
      media.removeAttribute('src');
      media.load();
    }
    container.replaceChildren();
  }

  function reset() {
    generation++;
    clearView();
    onClearPreview();
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
    selected = null;
    noteText = '';
    busy = false;
  }

  function shell(title, back) {
    clearView();
    const header = element('div', 'composer-header');
    const backButton = button('', 'composer-back', back);
    backButton.setAttribute('aria-label', 'Back');
    const icon = element('span', 'icon icon-back');
    icon.setAttribute('aria-hidden', 'true');
    backButton.append(icon);
    header.append(backButton, element('h2', '', title));
    const body = element('div', 'composer-body');
    container.append(header, body);
    container.dataset.view = type;
    requestAnimationFrame(() => header.querySelector('button')?.focus({ preventScroll: true }));
    return body;
  }

  function footer(text, action) {
    const footer = element('div', 'composer-footer');
    const primary = button(text, 'composer-primary', action);
    footer.append(primary);
    container.append(footer);
    return primary;
  }

  function backToChoices() { reset(); onBack(); }

  function library() {
    onClearPreview();
    const items = type === 'photo' ? demoPhotos : demoVideos;
    const body = shell(type === 'photo' ? 'Photos' : 'Videos', backToChoices);
    body.classList.add('composer-library');
    const grid = element('div', `media-library${type === 'video' ? ' media-library--video' : ''}`);
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', `Demo ${type} library`);
    const scroll = element('div', 'library-scroll');
    scroll.append(grid);
    body.append(scroll);
    // Layers stay fixed while thumbnails scroll beneath the soft boundaries.
    for (const edge of ['top', 'bottom']) {
      const blur = element('div', `library-edge library-edge--${edge}`);
      blur.setAttribute('aria-hidden', 'true');
      blur.append(element('span'), element('span'), element('span'));
      body.append(blur);
    }
    function syncEdges() {
      body.classList.toggle('library-scrolled', scroll.scrollTop > 2);
      body.classList.toggle('library-more', scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 2);
    }
    scroll.addEventListener('scroll', syncEdges, { passive: true });
    const choose = footer(`Choose ${titles[type]}`, async () => {
      const memory = selected;
      const currentView = viewGeneration;
      choose.disabled = true;
      const date = await resolveMediaDate(memory);
      if (currentView !== viewGeneration) return;
      chooseLocation({ ...memory, ...date, location: { ...memory.location } });
    });
    choose.disabled = !selected;
    for (const item of items) {
      const cell = button('', 'library-item', () => {
        selected = item;
        for (const option of grid.children) option.setAttribute('aria-pressed', String(option === cell));
        choose.disabled = false;
      });
      cell.setAttribute('aria-label', item.alt);
      cell.setAttribute('aria-pressed', String(selected?.id === item.id));
      const image = element('img');
      image.src = item.thumbnail;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.alt = '';
      image.draggable = false;
      cell.append(image, element('span', 'library-check', '✓'));
      if (type === 'video') {
        const shade = element('span', 'library-duration-shade');
        shade.setAttribute('aria-hidden', 'true');
        cell.append(shade, element('span', 'library-duration', time(item.duration)));
      }
      grid.append(cell);
    }
    requestAnimationFrame(syncEdges);
    const resize = new ResizeObserver(syncEdges);
    resize.observe(scroll);
    viewCleanup = () => resize.disconnect();
  }

  function note() {
    onClearPreview();
    const body = shell('Note', backToChoices);
    body.classList.add('composer-note-body');
    let mentions = [];
    const next = footer('Continue', () => chooseLocation({ type: 'note', text: noteText.trim(), ...(mentions.length ? { mentions } : {}), location: { longitude: NOTE_PLACE.longitude, latitude: NOTE_PLACE.latitude, placeName: NOTE_PLACE.name, context: 'University of Waterloo', nameSource: 'team' }, experienceDate: localToday(), dateSource: 'user' }));
    next.disabled = !noteText.trim();
    const editor = mountNoteEditor(body, {
      value: noteText,
      friends: DEMO_FRIENDS,
      onInput(text, ids) { noteText = text; mentions = ids; next.disabled = !noteText.trim(); },
    });
    viewCleanup = () => editor.destroy();
  }

  function audio() {
    onClearPreview();
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
    const body = shell('Audio', backToChoices);
    body.classList.add('composer-audio-body');
    const current = generation;
    recorder = mountAudioRecorder(body, { onComplete({ blob, duration, mimeType, transcript }) {
      if (current !== generation) return;
      objectURL = URL.createObjectURL(blob);
      chooseLocation({ type: 'audio', src: objectURL, duration, mimeType, ...(transcript ? { transcript } : {}), location: getLocation(), experienceDate: localToday(), dateSource: 'user' });
    } });
  }

  function returnToMedia() {
    if (type === 'note') note();
    else if (type === 'audio') audio();
    else library();
  }

  function chooseLocation(memory) {
    const body = shell('Location', returnToMedia);
    container.dataset.view = 'location';
    body.classList.add('composer-location');
    const view = viewGeneration;
    let selectedPlace = { ...memory.location };
    let searchController;
    let searchTimer;
    let searchVersion = 0;
    let positionVersion = 0;
    const form = element('form', 'location-search');
    const searchIcon = element('span', 'location-search-icon');
    searchIcon.setAttribute('aria-hidden', 'true');
    const input = element('input');
    input.type = 'search';
    input.placeholder = 'Search for a place';
    input.setAttribute('aria-label', 'Search for a place');
    input.autocomplete = 'off';
    input.spellcheck = false;
    const submit = button('', 'location-search-submit', () => {});
    submit.type = 'submit';
    submit.setAttribute('aria-label', 'Search places');
    submit.append(searchIcon);
    form.append(input, submit);
    const results = element('div', 'location-results');
    const currentRow = button('', 'location-current', () => {
      input.value = '';
      clearTimeout(searchTimer);
      searchVersion++;
      searchController?.abort();
      results.replaceChildren();
      note.hidden = true;
    });
    const target = element('span', 'location-target');
    target.setAttribute('aria-hidden', 'true');
    const currentText = element('span', 'location-result-text');
    const currentName = element('strong', '', selectedPlace.placeName || 'Map location');
    const currentContext = element('span', '', selectedPlace.context || 'Move the map to adjust');
    currentText.append(currentName, currentContext);
    currentRow.append(target, currentText, element('span', 'location-selected', '✓'));
    const note = element('p', 'location-search-status');
    note.setAttribute('role', 'status');
    note.hidden = true;
    body.append(form, currentRow, results, note);
    const error = element('p', 'composer-error');
    error.setAttribute('role', 'alert');
    error.hidden = true;
    body.append(error);
    // No review or trim step: choosing the place adds the memory there straight away.
    const choose = footer('Choose location', () => {
      memory.location = { ...selectedPlace };
      void addToMap(memory, choose, error);
    });
    choose.disabled = true;

    updateLocationView = (location, { pending = false } = {}) => {
      selectedPlace = { ...location };
      currentName.textContent = location.placeName || 'Map location';
      currentContext.textContent = pending ? 'Finding this spot…' : location.context || 'Move the map to adjust';
      currentRow.classList.toggle('location-current--pending', pending);
      choose.disabled = pending;
    };
    async function position(location) {
      const revision = ++positionVersion;
      choose.disabled = true;
      updateLocationView?.(location, { pending: true });
      try {
        const resolved = await onPreview({ ...memory, location });
        if (view !== viewGeneration || revision !== positionVersion) return;
        if (resolved) updateLocationView?.(resolved);
      } catch {
        if (view !== viewGeneration || revision !== positionVersion) return;
        note.textContent = 'The map isn’t ready. Try again in a moment.';
        note.hidden = false;
      }
    }
    async function search() {
      clearTimeout(searchTimer);
      const query = input.value.trim();
      const request = ++searchVersion;
      searchController?.abort();
      results.replaceChildren();
      note.hidden = true;
      if (query.length < 2) return;
      searchController = new AbortController();
      note.textContent = 'Searching…';
      note.hidden = false;
      try {
        const places = await searchPlaces(query, { near: selectedPlace, signal: searchController.signal });
        if (view !== viewGeneration || request !== searchVersion) return;
        note.hidden = places.length > 0;
        note.textContent = 'No places found';
        for (const place of places) {
          const row = button('', 'location-result', () => {
            searchVersion++;
            searchController?.abort();
            input.value = '';
            input.blur();
            results.replaceChildren();
            note.hidden = true;
            void position(place);
          });
          const dot = element('span', 'location-result-dot');
          dot.setAttribute('aria-hidden', 'true');
          const copy = element('span', 'location-result-text');
          copy.append(element('strong', '', place.placeName), element('span', '', place.context));
          row.append(dot, copy);
          results.append(row);
        }
      } catch (error) {
        if (view !== viewGeneration || request !== searchVersion || searchController.signal.aborted) return;
        note.textContent = 'Search is unavailable. You can still choose on the map.';
      }
    }
    form.addEventListener('submit', event => { event.preventDefault(); void search(); });
    input.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchVersion++;
      searchController?.abort();
      searchTimer = setTimeout(search, 700);
    });
    viewCleanup = () => { clearTimeout(searchTimer); searchVersion++; searchController?.abort(); };
    void position(selectedPlace);
  }

  /** Places the memory at its chosen location; the tile flies in from the draft marker. */
  async function addToMap(memory, control, error) {
    if (busy) return;
    busy = true;
    const current = generation;
    if (!isCalendarDate(memory.experienceDate)) { memory.experienceDate = localToday(); memory.dateSource = 'user'; }
    control.textContent = 'Adding…';
    for (const node of container.querySelectorAll('button,input')) node.setAttribute('disabled', '');
    container.setAttribute('aria-busy', 'true');
    onReview?.(memory); // lock the map on the chosen spot while the tile lands
    try {
      await onAdd({ ...memory, scope: 'personal', addedAt: new Date().toISOString() });
      if (current !== generation) return;
      // The placed memory now owns its URL for this session.
      objectURL = null;
      reset();
      onClose({ saved: true });
    } catch {
      if (current !== generation) return;
      busy = false;
      error.textContent = 'Couldn’t place it. Try again.';
      error.hidden = false;
      control.textContent = 'Choose location';
      for (const node of container.querySelectorAll('[disabled]')) node.removeAttribute('disabled');
    } finally { container.removeAttribute('aria-busy'); }
  }

  return {
    open(nextType) {
      reset();
      type = nextType;
      if (type === 'note') note();
      else if (type === 'audio') audio();
      else library();
    },
    updateLocation(location, options) { updateLocationView?.(location, options); },
    reset,
  };
}
