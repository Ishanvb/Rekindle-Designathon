// DEMO DATA ONLY. These are not real people or real locations being shared.
// The team agreed (see docs/DECISIONS.md) to show labelled demo friends until an
// account backend can supply real friends who have chosen to share. Replace this
// file's export with real data; every entry is marked `demo: true` and the UI
// shows a "Demo" tag wherever one appears.
//
// minutesAgo sets each friend's last update relative to page load. `live`
// friends keep updating (with a small simulated drift) while the app is open.

export const DEMO_FRIENDS = Object.freeze([
  { id: 'demo-maya', name: 'Maya', color: '#6f8cf2', place: 'Kensington Market', address: 'Augusta Ave & Baldwin St, Toronto', longitude: -79.4005, latitude: 43.6547, sharing: true, live: true, minutesAgo: 0, battery: 82, demo: true },
  { id: 'demo-jordan', name: 'Jordan', color: '#e0954f', place: 'Distillery District', address: '55 Mill St, Toronto', longitude: -79.3596, latitude: 43.6503, sharing: true, live: true, minutesAgo: 0, battery: 47, demo: true },
  { id: 'demo-priya', name: 'Priya', color: '#4fb89a', place: 'High Park', address: '1873 Bloor St W, Toronto', longitude: -79.4637, latitude: 43.6465, sharing: true, live: false, minutesAgo: 14, battery: 23, demo: true },
  { id: 'demo-sam', name: 'Sam', color: '#c47ad6', place: 'Centre Island', address: 'Centre Island, Toronto Islands', longitude: -79.3787, latitude: 43.6205, sharing: false, live: false, minutesAgo: 60 * 26, battery: null, demo: true },
]);

/** Your simulated position: a fixed public spot downtown, never your device location. */
export const SIMULATED_SELF = Object.freeze({ place: 'Downtown Toronto', address: 'Union Station, 65 Front St W, Toronto', longitude: -79.3832, latitude: 43.6479 });
