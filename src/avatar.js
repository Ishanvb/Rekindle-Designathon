// Stick-figure avatars (DECISIONS, "Stick-figure avatars"). Each person is a small
// black stick figure whose head is their profile picture: a drawn face with eyes and
// one of three hairstyles. They replace the round friend pins on the map (your own
// position stays the blue dot). Customising is not built yet; hair is assigned per person for now.
//
// Every stroke is drawn twice: a pale halo underneath, then black on top, so the
// figure reads as black but stays visible on the dark map.

export const HAIRSTYLES = ['strands', 'bangs', 'long'];

/** A stable hairstyle for someone without one chosen yet (until customisation exists). */
export function hairFor(person) {
  if (person?.hair && HAIRSTYLES.includes(person.hair)) return person.hair;
  if (person?.self) return 'strands';
  let h = 0;
  for (const ch of String(person?.id ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HAIRSTYLES[h % HAIRSTYLES.length];
}

// Drawn on a 40 × 60 grid: head centred at (20, 14), radius 9; feet at y = 58.
const HAIR = {
  // Three single strands: one straight up from the crown, two leaning left.
  strands: '<path d="M20 5 L20.6 -0.5"/><path d="M16.6 5.8 L12.6 1.2"/><path d="M13.6 8.2 L8.4 4.8"/>',
  // A drawn fringe across the forehead, with a pointed lower edge.
  bangs: '<path class="fill" d="M11.2 12.6 A9 9 0 0 1 28.8 12.6 L26.6 10.6 L24.6 13 L22.4 10.4 L20 13.2 L17.6 10.4 L15.4 13 L13.4 10.6 Z"/>',
  // Long hair: over the crown and falling past the head on both sides to the shoulders.
  long: '<path class="fill" d="M10.6 14 A9.4 9.4 0 0 1 29.4 14 L29.4 27.5 Q28.6 29 27.2 27.5 L27.2 15.6 A7.2 7.2 0 0 0 12.8 15.6 L12.8 27.5 Q11.4 29 10.6 27.5 Z"/>',
};

/**
 * SVG markup for one stick figure. `hair`: 'strands' | 'bangs' | 'long'.
 * `variant: 'head'` draws only the head (for tight spaces such as cluster bubbles).
 */
export function avatarSvg({ hair = 'strands', variant = 'full', label = '' } = {}) {
  const style = HAIR[hair] ? hair : 'strands';
  const head = `<circle class="face" cx="20" cy="14" r="9"/>${HAIR[style]}<circle class="eye" cx="16.8" cy="14.6" r="1.25"/><circle class="eye" cx="23.2" cy="14.6" r="1.25"/>`;
  const body = '<path d="M20 23 L20 41"/><path d="M20 28 L11 35"/><path d="M20 28 L29 35"/><path d="M20 41 L13 57"/><path d="M20 41 L27 57"/>';
  const viewBox = variant === 'head' ? '7 -2 26 27' : '0 -2 40 62';
  const art = variant === 'head' ? head : `${head}${body}`;
  const a11y = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true"';
  return `<svg class="stick-avatar stick-avatar--${style}" viewBox="${viewBox}" ${a11y}><g class="halo">${art}</g><g class="ink">${art}</g></svg>`;
}
