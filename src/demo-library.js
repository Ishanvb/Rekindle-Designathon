import { PLACES, CITIES } from './places.js';

// Authentic team media lead the local picker, followed by supplementary examples.
// Team place mappings come from CLAUDE.md §5; they are not extracted EXIF.
// Team dates are unknown until chosen. Stock dates remain illustrative metadata.
// Provenance: assets/README.md (team) and assets/demo/README.md (stock).
const placesById = new Map(PLACES.map(place => [place.id, place]));
const citiesById = new Map(CITIES.map(city => [city.id, city]));

function teamMedia(placeId, filename, alt, { type = 'photo', poster, duration } = {}) {
  const place = placesById.get(placeId);
  const city = citiesById.get(place.city);
  const path = `/assets/memories/${placeId}/`;
  return {
    id: `team-${type}-${placeId}`,
    type,
    placeId,
    cityId: place.city,
    src: path + filename,
    thumbnail: path + (poster || filename),
    alt,
    location: { longitude: place.longitude, latitude: place.latitude, placeName: place.name,
      context: city.name, nameSource: 'team', verified: place.verified === true },
    locationSource: 'team',
    locationPrecision: 'place',
    provenance: 'team',
    dateSource: 'unknown',
    ...(duration === undefined ? {} : { duration }),
  };
}

const toronto = citiesById.get('toronto');
const teamPhotos = [
  teamMedia('pho-tien-thanh', 'pho.jpg', 'Friends beside the neon I LOVE PHO FOREVER window at Pho Tien Thanh'),
  teamMedia('biidaasige-park', 'park.jpg', 'Biidaasige Park at dusk with its white slatted tower'),
  teamMedia('glen-baillie', 'alley.jpg', 'A film crew in the alley at Glen Baillie Place'),
  {
    id: 'team-photo-77-mutual-street', type: 'photo', cityId: 'toronto',
    src: '/assets/memories/77-mutual-street/dinner.jpg',
    thumbnail: '/assets/memories/77-mutual-street/dinner.jpg',
    alt: 'A dinner plate with fish, ravioli, mashed potatoes and greens',
    // This address has no agreed place record yet. Use city context rather than
    // inventing a precise building location or attaching it to another place.
    sourceLocationLabel: '77 Mutual Street',
    location: { longitude: toronto.longitude, latitude: toronto.latitude, placeName: toronto.name,
      context: 'Exact location unconfirmed', nameSource: 'team', verified: false },
    locationSource: 'team', locationPrecision: 'city', provenance: 'team', dateSource: 'unknown',
  },
  teamMedia('stc-waterloo', 'team.jpg', 'The team gathered with laptops in the Science Teaching Complex'),
  teamMedia('kinton-ramen-waterloo', 'ramen.jpg', 'A bowl of ramen at Kinton Ramen Waterloo'),
  teamMedia('sagrada-familia', 'sagrada.jpg', 'The illuminated façade of Sagrada Família at night'),
  teamMedia('nevermind-pub', 'pub.jpg', 'Skateboards covering the ceiling inside Nevermind pub'),
  teamMedia('encants-flea-market', 'flea.jpg', 'Market stalls beneath the mirrored roof at Mercat dels Encants'),
  teamMedia('dlf-emporio', 'dinner.jpg', 'An overhead view of a dinner spread at Daryaganj'),
  teamMedia('palm-green', 'wedding.jpg', 'A wedding procession with confetti and umbrellas at Palm Green'),
  teamMedia('gola-sizzlers', 'street.jpg', 'A film photograph of a market street in Rajouri Garden'),
];

// Durations read from each converted MP4's mvhd timescale/duration metadata.
const teamVideos = [
  teamMedia('basecamp-bloor-west', 'climb.mp4', 'Climbing at Basecamp Climbing Bloor West',
    { type: 'video', poster: 'climb-poster.jpg', duration: 6.3 }),
  teamMedia('quadriga-aurora', 'horse.mp4', 'The golden Quadriga de l’Aurora above the Cascada fountain',
    { type: 'video', poster: 'horse-poster.jpg', duration: 7.018 }),
];

