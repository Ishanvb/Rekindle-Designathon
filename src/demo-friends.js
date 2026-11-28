// Ishan's friends (the team), with their own profile photos. Their LOCATIONS are
// demo data, not real locations being shared.
// The team agreed (see docs/DECISIONS.md) to show labelled demo friends until an
// account backend can supply real friends who have chosen to share. Replace this
// file's export with real data; every entry is marked `demo: true` and the UI
// shows a "Demo" tag wherever one appears.
//
// minutesAgo sets each friend's last update relative to page load. `live`
// friends keep updating (with a small simulated drift) while the app is open.

export const DEMO_FRIENDS = Object.freeze([
  { id: 'friend-raghav', name: 'Raghav', username: 'raghav', photo: 'assets/profiles/raghav.jpg', color: '#f0a04b', place: 'Waterloo Park', address: '50 Young St W, Waterloo', longitude: -80.5293, latitude: 43.4662, sharing: true, live: true, minutesAgo: 0, battery: 74, demo: true },
  { id: 'friend-owen', name: 'Owen', username: 'owen', photo: 'assets/profiles/owen.jpg', color: '#4fc28e', place: 'Uptown Waterloo', address: 'King St N & Erb St, Waterloo', longitude: -80.5225, latitude: 43.4644, sharing: true, live: true, minutesAgo: 0, battery: 58, demo: true },
  { id: 'friend-stephen', name: 'Stephen', username: 'stephen', photo: 'assets/profiles/stephen.jpg', color: '#c47ad6', place: 'Victoria Park', address: 'Victoria Park, Kitchener', longitude: -80.4975, latitude: 43.4466, sharing: true, live: false, minutesAgo: 12, battery: 41, demo: true },
]);

/** Your simulated position: a fixed public spot in Waterloo, never your device location. */
export const SIMULATED_SELF = Object.freeze({ place: 'Science Teaching Complex', address: 'University of Waterloo, Waterloo', longitude: -80.5432, latitude: 43.4706 });
