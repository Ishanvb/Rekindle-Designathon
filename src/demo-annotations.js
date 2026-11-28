import { PLACES, CITIES } from './places.js';
import { isCalendarDate, localToday, shiftDay } from './model.js';

// Supplemental timeline fixtures, not Eshan's writing, recordings or travel dates.
// Authentic photo/video metadata stays untouched in demo-library.js.
const places = new Map(PLACES.map(place => [place.id, place]));
const cities = new Map(CITIES.map(city => [city.id, city]));

function annotation(id, type, placeId, experienceDate, content) {
  const place = places.get(placeId);
  return {
    id: `demo-${id}`, type, placeId, cityId: place.city,
    location: {
      longitude: place.longitude, latitude: place.latitude,
      placeName: place.name, context: cities.get(place.city).name,
      nameSource: 'demo', verified: place.verified === true,
    },
    scope: 'personal', provenance: 'demo', dateSource: 'demo', locationSource: 'demo',
    experienceDate, demo: true, ...content,
  };
}

/** A small, explicitly fictional collection for trying exact-day timeline filters. */
export function createDemoAnnotations({ today = localToday() } = {}) {
  if (!isCalendarDate(today)) throw new TypeError('Expected a valid local calendar day');
  // Keep the summer sequence in the past even when the prototype is opened in
  // spring; recent entries follow the viewer's local day, including across DST.
  const currentYear = Number(today.slice(0, 4));
  const summerYear = today < `${currentYear}-10-01` ? currentYear - 1 : currentYear;
  return [
    annotation('note-august-dinner', 'note', 'pho-tien-thanh', `${summerYear}-08-12`, {
      text: 'The window seat. A second round of tea. Nobody in a hurry to leave.',
      title: 'One more tea',
    }),
    annotation('audio-waterfront', 'audio', 'biidaasige-park', `${summerYear}-08-13`, {
      title: 'By the water', src: '/assets/demo/audio/waterfront.wav',
      duration: 5.064807, mimeType: 'audio/wav', audioSource: 'synthetic-system-voice',
      transcript: 'Sample voice memo. The park was quiet by the water. Stayed until the lights came on.',
    }),
    annotation('note-sagrada', 'note', 'sagrada-familia', `${summerYear}-08-14`, {
      text: 'Took the long way back just to see it lit up again.',
      title: 'The long way back',
    }),
    annotation('note-encants', 'note', 'encants-flea-market', `${summerYear}-08-15`, {
      text: 'A box of old postcards under the mirrored roof. Left with a little piece of someone else’s summer.',
      title: 'Postcards',
    }),
    annotation('audio-barcelona', 'audio', 'quadriga-aurora', `${summerYear}-09-18`, {
      title: 'An afternoon in the park', src: '/assets/demo/audio/barcelona.wav',
      duration: 5.169297, mimeType: 'audio/wav', audioSource: 'synthetic-system-voice',
      transcript: 'Sample voice memo. One last walk through the park. The fountain caught the afternoon light.',
    }),
    annotation('note-climbing', 'note', 'basecamp-bloor-west', shiftDay(today, -3), {
      text: 'Finally got past that last hold. Stayed for one more try, then three more.',
      title: 'One more try',
    }),
    annotation('note-ramen', 'note', 'kinton-ramen-waterloo', shiftDay(today, -1), {
      text: 'Cold walk, hot ramen. The usual table by the window.',
      title: 'The usual table',
    }),
    annotation('note-designathon', 'note', 'stc-waterloo', today, {
      text: 'Four laptops, too many tabs, and a map slowly filling with little things worth keeping.',
      title: 'Making something together',
    }),
  ];
}
