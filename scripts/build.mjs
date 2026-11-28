import { mkdir, rm, cp, stat, readFile } from 'node:fs/promises';
import { PLACES } from '../src/places.js';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
// assets/ includes assets/renders/, so every committed render ships in dist/.
for (const path of ['index.html', 'src', 'assets']) await cp(path, `dist/${path}`, { recursive: true });

// Place detail uses actual GLB meshes. Old flat render drafts are not required.
const MAX_MODEL_BYTES = 1.5 * 1024 * 1024;
const modelManifest=JSON.parse(await readFile('assets/models/manifest.json','utf8'));
for (const place of PLACES) {
  if(modelManifest.unmatched.includes(place.id))continue;
  const path = `assets/models/${place.id}.glb`;
  const info = await stat(path).catch(() => null);
  if (!info) throw new Error(`Missing 3D model: ${path}. Run npm run models.`);
  if (info.size > MAX_MODEL_BYTES) process.stdout.write(`warning: ${path} is ${Math.round(info.size / 1024)} KB (over 1.5 MB)\n`);
}
process.stdout.write(`Built static prototype in dist/ with ${Object.keys(modelManifest.models).length} footprint-verified map models; ${modelManifest.unmatched.length} unmatched places retain the native map\n`);
