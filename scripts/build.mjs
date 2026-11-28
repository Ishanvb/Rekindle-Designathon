import { mkdir, rm, cp, stat } from 'node:fs/promises';
import { PLACES } from '../src/places.js';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
// assets/ includes assets/renders/, so every committed render ships in dist/.
for (const path of ['index.html', 'src', 'assets']) await cp(path, `dist/${path}`, { recursive: true });

// Render checks: warn (don't fail) so a missing render never blocks a deploy; the
// site falls back to the placeholder.
const MAX_RENDER_BYTES = 300 * 1024;
for (const place of PLACES) {
  const info = place.render ? await stat(place.render).catch(() => null) : null;
  if (!info) process.stdout.write(`warning: ${place.id} has no render (${place.render || 'no render path'}); the placeholder will show\n`);
  else if (info.size > MAX_RENDER_BYTES) process.stdout.write(`warning: ${place.render} is ${Math.round(info.size / 1024)} KB (over 300 KB)\n`);
}
process.stdout.write('Built static prototype in dist/\n');
