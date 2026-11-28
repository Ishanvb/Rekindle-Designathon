import { mkdir, copyFile } from 'node:fs/promises';

// Keep the pinned SDK, module worker and shared imports on the same origin.
const target = new URL('../assets/vendor/', import.meta.url);
await mkdir(target, { recursive: true });
for (const file of ['maplibre-gl.mjs', 'maplibre-gl-shared.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css']) {
  await copyFile(new URL(`../node_modules/maplibre-gl/dist/${file}`, import.meta.url), new URL(file, target));
}
await copyFile(new URL('../node_modules/maplibre-gl/LICENSE.txt', import.meta.url), new URL('MAPLIBRE-LICENSE.txt', target));

// Same-origin, pinned Three.js modules. The import map resolves addon imports.
const three = new URL('three/', target);
await mkdir(three, { recursive: true });
for (const file of ['three.module.js', 'three.core.js']) {
  await copyFile(new URL(`../node_modules/three/build/${file}`, import.meta.url), new URL(file, three));
}
for (const file of ['loaders/GLTFLoader.js', 'utils/BufferGeometryUtils.js', 'utils/SkeletonUtils.js']) {
  const to = new URL(`addons/${file}`, three);
  await mkdir(new URL('./', to), { recursive: true });
  await copyFile(new URL(`../node_modules/three/examples/jsm/${file}`, import.meta.url), to);
}
await copyFile(new URL('../node_modules/three/LICENSE', import.meta.url), new URL('LICENSE.txt', three));
