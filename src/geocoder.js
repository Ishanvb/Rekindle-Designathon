const ENDPOINT = 'https://photon.komoot.io';
const cache = new Map();

/** Photon/OpenStreetMap labels are data, always rendered through textContent. */
export function placeFromFeature(feature) {
  const [longitude, latitude] = feature.geometry?.coordinates || [];
  if (![longitude, latitude].every(Number.isFinite) || Math.abs(longitude) > 180 || Math.abs(latitude) > 90) return null;
  const p = feature.properties || {};
  const street = [p.housenumber, p.street].filter(Boolean).join(' ');
  const placeName = p.name || street || p.locality || p.district || p.city || p.state || p.country;
  if (!placeName) return null;
  const context = [...new Set([p.city || p.district || p.locality, p.state, p.country].filter(value => value && value !== placeName))].join(', ');
  return { longitude, latitude, placeName, context, nameSource: 'photon',
    zoom: p.type === 'country' ? 5 : p.type === 'state' ? 8 : p.type === 'city' ? 12 : 15 };
}

async function request(path, params, signal) {
  signal?.throwIfAborted();
  const url = new URL(path, ENDPOINT);
  for (const [key, value] of Object.entries({ ...params, lang: 'en' })) {
    if (value !== undefined) url.searchParams.set(key, value);
  }
  const key = url.toString();
  if (cache.has(key)) return cache.get(key);
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(abort, 8000);
  try {
    const response = await fetch(url, { signal: controller.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
    if (!response.ok) throw new Error('Place lookup unavailable');
    const body = await response.json();
    controller.signal.throwIfAborted();
    const places = (body.features || []).map(placeFromFeature).filter(Boolean);
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    cache.set(key, places);
    return places;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export function searchPlaces(query, { near, signal } = {}) {
  const text = query.trim().slice(0, 160);
  if (text.length < 2) return Promise.resolve([]);
  return request('/api/', { q: text, limit: 6, lat: near?.latitude?.toFixed(3), lon: near?.longitude?.toFixed(3) }, signal);
}

export async function reversePlace(location, { zoom = 14, signal } = {}) {
  const places = await request('/reverse', {
    lat: location.latitude.toFixed(4), lon: location.longitude.toFixed(4), limit: 1,
    ...(zoom < 9 ? { layer: zoom < 5 ? 'country' : 'city' } : {}),
  }, signal);
  if (!places[0]) return null;
  // The selected coordinate belongs to the user, not the nearby geocoder feature.
  return { ...places[0], longitude: location.longitude, latitude: location.latitude };
}
