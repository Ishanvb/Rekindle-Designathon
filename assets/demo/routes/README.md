# Fictional route geometry

The 44 cached ground legs use OpenStreetMap road and walking-path geometry routed
with [Valhalla](https://valhalla.github.io/valhalla/) via its public FOSSGIS demo
service. They are an offline design fixture, not Ishan's GPS history or navigation
instructions. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.

`ground-routes.json` retains each route's geometry, costing, distance and estimated
duration. `src/demo-ground-routes.js` is the generated browser module. Regenerate
missing entries with `node scripts/cache-demo-routes.mjs`; it resumes the cache,
limits requests and does not run in the application.

Approximate place pins connect to the routed network using short entry segments;
these are measured in `routeAccessMeters`, not surveyed entrances. Airport pins
use public routed approaches. The fictional schedule adds stationary dwell before
departures and uses route length for constant-distance travel. No location API is
called at runtime.

Flight legs use great-circle paths between airport endpoints, with illustrative
8/9/14-hour durations and an 11km takeoff/cruise/landing envelope. The globe view
exaggerates altitude to make the arc readable; it does not represent a recorded
flight or actual flight plan. The synthetic history and seeded Demo dates are
separate from authentic media capture metadata.
