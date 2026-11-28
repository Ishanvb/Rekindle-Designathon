import { mkdir, copyFile } from 'node:fs/promises';

// Keep the pinned SDK, module worker and shared imports on the same origin.
const target = new URL('../assets/vendor/', import.meta.url);
await mkdir(target, { recursive: true });
for (const file of ['maplibre-gl.mjs', 'maplibre-gl-shared.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css']) {
  await copyFile(new URL(`../node_modules/maplibre-gl/dist/${file}`, import.meta.url), new URL(file, target));
}
await copyFile(new URL('../node_modules/maplibre-gl/LICENSE.txt', import.meta.url), new URL('MAPLIBRE-LICENSE.txt', target));
