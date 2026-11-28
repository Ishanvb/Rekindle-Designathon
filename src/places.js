// Static fixtures for the demo trip (CLAUDE.md §4–5). Memories are added as the team supplies media.
// Coordinates marked `verified` were checked against Google Maps on 2026-11-28; the rest are approximate.
// This is the single place list: `npm run render` (scripts/render.mjs) reads it too.
//   render        static miniature image the site loads (generated ahead of time, committed)
//   renderSource  reference photo for generation (exterior, no people): a committed copy in assets/memories/
//                 when one qualifies, else a Street View screenshot in gitignored work/sources/
//   renderTextOnly  a well-known landmark that may be generated from `renderDetails` alone
//   renderDetails the key details the shared prompt template describes

export const CITIES = [
  { id: 'toronto', name: 'Toronto', latitude: 43.6532, longitude: -79.3832 },
  { id: 'waterloo', name: 'Waterloo', latitude: 43.4643, longitude: -80.5204 },
  { id: 'barcelona', name: 'Barcelona', latitude: 41.3874, longitude: 2.1686 },
  { id: 'delhi', name: 'New Delhi', latitude: 28.6139, longitude: 77.209 },
];

export const PLACES = [
  { id: 'pho-tien-thanh', name: 'Pho Tien Thanh', city: 'toronto', latitude: 43.6455011, longitude: -79.4191663, category: 'restaurant', hero: true, verified: true , render: 'assets/renders/pho-tien-thanh.webp', renderSource: 'work/sources/pho-tien-thanh.jpg',
    renderDetails: "The small Vietnamese pho restaurant storefront Pho Tien Thanh on Ossington Avenue, Toronto, including the neon \"I LOVE PHO FOREVER\" sign in its front window" },
  { id: 'biidaasige-park', name: 'Biidaasige Park', city: 'toronto', latitude: 43.6405, longitude: -79.354, category: 'park' , render: 'assets/renders/biidaasige-park.webp', renderSource: 'assets/memories/biidaasige-park/park.jpg',
    renderDetails: "The two tapered, round-topped cream towers with rows of long vertical slot openings in Biidaasige Park on Toronto's Port Lands waterfront (the larger in front, the smaller behind to the right), among the park's planting and a low wooden picket fence" },
  { id: 'basecamp-bloor-west', name: 'Basecamp Climbing Bloor West', city: 'toronto', latitude: 43.6638278, longitude: -79.4165389, category: 'climbing gym', verified: true , render: 'assets/renders/basecamp-bloor-west.webp', renderSource: 'work/sources/basecamp-bloor-west.jpg',
    renderDetails: "The street front of Basecamp Climbing gym at 677 Bloor Street West, Toronto, with its signage" },
  { id: 'glen-baillie', name: '8 Glen Baillie Place', city: 'toronto', latitude: 43.6538453, longitude: -79.3993153, category: 'home', verified: true , render: 'assets/renders/glen-baillie.webp', renderSource: 'work/sources/glen-baillie.jpg',
    renderDetails: "The low-rise residential building at 8 Glen Baillie Place, a laneway in Toronto's Chinatown" },
  { id: '77-mutual-street', name: '77 Mutual Street', city: 'toronto', latitude: 43.6562424, longitude: -79.3752509, category: 'dinner', verified: true , render: 'assets/renders/77-mutual-street.webp', renderSource: 'work/sources/77-mutual-street.jpg',
    renderDetails: "The modern residential condominium tower at 77 Mutual Street in downtown Toronto, a glass tower over a podium clad in grey glass and spandrel panels" },
  { id: 'stc-waterloo', name: 'Science Teaching Complex', city: 'waterloo', latitude: 43.4706, longitude: -80.5432, category: 'campus' , render: 'assets/renders/stc-waterloo.webp', renderSource: 'work/sources/stc-waterloo.jpg',
    renderDetails: "The Science Teaching Complex (STC) academic building at the University of Waterloo" },
  { id: 'kinton-ramen-waterloo', name: 'Kinton Ramen Waterloo', city: 'waterloo', latitude: 43.4663, longitude: -80.5228, category: 'restaurant' , render: 'assets/renders/kinton-ramen-waterloo.webp', renderSource: 'work/sources/kinton-ramen-waterloo.jpg',
    renderDetails: "The Kinton Ramen restaurant storefront at 31 King Street North, Waterloo, Ontario, with its signage" },
  { id: 'princess-cinemas', name: 'Princess Cinemas', city: 'waterloo', latitude: 43.4655, longitude: -80.5225, category: 'cinema' , render: 'assets/renders/princess-cinemas.webp', renderSource: 'work/sources/princess-cinemas.jpg',
    renderDetails: "The Princess Cinemas independent movie theatre in uptown Waterloo, Ontario, with its marquee and signage" },
  { id: 'sagrada-familia', name: 'Sagrada Família', city: 'barcelona', latitude: 41.4036, longitude: 2.1744, category: 'landmark', hero: true , render: 'assets/renders/sagrada-familia.webp', renderSource: 'assets/memories/sagrada-familia/sagrada.jpg', renderTextOnly: true,
    renderDetails: "The Basílica de la Sagrada Família in Barcelona, with its spires, the Nativity façade and its stone colour; the construction cranes omitted" },
  { id: 'nevermind-pub', name: 'Nevermind', city: 'barcelona', latitude: 41.3805, longitude: 2.1765, category: 'bar' , render: 'assets/renders/nevermind-pub.webp', renderSource: 'work/sources/nevermind-pub.jpg',
    renderDetails: "The street front of the Nevermind skate bar in Barcelona's Gothic Quarter, set in its narrow old stone building" },
  { id: 'encants-flea-market', name: 'Mercat dels Encants', city: 'barcelona', latitude: 41.4022, longitude: 2.1866, category: 'market' , render: 'assets/renders/encants-flea-market.webp', renderSource: 'work/sources/encants-flea-market.jpg', renderTextOnly: true,
    renderDetails: "The Mercat dels Encants flea market in Barcelona: the tiered, open market platforms beneath its huge angled, mirrored canopy roof" },
  { id: 'quadriga-aurora', name: "Quadriga de l'Aurora", city: 'barcelona', latitude: 41.3893, longitude: 2.1874, category: 'monument' , render: 'assets/renders/quadriga-aurora.webp', renderSource: 'assets/memories/quadriga-aurora/horse-poster.jpg', renderTextOnly: true,
    renderDetails: "The Cascada monumental fountain in Parc de la Ciutadella, Barcelona, crowned by the gilded Quadriga de l'Aurora (a chariot drawn by four horses)" },
  { id: 'dlf-emporio', name: 'DLF Emporio', city: 'delhi', latitude: 28.5432, longitude: 77.1563, category: 'mall' , render: 'assets/renders/dlf-emporio.webp', renderSource: 'work/sources/dlf-emporio.jpg',
    renderDetails: "The DLF Emporio luxury shopping mall building in Vasant Kunj, New Delhi, with its entrance and signage" },
  { id: 'palm-green', name: 'Palm Green Hotel & Resort', city: 'delhi', latitude: 28.8, longitude: 77.133, category: 'wedding venue', hero: true , render: 'assets/renders/palm-green.webp', renderSource: 'work/sources/palm-green.jpg',
    renderDetails: "The Palm Green Hotel & Resort wedding venue on GT Karnal Road, Alipur, Delhi, with its entrance and signage" },
  { id: 'gola-sizzlers', name: 'Gola Sizzlers', city: 'delhi', latitude: 28.6446, longitude: 77.121, category: 'restaurant' , render: 'assets/renders/gola-sizzlers.webp', renderSource: 'work/sources/gola-sizzlers.jpg',
    renderDetails: "The Gola Sizzlers restaurant storefront in Rajouri Garden, New Delhi, with its signage" },
];

export const PLACEHOLDER_RENDER = 'assets/renders/placeholder.svg';
export const RENDER_SIZE = 512;   // CSS/intrinsic size of each square render

/** Alt text for a place's miniature. */
export const renderAlt = place => `Miniature model of ${place.name}`;

/** Picks a place's render for a CSS pixel width from the manifest (srcset-ready), or the placeholder. */
export function renderFor(manifest, id, variant = 'day') {
  const sizes = manifest?.[id]?.variants?.[variant];
  if (!sizes) return { src: PLACEHOLDER_RENDER, srcset: '', placeholder: true };
  const entries = Object.entries(sizes).sort(([a], [b]) => Number(a) - Number(b));
  const unique = new Set(entries.map(([, path]) => path));
  if (unique.size === 1) return { src: entries[0][1], srcset: '', placeholder: false }; // vector: one file serves every size
  return { src: entries[0][1], srcset: entries.map(([, path], i) => `${path} ${i + 1}x`).join(', '), placeholder: false };
}
