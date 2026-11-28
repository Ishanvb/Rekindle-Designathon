/**
 * DESIGN FIXTURE — not authentic memories or persisted data.
 * Entry text comes from the user's place-view mockup (2026-11-28) so the
 * screen can be designed before real media exists. Text only: the mockup
 * has no photos or audio, so none are attached. Replace with real data.
 */
import { PLACES } from '../places.js';

// Identity and position come from the team's shared place list.
const shared = PLACES.find(place => place.id === 'stc-waterloo');

export const STC_PLACE = Object.freeze({
  ...shared,
  entries: Object.freeze([
    { id: 'stc-2026-11-28', experiencedOn: '2026-11-28', title: 'Designing @ Rekindle' },
    { id: 'stc-2026-10-20', experiencedOn: '2026-10-20', title: 'Caught him lacking in class' },
    { id: 'stc-2026-10-14', experiencedOn: '2026-10-14', title: 'Caught a Shiny Kyogre during class' },
  ]),
});
