/** A lightweight, explicit-playback detail card for memories already on the map. */
export function initMemoryViewer(container, { onOpen, onClose } = {}) {
  let opener = null;
  let media = null;
  let opened = false;
  const heading = document.createElement('h2');
  heading.id = 'memory-viewer-title';
  container.setAttribute('role', 'dialog');
  container.setAttribute('aria-labelledby', heading.id);
  container.inert = true;
  container.hidden = true;
  const dismiss = document.createElement('button');
  dismiss.className = 'memory-viewer-dismiss';
  dismiss.type = 'button';
  dismiss.setAttribute('aria-label', 'Close memory');
  dismiss.hidden = true;
  container.before(dismiss);

  function close({ restoreFocus = false } = {}) {
    if (!opened) return;
    opened = false;
    media?.pause();
    media = null;
    container.inert = true;
    container.hidden = true;
    dismiss.hidden = true;
    container.replaceChildren();
    onClose?.();
    if (restoreFocus && opener?.isConnected && !opener.inert) opener.focus({ preventScroll: true });
    opener = null;
  }

  function show(memory, trigger) {
    close();
    onOpen?.();
    opened = true;
    opener = trigger;
    const header = document.createElement('div');
    header.className = 'memory-viewer-header';
    heading.textContent = memory.type === 'audio' ? 'Voice memo' : memory.type === 'note' ? 'Note' : memory.type === 'video' ? 'Video' : 'Photo';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'memory-viewer-close';
    back.setAttribute('aria-label', 'Close memory');
    back.textContent = '×';
    back.addEventListener('click', () => close({ restoreFocus: true }));
    header.append(heading, back);
    const content = document.createElement('div');
    content.className = `memory-viewer-content memory-viewer-content--${memory.type}`;
    if (memory.type === 'note') {
      const text = document.createElement('p');
      text.className = 'memory-viewer-note';
      text.tabIndex = 0;
      text.setAttribute('aria-label', 'Note text');
      text.textContent = memory.text;
      content.append(text);
    } else if (memory.type === 'photo') {
      const image = document.createElement('img');
      image.src = memory.src;
      image.alt = memory.alt || 'Photo memory';
      content.append(image);
    } else {
      media = document.createElement(memory.type === 'audio' ? 'audio' : 'video');
      media.src = memory.src;
      media.controls = true;
      media.preload = 'metadata';
      media.setAttribute('aria-label', memory.alt || (memory.type === 'audio' ? 'Play voice memo' : 'Play video memory'));
      if (memory.type === 'video') {
        media.poster = memory.thumbnail || '';
        media.playsInline = true;
        const player = media;
        const start = Number.isFinite(memory.trimStart) ? Math.max(0, memory.trimStart) : 0;
        const end = Number.isFinite(memory.trimEnd) ? memory.trimEnd : Infinity;
        const resetRange = () => { if (player.currentTime < start || player.currentTime >= end) player.currentTime = start; };
        player.addEventListener('loadedmetadata', resetRange);
        player.addEventListener('play', resetRange);
        player.addEventListener('timeupdate', () => { if (player.currentTime >= end) { player.pause(); player.currentTime = start; } });
        player.addEventListener('seeking', () => { if (player.currentTime < start || player.currentTime > end) player.currentTime = start; });
      } else {
        const wave = document.createElement('img');
        wave.src = '/assets/media/chooser-waveform.svg';
        wave.alt = '';
        wave.className = 'memory-viewer-wave';
        content.append(wave);
      }
      content.append(media);
    }
    const place = document.createElement('p');
    place.className = 'memory-viewer-place';
    place.textContent = `${memory.ownerName ? `${memory.ownerName} · ` : ''}${memory.location?.placeName || 'Map location'}`;
    const date = document.createElement('p');
    date.className = 'memory-viewer-date';
    const calendar = memory.experienceDate ? new Date(`${memory.experienceDate}T12:00:00`) : null;
    const formatted = calendar && Number.isFinite(calendar.getTime())
      ? new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(calendar) : '';
    date.textContent = `${formatted}${memory.dateSource === 'demo' ? ' · Demo date' : memory.provenance === 'demo' ? ' · Demo' : ''}`;
    container.replaceChildren(header, content, place, date);
    container.hidden = false;
    dismiss.hidden = false;
    container.inert = false;
    back.focus({ preventScroll: true });
  }
  const dismissClick = () => close({ restoreFocus: true });
  const keydown = event => {
    if (opened && event.key === 'Escape') { event.preventDefault(); close({ restoreFocus: true }); }
  };
  dismiss.addEventListener('click', dismissClick);
  document.addEventListener('keydown', keydown);
  return { show, close, destroy() { close(); dismiss.remove(); document.removeEventListener('keydown', keydown); } };
}
