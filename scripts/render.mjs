// Generates each place's miniature render ahead of time (CLAUDE.md §7). The site only
// loads the resulting static images; it never calls an AI API at runtime.
// Node built-ins only (fetch, FormData, Blob, fs). Reference photos are downscaled with
// macOS `sips` or ImageMagick `magick` when available.
//
//   npm run render                       render every place that has no render yet
//   npm run render -- --only=<id>        (re)render one place
//   npm run render -- --force            re-render everything
//   npm run render -- --dry-run          print the prompts and inputs; no API call
//   npm run render -- --approve=<id>     mark a hero render as the approved style reference
//   npm run render -- --import-dir=<dir> import images made by hand in ChatGPT: <dir>/<place-id>.png
//                                        → assets/renders/<id>.webp (+ provenance); needs `magick` or `cwebp`
//
// Key: OPENAI_API_KEY from the environment or a gitignored .env file. It is never logged
// and never written anywhere the browser can load.
// Inputs:  place.renderSource (work/sources/<id>.jpg, gitignored; exterior, no people)
// Output:  place.render (assets/renders/<id>.webp) + provenance in assets/renders/manifest.json
import { readFile, writeFile, mkdir, stat, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const run = promisify(execFile);
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MANIFEST = join(ROOT, 'assets/renders/manifest.json');

// Current GPT image model with documented transparent-background support (checked
// 2026-11-28 against developers.openai.com/api/reference/resources/images/methods/edit:
// gpt-image-2.5-sunburst supports background "transparent"; gpt-image-1 was shut down 2026-10-23).
export const MODEL = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.5-sunburst';
export const SIZE = '1024x1024';
export const OUTPUT_COMPRESSION = 80;
export const PROMPT_VERSION = 'miniature-v1';
export const STYLE_PLACE_ID = 'sagrada-familia';   // the hero whose approved render anchors the series

/** The one shared prompt template. */
export function renderPrompt(place, { hasSource, hasStyle }) {
  const subject = `${place.name}, ${cityName(place.city)}. Key details: ${place.renderDetails}`;
  return [
    hasSource
      ? `Make a tiny architectural scale model of the real place in the first reference photo: ${subject}. Use the photo only for the building's real shape, proportions, colours, materials and signage; ignore people, vehicles, sky and anything else in it.`
      : `Make a tiny architectural scale model of this real place: ${subject}. Be faithful to the real structure's shape, proportions, colours and signage.`,
    hasStyle ? 'The last image is an approved miniature from the same series: match its camera angle, scale, base, materials, palette and lighting exactly.' : '',
    'View: isometric three-quarter view from above, the whole building visible, verticals straight.',
    'Look: a matte, hand-built miniature, like a painted paper or clay model rendered in Blender. Soft pastel and flat colours with smooth gradients and gentle, soft shading; simplified, smooth forms; no photorealism, no harsh cuts, no fine grit or busy texture.',
    'Base: the model stands on a small, thin, square base in a pale neutral tone.',
    'Lighting: soft studio light from the upper left, one smooth soft shadow on the base.',
    'Exclude: people, cars, street furniture, neighbouring buildings, ground beyond the base, text that is not real signage on the building, labels, watermarks.',
    'Background: fully transparent. Centre the model and fill most of the frame.',
  ].filter(Boolean).join('\n');
}

const CITIES = { toronto: 'Toronto, Canada', waterloo: 'Waterloo, Canada', barcelona: 'Barcelona, Spain', delhi: 'New Delhi, India' };
const cityName = id => CITIES[id] || id;
const exists = path => stat(path).then(() => true, () => false);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function loadEnv() {
  if (process.env.OPENAI_API_KEY) return;
  const text = await readFile(join(ROOT, '.env'), 'utf8').catch(() => '');
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

/** Downscale to ≤1536 px for upload (sips on macOS, else magick); falls back to the original. */
async function prepare(path) {
  const out = join(tmpdir(), `rekindle-${basename(path, extname(path))}-${Date.now()}.jpg`);
  try { await run('sips', ['-Z', '1536', '-s', 'format', 'jpeg', path, '--out', out]); return out; } catch {}
  try { await run('magick', [path, '-auto-orient', '-resize', '1536x1536>', '-quality', '88', out]); return out; } catch {}
  console.warn(`  note: no sips/magick found; uploading ${basename(path)} at full size (keep references ≤ 1536 px)`);
  return path;
}

async function callImageEdit({ prompt, images, key }) {
  const form = new FormData();
  form.set('model', MODEL);
  form.set('prompt', prompt);
  form.set('size', SIZE);
  form.set('background', 'transparent');
  form.set('output_format', 'webp');
  form.set('output_compression', String(OUTPUT_COMPRESSION));
  form.set('quality', 'high');
  form.set('n', '1');
  for (const path of images) {
    const type = { '.png': 'image/png', '.webp': 'image/webp' }[extname(path).toLowerCase()] || 'image/jpeg';
    form.append('image[]', new Blob([await readFile(path)], { type }), basename(path));
  }
  const response = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(300_000),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(`OpenAI ${response.status}: ${json.error?.message || response.statusText}`);
    error.status = response.status;
    throw error;
  }
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new Error('OpenAI returned no image data');
  return Buffer.from(b64, 'base64');
}

async function withRetry(fn) {
  try { return await fn(); } catch (error) {
    if (error.status !== 429 && !(error.status >= 500)) throw error;
    console.warn(`  ${error.message}; retrying once in 10 s`);
    await sleep(10_000);
    return fn();
  }
}

function parseArgs(argv) {
  const args = { force: false, dryRun: false, only: null, approve: null, importDir: null };
  for (const a of argv) {
    if (a === '--force') args.force = true;
    else if (a === '--dry-run') args.dryRun = true;
    else if (a.startsWith('--only=')) args.only = a.slice(7);
    else if (a.startsWith('--approve=')) args.approve = a.slice(10);
    else if (a.startsWith('--import-dir=')) args.importDir = a.slice(13);
    else throw new Error(`Unknown option ${a}`);
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { PLACES } = await import(pathToFileURL(join(ROOT, 'src/places.js')).href);
  const manifest = JSON.parse(await readFile(MANIFEST, 'utf8').catch(() => '{}'));

  if (args.approve) {
    const place = PLACES.find(p => p.id === args.approve);
    if (!place || !(await exists(join(ROOT, place.render)))) throw new Error(`No render to approve for "${args.approve}"`);
    manifest[place.id] = { ...manifest[place.id], render: { ...manifest[place.id]?.render, approved: true } };
    await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`Approved ${place.id} as the style reference.`);
    return;
  }

  if (args.importDir) { await importManual(args, PLACES, manifest); return; }

  await loadEnv();
  const key = process.env.OPENAI_API_KEY;
  if (!key && !args.dryRun) throw new Error('OPENAI_API_KEY is missing. Put it in a gitignored .env file (OPENAI_API_KEY=…) or the environment.');

  const stylePlace = PLACES.find(p => p.id === STYLE_PLACE_ID);
  const styleImage = stylePlace && manifest[STYLE_PLACE_ID]?.render?.approved && (await exists(join(ROOT, stylePlace.render))) ? join(ROOT, stylePlace.render) : null;
  const queue = PLACES.filter(p => p.render && (!args.only || p.id === args.only));
  if (args.only && !queue.length) throw new Error(`Unknown place "${args.only}"`);
  const results = [];

  for (const [i, place] of queue.entries()) {
    const output = join(ROOT, place.render);
    if (!args.force && !args.only && (await exists(output))) { results.push([place.id, 'skipped (exists)']); continue; }
    const source = place.renderSource && (await exists(join(ROOT, place.renderSource))) ? join(ROOT, place.renderSource) : null;
    if (!source && !place.renderTextOnly) { results.push([place.id, `skipped (add ${place.renderSource})`]); continue; }
    const style = styleImage && place.id !== STYLE_PLACE_ID ? styleImage : null;
    const prompt = renderPrompt(place, { hasSource: Boolean(source), hasStyle: Boolean(style) });
    if (args.dryRun) {
      console.log(`--- ${place.id}: ${[source && place.renderSource, style && stylePlace.render].filter(Boolean).join(' + ') || 'text only'}\n${prompt}\n`);
      results.push([place.id, 'dry run']);
      continue;
    }
    const temp = [];
    try {
      if (source) temp.push(await prepare(source));
      if (style) temp.push(style);
      process.stdout.write(`render ${place.id}… `);
      const image = await withRetry(() => callImageEdit({ prompt, images: temp, key }));
      await mkdir(dirname(output), { recursive: true });
      await writeFile(output, image);
      manifest[place.id] = {
        ...manifest[place.id],
        render: {
          path: place.render, source: source ? place.renderSource : 'text only', styleReference: style ? stylePlace.render : null,
          promptVersion: PROMPT_VERSION, model: MODEL, size: SIZE, bytes: image.length,
          generatedAt: new Date().toISOString(), aiGenerated: true, approved: false,
        },
      };
      await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
      console.log(`ok (${Math.round(image.length / 1024)} KB)`);
      results.push([place.id, `rendered (${Math.round(image.length / 1024)} KB)`]);
    } catch (error) {
      console.log('failed');
      results.push([place.id, `FAILED: ${error.message}`]);
    } finally {
      for (const path of temp) if (path !== style && path !== source && path.startsWith(tmpdir())) await rm(path, { force: true });
    }
    if (i < queue.length - 1) await sleep(1500);
  }

  console.log('\nSummary');
  for (const [id, status] of results) console.log(`  ${id.padEnd(24)} ${status}`);
  if (!styleImage && !args.dryRun) console.log(`\nTip: review assets/renders/${STYLE_PLACE_ID}.webp, then run \`npm run render -- --approve=${STYLE_PLACE_ID}\` so the rest match its style.`);
}

/** Converts any image to the committed WebP format (≤1024 px square, quality 80). */
async function toWebp(input, output) {
  try { await run('magick', [input, '-resize', '1024x1024>', '-quality', String(OUTPUT_COMPRESSION), output]); return; } catch {}
  try { await run('cwebp', ['-q', String(OUTPUT_COMPRESSION), '-resize', '1024', '0', input, '-o', output]); return; } catch {}
  throw new Error('Needs ImageMagick (`brew install imagemagick`) or cwebp (`brew install webp`) to convert to WebP.');
}

/** Imports renders made by hand in ChatGPT (same prompt template) from <dir>/<place-id>.{png,webp,jpg}. */
async function importManual(args, PLACES, manifest) {
  const dir = resolve(process.cwd(), args.importDir);
  const results = [];
  for (const place of PLACES) {
    if (args.only && place.id !== args.only) continue;
    let input = null;
    for (const ext of ['.png', '.webp', '.jpg', '.jpeg']) if (await exists(join(dir, place.id + ext))) { input = join(dir, place.id + ext); break; }
    if (!input) { results.push([place.id, 'no file']); continue; }
    const output = join(ROOT, place.render);
    if (!args.force && (await exists(output))) { results.push([place.id, 'skipped (exists; use --force)']); continue; }
    try {
      await mkdir(dirname(output), { recursive: true });
      await toWebp(input, output);
      const bytes = (await stat(output)).size;
      manifest[place.id] = {
        ...manifest[place.id],
        render: {
          path: place.render, source: place.renderTextOnly ? 'text only or reference photo' : place.renderSource,
          styleReference: place.id === STYLE_PLACE_ID ? null : `assets/renders/${STYLE_PLACE_ID}.webp`,
          promptVersion: PROMPT_VERSION, model: 'ChatGPT image generation (made by hand)', size: '1024x1024', bytes,
          generatedAt: new Date().toISOString(), aiGenerated: true, approved: false, importedFrom: basename(input),
        },
      };
      results.push([place.id, `imported (${Math.round(bytes / 1024)} KB)${bytes > 300 * 1024 ? ' — over 300 KB' : ''}`]);
    } catch (error) { results.push([place.id, `FAILED: ${error.message}`]); }
  }
  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log('Import summary');
  for (const [id, status] of results) console.log(`  ${id.padEnd(24)} ${status}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exit(1); });
}