export const demoPhotos = [
  ...teamPhotos,
  {
    "id": "photo-toronto-sunset",
    "type": "photo",
    "src": "/assets/demo/toronto-sunset.jpg",
    "thumbnail": "/assets/demo/toronto-sunset.jpg",
    "alt": "Golden sunset over the Toronto skyline across Lake Ontario",
    "location": {
      "longitude": -79.3765,
      "latitude": 43.6217,
      "placeName": "Toronto Islands"
    },
    "locationSource": "demo",
    "experienceDate": "2026-10-18",
    "dateSource": "demo"
  },
  {
    "id": "photo-barcelona-park",
    "type": "photo",
    "src": "/assets/demo/barcelona-park.jpg",
    "thumbnail": "/assets/demo/barcelona-park.jpg",
    "alt": "Colorful mosaic buildings and gardens at Park Güell",
    "location": {
      "longitude": 2.1527,
      "latitude": 41.4145,
      "placeName": "Park Güell, Barcelona"
    },
    "locationSource": "demo",
    "experienceDate": "2026-07-14",
    "dateSource": "demo"
  },
  {
    "id": "photo-barcelona-gothic",
    "type": "photo",
    "src": "/assets/demo/barcelona-gothic.jpg",
    "thumbnail": "/assets/demo/barcelona-gothic.jpg",
    "alt": "Warm sunlight on a narrow stone street in the Gothic Quarter",
    "location": {
      "longitude": 2.1762,
      "latitude": 41.3833,
      "placeName": "Gothic Quarter, Barcelona"
    },
    "locationSource": "demo",
    "experienceDate": "2026-07-13",
    "dateSource": "demo"
  },
  {
    "id": "photo-lake-louise",
    "type": "photo",
    "src": "/assets/demo/lake-louise.jpg",
    "thumbnail": "/assets/demo/lake-louise.jpg",
    "alt": "Rocky shore and mountain peaks around Lake Louise at sunrise",
    "location": {
      "longitude": -116.2195,
      "latitude": 51.4169,
      "placeName": "Lake Louise, Alberta"
    },
    "locationSource": "demo",
    "experienceDate": "2025-09-06",
    "dateSource": "demo"
  },
  {
    "id": "photo-toronto-tower",
    "type": "photo",
    "src": "/assets/demo/toronto-tower.jpg",
    "thumbnail": "/assets/demo/toronto-tower.jpg",
    "alt": "The CN Tower framed by downtown Toronto buildings",
    "location": {
      "longitude": -79.3871,
      "latitude": 43.6465,
      "placeName": "Downtown Toronto"
    },
    "locationSource": "demo",
    "experienceDate": "2026-10-11",
    "dateSource": "demo"
  },
  {
    "id": "photo-barcelona-street",
    "type": "photo",
    "src": "/assets/demo/barcelona-street.jpg",
    "thumbnail": "/assets/demo/barcelona-street.jpg",
    "alt": "Sunlit façades and balconies along a narrow Barcelona street",
    "location": {
      "longitude": 2.1756,
      "latitude": 41.3826,
      "placeName": "Barcelona"
    },
    "locationSource": "demo",
    "experienceDate": "2026-07-12",
    "dateSource": "demo"
  },
  {
    "id": "photo-barcelona-plaza",
    "type": "photo",
    "src": "/assets/demo/barcelona-plaza.jpg",
    "thumbnail": "/assets/demo/barcelona-plaza.jpg",
    "alt": "People walking beneath trees beside a kiosk on La Rambla",
    "location": {
      "longitude": 2.1732,
      "latitude": 41.3812,
      "placeName": "La Rambla, Barcelona"
    },
    "locationSource": "demo",
    "experienceDate": "2026-07-11",
    "dateSource": "demo"
  },
  {
    "id": "photo-lake-reflection",
    "type": "photo",
    "src": "/assets/demo/lake-reflection.jpg",
    "thumbnail": "/assets/demo/lake-reflection.jpg",
    "alt": "A forest and mountain reflected in calm water near Lake Louise",
    "location": {
      "longitude": -116.223,
      "latitude": 51.423,
      "placeName": "Lake Louise, Alberta"
    },
    "locationSource": "demo",
    "experienceDate": "2025-09-05",
    "dateSource": "demo"
  },
  {
    "id": "photo-lisbon-street-1",
    "type": "photo",
    "src": "/assets/demo/lisbon-street-1.jpg",
    "thumbnail": "/assets/demo/lisbon-street-1.jpg",
    "alt": "A pink pedestrian street beneath a yellow arch in Lisbon",
    "location": {
      "longitude": -9.1393,
      "latitude": 38.7223,
      "placeName": "Pink Street, Lisbon"
    },
    "locationSource": "demo",
    "experienceDate": "2026-10-24",
    "dateSource": "demo"
  },
  {
    "id": "photo-coffee-cafe-1",
    "type": "photo",
    "src": "/assets/demo/coffee-cafe-1.jpg",
    "thumbnail": "/assets/demo/coffee-cafe-1.jpg",
    "alt": "Latte cups on a wooden café table surrounded by green plants",
    "location": {
      "longitude": -118.3955,
      "latitude": 33.8813,
      "placeName": "Manhattan Beach, California"
    },
    "locationSource": "demo",
    "experienceDate": "2026-10-07",
    "dateSource": "demo"
  },
  {
    "id": "photo-canada-forest-lake-1",
    "type": "photo",
    "src": "/assets/demo/canada-forest-lake-1.jpg",
    "thumbnail": "/assets/demo/canada-forest-lake-1.jpg",
    "alt": "Deep green conifers above clear turquoise lake water",
    "location": {
      "longitude": -71.3597,
      "latitude": 47.1776,
      "placeName": "Demo location"
    },
    "locationSource": "demo",
    "experienceDate": "2026-09-20",
    "dateSource": "demo"
  },
  {
    "id": "photo-madrid-street-1",
    "type": "photo",
    "src": "/assets/demo/madrid-street-1.jpg",
    "thumbnail": "/assets/demo/madrid-street-1.jpg",
    "alt": "The Metropolis building above Madrid’s sunlit rooftops",
    "location": {
      "longitude": -3.7038,
      "latitude": 40.4168,
      "placeName": "Gran Vía, Madrid"
    },
    "locationSource": "demo",
    "experienceDate": "2026-09-03",
    "dateSource": "demo"
  },
  {
    "id": "photo-barcelona-beach-1",
    "type": "photo",
    "src": "/assets/demo/barcelona-beach-1.jpg",
    "thumbnail": "/assets/demo/barcelona-beach-1.jpg",
    "alt": "Waves rolling onto the sand beside Barcelona’s waterfront",
    "location": {
      "longitude": 2.1734,
      "latitude": 41.3851,
      "placeName": "Barceloneta, Barcelona"
    },
    "locationSource": "demo",
    "experienceDate": "2026-08-17",
    "dateSource": "demo"
  },
  {
    "id": "photo-toronto-waterfront-1",
    "type": "photo",
    "src": "/assets/demo/toronto-waterfront-1.jpg",
    "thumbnail": "/assets/demo/toronto-waterfront-1.jpg",
    "alt": "Toronto’s CN Tower and Rogers Centre above the waterfront",
    "location": {
      "longitude": -79.3832,
      "latitude": 43.6532,
      "placeName": "Toronto Harbourfront"
    },
    "locationSource": "demo",
    "experienceDate": "2026-07-31",
    "dateSource": "demo"
  },
  {
    "id": "photo-lisbon-street-2",
    "type": "photo",
    "src": "/assets/demo/lisbon-street-2.jpg",
    "thumbnail": "/assets/demo/lisbon-street-2.jpg",
    "alt": "A steep Lisbon street opening toward the blue waterfront",
    "location": {
      "longitude": -9.1393,
      "latitude": 38.7223,
      "placeName": "Lisbon"
    },
    "locationSource": "demo",
    "experienceDate": "2026-07-14",
    "dateSource": "demo"
  },
  {
    "id": "photo-coffee-cafe-2",
    "type": "photo",
    "src": "/assets/demo/coffee-cafe-2.jpg",
    "thumbnail": "/assets/demo/coffee-cafe-2.jpg",
    "alt": "A small cup of coffee in a shaft of afternoon light",
    "location": {
      "longitude": -79.401,
      "latitude": 43.649,
      "placeName": "Demo location"
    },
    "locationSource": "demo",
    "experienceDate": "2026-06-27",
    "dateSource": "demo"
  },
  {
    "id": "photo-canada-forest-lake-2",
    "type": "photo",
    "src": "/assets/demo/canada-forest-lake-2.jpg",
    "thumbnail": "/assets/demo/canada-forest-lake-2.jpg",
    "alt": "Mountain peaks mirrored in the calm water of Moraine Lake",
    "location": {
      "longitude": -116.186,
      "latitude": 51.3217,
      "placeName": "Moraine Lake, Alberta"
    },
    "locationSource": "demo",
    "experienceDate": "2026-06-10",
    "dateSource": "demo"
  },
  {
    "id": "photo-madrid-street-2",
    "type": "photo",
    "src": "/assets/demo/madrid-street-2.jpg",
    "thumbnail": "/assets/demo/madrid-street-2.jpg",
    "alt": "A quiet tree-lined lane between Madrid apartment buildings",
    "location": {
      "longitude": -3.7038,
      "latitude": 40.4168,
      "placeName": "Madrid"
    },
    "locationSource": "demo",
    "experienceDate": "2026-05-24",
    "dateSource": "demo"
  },
  {
    "id": "photo-barcelona-beach-2",
    "type": "photo",
    "src": "/assets/demo/barcelona-beach-2.jpg",
    "thumbnail": "/assets/demo/barcelona-beach-2.jpg",
    "alt": "Palm trees and city buildings beside a wide sandy beach",
    "location": {
      "longitude": 2.1958,
      "latitude": 41.3837,
      "placeName": "Barceloneta, Barcelona"
    },
    "locationSource": "demo",
    "experienceDate": "2026-05-07",
    "dateSource": "demo"
  },
  {
    "id": "photo-toronto-waterfront-2",
    "type": "photo",
    "src": "/assets/demo/toronto-waterfront-2.jpg",
    "thumbnail": "/assets/demo/toronto-waterfront-2.jpg",
    "alt": "A Toronto marina beside waterfront parks and city towers",
    "location": {
      "longitude": -79.3832,
      "latitude": 43.6532,
      "placeName": "Toronto Harbourfront"
    },
    "locationSource": "demo",
    "experienceDate": "2026-04-20",
    "dateSource": "demo"
  },
  {
    "id": "photo-lisbon-street-3",
    "type": "photo",
    "src": "/assets/demo/lisbon-street-3.jpg",
    "thumbnail": "/assets/demo/lisbon-street-3.jpg",
    "alt": "A yellow tram rounding a cobbled Lisbon street",
    "location": {
      "longitude": -9.1389,
      "latitude": 38.7078,
      "placeName": "Lisbon"
    },
    "locationSource": "demo",
    "experienceDate": "2026-04-03",
    "dateSource": "demo"
  },
  {
    "id": "photo-coffee-cafe-3",
    "type": "photo",
    "src": "/assets/demo/coffee-cafe-3.jpg",
    "thumbnail": "/assets/demo/coffee-cafe-3.jpg",
    "alt": "Coffee, a pastry and an open book on a café table",
    "location": {
      "longitude": 106.789,
      "latitude": -6.1163,
      "placeName": "Hygge Coffee, Indonesia"
    },
    "locationSource": "demo",
    "experienceDate": "2026-03-17",
    "dateSource": "demo"
  },
  {
    "id": "photo-canada-forest-lake-3",
    "type": "photo",
    "src": "/assets/demo/canada-forest-lake-3.jpg",
    "thumbnail": "/assets/demo/canada-forest-lake-3.jpg",
    "alt": "A still lake and tree-covered hills beneath a blue sky",
    "location": {
      "longitude": -71.3597,
      "latitude": 47.1776,
      "placeName": "Jacques-Cartier National Park"
    },
    "locationSource": "demo",
    "experienceDate": "2026-02-28",
    "dateSource": "demo"
  },
  {
    "id": "photo-madrid-street-3",
    "type": "photo",
    "src": "/assets/demo/madrid-street-3.jpg",
    "thumbnail": "/assets/demo/madrid-street-3.jpg",
    "alt": "Traffic and warm stone façades along Gran Vía",
    "location": {
      "longitude": -3.7038,
      "latitude": 40.4168,
      "placeName": "Gran Vía, Madrid"
    },
    "locationSource": "demo",
    "experienceDate": "2026-02-11",
    "dateSource": "demo"
  },
  {
    "id": "photo-barcelona-beach-3",
    "type": "photo",
    "src": "/assets/demo/barcelona-beach-3.jpg",
    "thumbnail": "/assets/demo/barcelona-beach-3.jpg",
    "alt": "Long palm-tree shadows across a sunny beach promenade",
    "location": {
      "longitude": 2.1894,
      "latitude": 41.3809,
      "placeName": "Barceloneta, Barcelona"
    },
    "locationSource": "demo",
    "experienceDate": "2026-01-25",
    "dateSource": "demo"
  },
  {
    "id": "photo-toronto-waterfront-3",
    "type": "photo",
    "src": "/assets/demo/toronto-waterfront-3.jpg",
    "thumbnail": "/assets/demo/toronto-waterfront-3.jpg",
    "alt": "Toronto’s skyline across the lake from a shady shoreline",
    "location": {
      "longitude": -79.3832,
      "latitude": 43.6532,
      "placeName": "Toronto Islands"
    },
    "locationSource": "demo",
    "experienceDate": "2026-01-08",
    "dateSource": "demo"
  },
  {
    "id": "photo-lisbon-street-4",
    "type": "photo",
    "src": "/assets/demo/lisbon-street-4.jpg",
    "thumbnail": "/assets/demo/lisbon-street-4.jpg",
    "alt": "Colorful ribbons suspended above a narrow Lisbon alley",
    "location": {
      "longitude": -9.1393,
      "latitude": 38.7223,
      "placeName": "Alfama, Lisbon"
    },
    "locationSource": "demo",
    "experienceDate": "2025-12-22",
    "dateSource": "demo"
  },
  {
    "id": "photo-coffee-cafe-4",
    "type": "photo",
    "src": "/assets/demo/coffee-cafe-4.jpg",
    "thumbnail": "/assets/demo/coffee-cafe-4.jpg",
    "alt": "Two cups of coffee beside a softly lit café window",
    "location": {
      "longitude": -79.401,
      "latitude": 43.649,
      "placeName": "Demo location"
    },
    "locationSource": "demo",
    "experienceDate": "2025-12-05",
    "dateSource": "demo"
  },
  {
    "id": "photo-canada-forest-lake-4",
    "type": "photo",
    "src": "/assets/demo/canada-forest-lake-4.jpg",
    "thumbnail": "/assets/demo/canada-forest-lake-4.jpg",
    "alt": "Dark forest reflected in the water at Brohm Lake",
    "location": {
      "longitude": -123.135,
      "latitude": 49.8212,
      "placeName": "Brohm Lake, Squamish"
    },
    "locationSource": "demo",
    "experienceDate": "2025-11-18",
    "dateSource": "demo"
  },
  {
    "id": "photo-madrid-street-4",
    "type": "photo",
    "src": "/assets/demo/madrid-street-4.jpg",
    "thumbnail": "/assets/demo/madrid-street-4.jpg",
    "alt": "A view through a stone arch toward a narrow Madrid street",
    "location": {
      "longitude": -3.707,
      "latitude": 40.4156,
      "placeName": "Madrid"
    },
    "locationSource": "demo",
    "experienceDate": "2025-11-01",
    "dateSource": "demo"
  },
  {
    "id": "photo-barcelona-beach-4",
    "type": "photo",
    "src": "/assets/demo/barcelona-beach-4.jpg",
    "thumbnail": "/assets/demo/barcelona-beach-4.jpg",
    "alt": "The sail-shaped waterfront building against a pastel sunset",
    "location": {
      "longitude": 2.1925,
      "latitude": 41.3784,
      "placeName": "Barceloneta, Barcelona"
    },
    "locationSource": "demo",
    "experienceDate": "2025-10-15",
    "dateSource": "demo"
  },
  {
    "id": "photo-toronto-waterfront-4",
    "type": "photo",
    "src": "/assets/demo/toronto-waterfront-4.jpg",
    "thumbnail": "/assets/demo/toronto-waterfront-4.jpg",
    "alt": "Toronto’s illuminated skyline reflected in the water at night",
    "location": {
      "longitude": -79.3556,
      "latitude": 43.6412,
      "placeName": "Polson Pier, Toronto"
    },
    "locationSource": "demo",
    "experienceDate": "2025-09-28",
    "dateSource": "demo"
  }
];

