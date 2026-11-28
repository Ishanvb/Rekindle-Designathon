/**
 * DESIGN FIXTURE — not authentic memories or persisted data.
 * Entry text comes from the user's place-view mockup (2026-11-28) so the
 * screen can be designed before real media exists. Text only: the mockup
 * started text-only; the Nov 28 entry now has details from the user's entry
 * mockup. No audio is attached to any entry. Replace with real data.
 * Keys are place ids from the team's shared list in `src/places.js`.
 */
export const PLACE_ENTRIES = Object.freeze({
  'stc-waterloo': Object.freeze([
    {
      id: 'stc-2026-11-28', experiencedOn: '2026-11-28', title: 'Designing @ Rekindle',
      // Time and annotation from the user's entry mockup. The photo is the team's
      // own STC photo already in the repo (assets/memories/stc-waterloo/).
      memoryId: 'team-photo-stc-waterloo', // the STC map tile shows this photo
      time: '13:35',
      annotation: 'Rekindle with The Redeem Team.',
      photo: { src: 'assets/memories/stc-waterloo/team.jpg', alt: 'The team gathered with laptops in the Science Teaching Complex' },
    },
    { id: 'stc-2026-10-20', experiencedOn: '2026-10-20', title: 'Watched "In this town" all class' },
    { id: 'stc-2026-10-14', experiencedOn: '2026-10-14', title: 'Caught a Shiny Kyogre during class' },
  ]),
});
