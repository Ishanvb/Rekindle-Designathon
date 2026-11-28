// Static fixtures for the demo trip (CLAUDE.md §4–5). Memories are added as the team supplies media.
// Coordinates marked `verified` were checked against Google Maps on 2026-11-28; the rest are approximate.

export const CITIES = [
  { id: 'toronto', name: 'Toronto', latitude: 43.6532, longitude: -79.3832 },
  { id: 'waterloo', name: 'Waterloo', latitude: 43.4643, longitude: -80.5204 },
  { id: 'barcelona', name: 'Barcelona', latitude: 41.3874, longitude: 2.1686 },
  { id: 'delhi', name: 'New Delhi', latitude: 28.6139, longitude: 77.209 },
];

export const PLACES = [
  { id: 'pho-tien-thanh', name: 'Pho Tien Thanh', city: 'toronto', latitude: 43.6455011, longitude: -79.4191663, category: 'restaurant', hero: true, verified: true },
  { id: 'biidaasige-park', name: 'Biidaasige Park', city: 'toronto', latitude: 43.6405, longitude: -79.354, category: 'park' },
  { id: 'basecamp-bloor-west', name: 'Basecamp Climbing Bloor West', city: 'toronto', latitude: 43.6638278, longitude: -79.4165389, category: 'climbing gym', verified: true },
  { id: 'glen-baillie', name: '8 Glen Baillie Place', city: 'toronto', latitude: 43.6538453, longitude: -79.3993153, category: 'home', verified: true },
  { id: 'stc-waterloo', name: 'Science Teaching Complex', city: 'waterloo', latitude: 43.4706, longitude: -80.5432, category: 'campus' },
  { id: 'kinton-ramen-waterloo', name: 'Kinton Ramen Waterloo', city: 'waterloo', latitude: 43.4663, longitude: -80.5228, category: 'restaurant' },
  { id: 'princess-cinemas', name: 'Princess Cinemas', city: 'waterloo', latitude: 43.4655, longitude: -80.5225, category: 'cinema' },
  { id: 'sagrada-familia', name: 'Sagrada Família', city: 'barcelona', latitude: 41.4036, longitude: 2.1744, category: 'landmark', hero: true },
  { id: 'nevermind-pub', name: 'Nevermind', city: 'barcelona', latitude: 41.3805, longitude: 2.1765, category: 'bar' },
  { id: 'encants-flea-market', name: 'Mercat dels Encants', city: 'barcelona', latitude: 41.4022, longitude: 2.1866, category: 'market' },
  { id: 'quadriga-aurora', name: "Quadriga de l'Aurora", city: 'barcelona', latitude: 41.3893, longitude: 2.1874, category: 'monument' },
  { id: 'dlf-emporio', name: 'DLF Emporio', city: 'delhi', latitude: 28.5432, longitude: 77.1563, category: 'mall' },
  { id: 'palm-green', name: 'Palm Green Hotel & Resort', city: 'delhi', latitude: 28.8, longitude: 77.133, category: 'wedding venue', hero: true },
  { id: 'gola-sizzlers', name: 'Gola Sizzlers', city: 'delhi', latitude: 28.6446, longitude: 77.121, category: 'restaurant' },
];

export const PLACEHOLDER_RENDER = 'assets/renders/placeholder.svg';

/** Picks a place's render for a CSS pixel width from the manifest (srcset-ready), or the placeholder. */
export function renderFor(manifest, id, variant = 'day') {
  const sizes = manifest?.[id]?.variants?.[variant];
  if (!sizes) return { src: PLACEHOLDER_RENDER, srcset: '', placeholder: true };
  const entries = Object.entries(sizes).sort(([a], [b]) => Number(a) - Number(b));
  const unique = new Set(entries.map(([, path]) => path));
  if (unique.size === 1) return { src: entries[0][1], srcset: '', placeholder: false }; // vector: one file serves every size
  return { src: entries[0][1], srcset: entries.map(([, path], i) => `${path} ${i + 1}x`).join(', '), placeholder: false };
}