export const demoVideos = [
  ...teamVideos,
  {
    "id": "video-barcelona-coast",
    "type": "video",
    "src": "/assets/demo/barcelona-coast.mp4",
    "thumbnail": "/assets/demo/barcelona-coast.jpg",
    "alt": "A moving view along Barcelona’s palm-lined beach promenade",
    "location": {
      "longitude": 2.1905,
      "latitude": 41.3784,
      "placeName": "Barceloneta, Barcelona"
    },
    "locationSource": "demo",
    "duration": 16.2,
    "experienceDate": "2026-07-15",
    "dateSource": "demo"
  },
  {
    "id": "video-barcelona-city",
    "type": "video",
    "src": "/assets/demo/barcelona-city.mp4",
    "thumbnail": "/assets/demo/barcelona-city.jpg",
    "alt": "A sunny panorama over Barcelona’s rooftops toward the sea",
    "location": {
      "longitude": 2.166,
      "latitude": 41.4036,
      "placeName": "Barcelona"
    },
    "locationSource": "demo",
    "duration": 13.9666666667,
    "experienceDate": "2026-07-13",
    "dateSource": "demo"
  },
  {
    "id": "video-barcelona-sunrise",
    "type": "video",
    "src": "/assets/demo/barcelona-sunrise.mp4",
    "thumbnail": "/assets/demo/barcelona-sunrise.jpg",
    "alt": "The sky brightening above Barcelona as city lights fade",
    "location": {
      "longitude": 2.1615,
      "latitude": 41.4191,
      "placeName": "Barcelona"
    },
    "locationSource": "demo",
    "duration": 24.9333333333,
    "experienceDate": "2026-07-12",
    "dateSource": "demo"
  }
];
