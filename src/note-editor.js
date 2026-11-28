// Note editor: a word-limit gauge down the left edge (green → red as the note fills)
// and @-mentions of friends, with a profile-style dropdown and blue mention text.

export const WORD_LIMIT = 250;
const MENTION_COLOR = '#0a84ff'; // Apple-style system blue (stand-in until friends have avatars/colours)

export function countWords(text) {
  return (text.match(/\S+/g) || []).length;
}

/** Gauge colour for 0…1 of the word limit: soft green, through amber, to red. */
export function limitColor(ratio) {
  const t = Math.max(0, Math.min(1, ratio));
  const hue = 138 - 134 * t ** 1.25;              // 138° green → 4° red
  const saturation = 58 + 22 * t;
  const lightness = 52 - 4 * t;
  return `hsl(${hue.toFixed(1)} ${saturation.toFixed(1)}% ${lightness.toFixed(1)}%)`;
}

/** An @-query being typed at the caret: `@` at a word start, then letters (no spaces). */
export function mentionQueryAt(text, caret) {
  const before = text.slice(0, caret);
  const match = before.match(/(^|\s)@([\p{L}\p{M}'’-]*)$/u);
  if (!match) return null;
  return { start: caret - match[2].length - 1, query: match[2] };
}

/** Completed mentions: `@Name` for a known friend, case-insensitive, ending at a word edge. */
export function findMentions(text, friends) {
  const ranges = [];
  const names = friends.map(friend => friend.name).sort((a, b) => b.length - a.length);
  const pattern = /(^|\s)@([\p{L}\p{M}'’-]+)/gu;
  for (const match of text.matchAll(pattern)) {
    const start = match.index + match[1].length;
    const typed = match[2];
    const name = names.find(candidate => typed.toLowerCase().startsWith(candidate.toLowerCase())
      && !/[\p{L}\p{M}]/u.test(typed[candidate.length] || ''));
    if (name) ranges.push({ start, end: start + 1 + name.length, name });
  }
  return ranges;
}

const escapeHTML = value => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

/** Mounts the editor into `container`. `onInput(text, mentions)` fires on every change. */
export function mountNoteEditor(container, { value = '', friends = [], onInput } = {}) {
  const root = document.createElement('div');
  root.className = 'note-editor-wrap';
  root.innerHTML = `
    <div class="note-gauge" role="meter" aria-label="Word limit" aria-valuemin="0" aria-valuemax="${WORD_LIMIT}" aria-valuenow="0"><span class="note-gauge__fill"></span></div>
    <div class="note-field">
      <div class="note-backdrop" aria-hidden="true"></div>
      <textarea class="note-editor" aria-label="Your note" placeholder="What do you want to remember?" maxlength="5000"
        data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
        role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="note-mentions"></textarea>
      <div class="note-mentions" id="note-mentions" role="listbox" aria-label="Mention a friend" hidden></div>
    </div>
  `;
  container.append(root);
  const field = root.querySelector('.note-editor');
  const backdrop = root.querySelector('.note-backdrop');
  const gauge = root.querySelector('.note-gauge');
  const fill = root.querySelector('.note-gauge__fill');
  const menu = root.querySelector('.note-mentions');
  const choices = friends.slice(0, 3);
  let lastValid = value;
  let active = 0;
  let query = null;
  let destroyed = false;
  let blurTimer = 0;
  field.value = value;

  function renderBackdrop() {
    const text = field.value;
    const mentions = findMentions(text, friends);
    // The textarea's own selection is invisible; the backdrop draws it as rounded pills.
    const selStart = field.selectionStart;
    const selEnd = field.selectionEnd;
    const selecting = document.activeElement === field && selEnd > selStart;
    const cuts = new Set([0, text.length]);
    for (const range of mentions) { cuts.add(range.start); cuts.add(range.end); }
    if (selecting) { cuts.add(selStart); cuts.add(selEnd); }
    const points = [...cuts].sort((a, b) => a - b);
    let html = '';
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b] = [points[i], points[i + 1]];
      if (a === b) continue;
      let piece = escapeHTML(text.slice(a, b));
      if (mentions.some(range => a >= range.start && b <= range.end)) piece = `<mark class="note-mention" style="color:${MENTION_COLOR}">${piece}</mark>`;
      if (selecting && a >= selStart && b <= selEnd) {
        piece = `<span class="note-selection${a === selStart ? ' is-start' : ''}${b === selEnd ? ' is-end' : ''}">${piece}</span>`;
      }
      html += piece;
    }
    // A trailing newline needs a character after it to keep the backdrop's height in step.
    html += '\u200b';
    backdrop.innerHTML = html;
    backdrop.scrollTop = field.scrollTop;
    if (selecting) placeHandles();
    lastSelection = document.activeElement === field ? `${field.selectionStart}:${field.selectionEnd}` : '';
  }

  /** Two handles: left end of the highlight's first line, right end of its last line. */
  function placeHandles() {
    const pieces = backdrop.querySelectorAll('.note-selection');
    if (!pieces.length) return;
    const origin = backdrop.getBoundingClientRect();
    const first = pieces[0].getClientRects()[0];
    const lastRects = pieces[pieces.length - 1].getClientRects();
    const last = lastRects[lastRects.length - 1];
    if (!first || !last) return;
    const handle = (kind, x, rect) => {
      const el = document.createElement('span');
      el.className = `note-handle is-${kind}`;
      el.setAttribute('aria-hidden', 'true');
      el.style.left = `${x - origin.left - 1}px`;
      el.style.top = `${rect.top - origin.top + backdrop.scrollTop}px`;
      el.style.height = `${rect.height}px`;
      backdrop.append(el);
    };
    handle('start', first.left + 4, first);   // the pill's 4px padding sits outside the text
    handle('end', last.right - 4, last);
  }

  // Redraw the rounded selection whenever it changes (drag, shift-arrows, select all).
  let selectionFrame = 0;
  let lastSelection = '';
  const onSelectionChange = () => {
    if (destroyed || selectionFrame) return;
    const next = document.activeElement === field ? `${field.selectionStart}:${field.selectionEnd}` : '';
    if (next === lastSelection) return;
    selectionFrame = requestAnimationFrame(() => {
      selectionFrame = 0;
      const key = document.activeElement === field ? `${field.selectionStart}:${field.selectionEnd}` : '';
      if (key !== lastSelection) { lastSelection = key; renderBackdrop(); }
    });
  };
  document.addEventListener('selectionchange', onSelectionChange);
  for (const type of ['select', 'pointermove', 'keyup', 'focus', 'blur']) field.addEventListener(type, onSelectionChange);

  function renderGauge() {
    const words = countWords(field.value);
    const ratio = Math.min(1, words / WORD_LIMIT);
    fill.style.height = `${(ratio * 100).toFixed(2)}%`;
    fill.style.background = limitColor(ratio);
    gauge.setAttribute('aria-valuenow', String(words));
    gauge.setAttribute('aria-valuetext', `${words} of ${WORD_LIMIT} words`);
    gauge.classList.toggle('is-near', ratio >= .85);
  }

  /** Caret position inside the field, measured by mirroring the text up to the caret. */
  function caretPoint() {
    const caret = field.selectionStart;
    const probe = document.createElement('span');
    probe.textContent = '​';
    const saved = backdrop.innerHTML;
    backdrop.textContent = field.value.slice(0, caret);
    backdrop.append(probe);
    const point = { x: probe.offsetLeft, y: probe.offsetTop - field.scrollTop, height: probe.offsetHeight };
    backdrop.innerHTML = saved;
    return point;
  }

  function renderMenu() {
    const caret = field.selectionStart === field.selectionEnd ? field.selectionStart : -1;
    query = caret >= 0 ? mentionQueryAt(field.value, caret) : null;
    const matches = query ? choices.filter(friend => friend.name.toLowerCase().startsWith(query.query.toLowerCase())) : [];
    // Once the full name is typed, the mention is complete (it turns blue); no need to keep asking.
    const complete = matches.length === 1 && matches[0].name.toLowerCase() === query.query.toLowerCase();
    if (!query || !matches.length || complete) { closeMenu(); return; }
    active = Math.min(active, matches.length - 1);
    menu.replaceChildren(...matches.map((friend, index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'note-mention-option';
      option.id = `note-mention-${friend.id}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(index === active));
      option.tabIndex = -1;
      const avatar = document.createElement('span');
      avatar.className = 'note-mention-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span');
      name.textContent = friend.name;
      option.append(avatar, name);
      // Keep focus in the textarea so typing and the caret are never interrupted.
      option.addEventListener('pointerdown', event => event.preventDefault());
      option.addEventListener('click', () => choose(friend));
      return option;
    }));
    menu.hidden = false;
    field.setAttribute('aria-expanded', 'true');
    field.setAttribute('aria-activedescendant', `note-mention-${matches[active].id}`);
    const point = caretPoint();
    const maxLeft = Math.max(0, root.querySelector('.note-field').clientWidth - menu.offsetWidth - 4);
    menu.style.left = `${Math.min(Math.max(4, point.x - 8), maxLeft)}px`;
    menu.style.top = `${point.y + point.height + 6}px`;
    menu.matches = matches;
  }

  function closeMenu() {
    menu.hidden = true;
    menu.matches = [];
    field.setAttribute('aria-expanded', 'false');
    field.removeAttribute('aria-activedescendant');
  }

  function choose(friend) {
    if (!query) return;
    const caret = field.selectionStart;
    const insert = `@${friend.name} `;
    field.setRangeText(insert, query.start, caret, 'end');
    active = 0;
    closeMenu();
    update();
    field.focus({ preventScroll: true });
  }

  function update() {
    // Words beyond the limit are refused, keeping the last note that fit.
    if (countWords(field.value) > WORD_LIMIT) {
      const caret = Math.max(0, field.selectionStart - (field.value.length - lastValid.length));
      field.value = lastValid;
      field.setSelectionRange(caret, caret);
    }
    lastValid = field.value;
    renderBackdrop();
    renderGauge();
    renderMenu();
    onInput?.(field.value, findMentions(field.value, friends).map(range => friends.find(friend => friend.name === range.name)?.id).filter(Boolean));
  }

  field.addEventListener('input', update);
  field.addEventListener('scroll', () => { backdrop.scrollTop = field.scrollTop; });
  field.addEventListener('click', renderMenu);
  field.addEventListener('keyup', event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) renderMenu(); });
  field.addEventListener('blur', () => {
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => { if (!destroyed && document.activeElement !== field) closeMenu(); }, 120);
  });
  field.addEventListener('keydown', event => {
    if (menu.hidden || !menu.matches?.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      active = (active + (event.key === 'ArrowDown' ? 1 : -1) + menu.matches.length) % menu.matches.length;
      renderMenu();
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      choose(menu.matches[active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation(); // close the dropdown, not the tray
      closeMenu();
    }
  });

  renderBackdrop();
  renderGauge();
  return { field, destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(selectionFrame);
    clearTimeout(blurTimer);
    document.removeEventListener('selectionchange', onSelectionChange);
    root.remove();
  } };
}
