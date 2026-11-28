# Buildings on the map

These GLBs are geographic, metre-scale models. They are drawn in MapLibre's existing map canvas at their source coordinates, not displayed on pedestals or in a separate model browser.

Run `npm run models` to regenerate from the checked-in source polygons. Run `node scripts/cache-building-footprints.mjs` only when explicitly refreshing source geometry. `footprints.geojson` records tile URLs, source feature IDs, isolated polygon components and individual building parts. The provider sometimes groups unrelated buildings into one multipolygon; the cache separates those components before modeling. The context layer preserves unrelated map buildings when a component is replaced.

Footprints, orientation and individual source part heights are retained. No artistic enlargement or screen-size multiplier is applied. A few centimetres of facade relief represents glazing, trim and lettering. `manifest.json` records each model's real units, origin, source height, bounds, file size and triangles. Source dimensions can themselves be estimated; these models match the dataset, not an architectural survey.

`references.json` records exterior-photo and identity checks for all 15 places. Colors follow the observed materials, including Basecamp's pale brick, the Original Princess stone facade, STC's gray-blue glazing, Pho's red/gold signage and Gola's blue sign. Some facade geometry and window patterns remain approximations. References were viewed; external photographs and new face-containing source images were not copied into the repository or uploaded to an image model.

**Current coverage:** 13 verified source buildings. Biidaasige's specific play structures and Palm Green have no matched containing building footprint in this source. Their arbitrary-size earlier GLBs are removed; those places retain the native map and normal memory viewer.

Recess-shaded emissive window panes vary between neutral, warm and cool interiors, with dark rooms, shared room occupancy and opaque mullions. A subtle additive halo fades around lit panes at night; it shares the map depth buffer so light does not show through buildings. They respond to the map's light/dark presentation and are not live occupancy data. Model focus uses the native map camera and returns on Back/Escape.

Geographic data: OpenStreetMap contributors, OpenMapTiles and OpenFreeMap; existing map attribution is preserved. Signage uses the included official Three.js Helvetiker typeface data and its embedded license. Three.js is MIT licensed. Apple Maps' publicly published Detailed City Experience examples informed the geographic presentation and lighting; this implementation does not use Apple's models or claim its proprietary workflow.
