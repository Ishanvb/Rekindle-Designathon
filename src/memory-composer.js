import { demoPhotos, demoVideos } from './demo-library.js';
import { mountAudioRecorder } from './audio-recorder.js';
import { createMediaTile } from './memory-layer.js';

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
export function initMemoryComposer(container, { onBack, onClose, onPreview, onClearPreview, onAdd, getLocation }) {
  let type;
  let selected = null;
  let noteText = '';
  let recorder = null;
  let objectURL = null;
  let generation = 0;
  let placeLabel = null;
  let busy = false;
  let viewCleanup = null;

  function clearView() {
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
    placeLabel = null;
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
    const choose = footer(`Choose ${titles[type]}`, () => review({ ...selected, location: { ...selected.location } }));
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
    const field = element('textarea', 'note-editor');
    field.placeholder = 'What do you want to remember?';
    field.setAttribute('aria-label', 'Your note');
    field.maxLength = 5000;
    field.value = noteText;
    body.append(field);
    const next = footer('Continue', () => review({ type: 'note', text: noteText.trim(), location: getLocation() }));
    next.disabled = !noteText.trim();
    field.addEventListener('input', () => { noteText = field.value; next.disabled = !noteText.trim(); });
  }

  function audio() {
    onClearPreview();
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
    const body = shell('Audio', backToChoices);
    body.classList.add('composer-audio-body');
    const current = generation;
    recorder = mountAudioRecorder(body, { onComplete({ blob, duration, mimeType }) {
      if (current !== generation) return;
      objectURL = URL.createObjectURL(blob);
      review({ type: 'audio', src: objectURL, duration, mimeType, location: getLocation() });
    } });
  }

  function trimEditor(body, video, memory) {
    const trim = element('details', 'video-trim');
    trim.append(element('summary', '', 'Trim'));
    const start = element('input');
    const end = element('input');
    for (const input of [start, end]) { input.type = 'range'; input.min = 0; input.max = memory.duration; input.step = .1; }
    start.value = memory.trimStart ?? 0;
    end.value = memory.trimEnd ?? memory.duration;
    memory.trimStart = Number(start.value);
    memory.trimEnd = Number(end.value);
    const startTime = element('output', '', time(memory.trimStart));
    const endTime = element('output', '', time(memory.trimEnd));
    for (const [name, input, output] of [['Start', start, startTime], ['End', end, endTime]]) {
      const row = element('label', 'trim-row');
      row.append(element('span', '', name), input, output);
      trim.append(row);
    }
    start.addEventListener('input', () => {
      memory.trimStart = Math.min(Number(start.value), memory.trimEnd - .5);
      start.value = memory.trimStart;
      startTime.textContent = time(memory.trimStart);
      video.currentTime = memory.trimStart;
    });
    end.addEventListener('input', () => {
      memory.trimEnd = Math.max(Number(end.value), memory.trimStart + .5);
      end.value = memory.trimEnd;
      endTime.textContent = time(memory.trimEnd);
      if (video.currentTime > memory.trimEnd) video.currentTime = memory.trimStart;
    });
    video.addEventListener('timeupdate', () => {
      if (video.currentTime >= memory.trimEnd) { video.pause(); video.currentTime = memory.trimStart; }
    });
    video.addEventListener('play', () => {
      if (video.currentTime < memory.trimStart || video.currentTime >= memory.trimEnd) video.currentTime = memory.trimStart;
    });
    body.append(trim);
  }

  function review(memory) {
    const body = shell(titles[type], () => {
      if (type === 'note') note();
      else if (type === 'audio') audio();
      else library();
    });
    container.dataset.view = 'review';
    body.classList.add('composer-review');
    const preview = element('div', 'review-art');
    preview.append(createMediaTile(memory, { size: 108 }));
    if (type === 'video') {
      const video = element('video', 'review-video');
      video.src = memory.src;
      video.poster = memory.thumbnail;
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      // A compact tile remains the consistent origin of the placement animation.
      preview.classList.add('review-art--video');
      body.append(preview, video);
      trimEditor(body, video, memory);
    } else {
      body.append(preview);
      if (type === 'audio') {
        const player = element('audio', 'review-audio');
        player.src = memory.src;
        player.controls = true;
        body.append(player);
      }
      if (type === 'note') body.append(element('p', 'note-review', memory.text));
    }
    const location = element('div', 'review-location');
    placeLabel = element('p', '', memory.location.placeName || 'Selected location');
    location.append(placeLabel, element('span', '', 'Move map to adjust'));
    body.append(location);
    const error = element('p', 'composer-error');
    error.setAttribute('role', 'alert');
    error.hidden = true;
    body.append(error);
    const add = footer(`Add ${titles[type]}`, async () => {
      if (busy) return;
      busy = true;
      const current = generation;
      add.textContent = 'Adding…';
      for (const control of container.querySelectorAll('button,input,summary')) control.setAttribute('disabled', '');
      container.setAttribute('aria-busy', 'true');
      try {
        const finalLocation = getLocation(memory.location);
        await onAdd({ ...memory, location: finalLocation, scope: 'personal' }, preview.querySelector('.media-tile'));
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
        add.textContent = `Add ${titles[type]}`;
        for (const control of container.querySelectorAll('[disabled]')) control.removeAttribute('disabled');
      } finally { container.removeAttribute('aria-busy'); }
    });
    // Geographic positioning completes before the confirmation can be sent.
    add.disabled = true;
    const current = generation;
    Promise.resolve(onPreview(memory)).then(() => {
      if (current === generation && add.isConnected) add.disabled = false;
    }).catch(() => {
      if (current !== generation || !error.isConnected) return;
      error.textContent = 'The map isn’t ready. Try again in a moment.';
      error.hidden = false;
    });
  }

  return {
    open(nextType) {
      reset();
      type = nextType;
      if (type === 'note') note();
      else if (type === 'audio') audio();
      else library();
    },
    updateLocation(location) { if (placeLabel) placeLabel.textContent = location.placeName || 'Selected location'; },
    reset,
  };
}
