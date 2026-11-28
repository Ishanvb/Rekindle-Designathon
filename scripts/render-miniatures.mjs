// Renders the place miniatures (CLAUDE.md §7) with the OpenAI image API.
// No npm dependencies: Node 22+ fetch/FormData, plus ImageMagick (`magick`) for post-processing.
//
//   OPENAI_API_KEY=… npm run render -- [place-id …] [--variants day,night] [--force] [--dry-run]
//                                       [--style work/renders/<id>-day.png] [--model …] [--quality high]
//
// Inputs:  work/references/<place-id>/*.{jpg,jpeg,png,webp,heic}   (gitignored; exterior shots, no faces)
// Raw:     work/renders/<place-id>-<variant>.png                   (gitignored; full-resolution originals)
// Output:  assets/renders/<place-id>/<variant>-{240,480,720}.webp  + assets/renders/manifest.json
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { basename, extname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const run = promisify(execFile);
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const REFERENCES = join(ROOT, 'work/references');
const RAW = join(ROOT, 'work/renders');
const OUT = join(ROOT, 'assets/renders');
export const SIZES = [240, 480, 720];
export const DEFAULT_MODEL = 'gpt-image-2.5-sunburst'; // supports background: "transparent"; gpt-image-1 was shut down 2026-10-23

/** Shared art direction, derived from the Peng Zheng reference set: near-frontal 3/4 elevation, thin slab, nothing but the building. */
export const STYLE = [
  'View: a near-frontal elevation turned about 20 degrees so a narrow sliver of one side is visible; camera at roughly first-floor height looking very slightly down; long lens, almost no perspective distortion; verticals stay vertical.',
  'Model: only this one structure, standing on a thin, flat, pale warm-grey base slab that follows its footprint and extends slightly beyond it. Keep the real proportions, number of floors, façade materials, colours, windows, awnings and the exact signage text from the reference. Crisp, clean, slightly simplified surfaces, like a high-quality architect\'s scale model with realistic materials.',
  'Lighting: soft neutral daylight from the upper left; a gentle contact shadow on the slab only.',
  'Exclude: people, cars, bicycles, street furniture, neighbouring buildings, overhead wires, sky, ground beyond the slab, captions, labels or watermarks.',
  'Background: fully transparent. Centre the model horizontally with its base near the bottom edge, filling most of the frame width.',
].join('\n');

export const VARIANTS = {
  day: null, // rendered from the reference photos
  golden: 'Golden hour: warm low sunlight from the left, long soft warm highlights, slightly deeper shadows.',
  night: 'Night: deep blue ambient light, warm interior light glowing through the windows, signage and entrance lights lit as they would be at night.',
};

export function dayPrompt(place, { hasReference = true, hasStyle = false } = {}) {
  const source = hasReference
    ? `Turn the building shown in the reference photo${hasStyle ? 's (all but the last one)' : '(s)'} into a tiny architectural scale model: ${place.subject}. Use the reference only for the building's appearance; ignore anything else in the photo.`
    : `Create a tiny architectural scale model of ${place.subject}, faithful to the real structure.`;
  const style = hasStyle ? '\nMatch the camera angle, scale-model finish, base slab and lighting of the last image, which is a miniature from the same series.' : '';
  return `${source}${style}\n${STYLE}`;
}

export function variantPrompt(variant) {
  if (!VARIANTS[variant]) throw new TypeError(`Unknown variant "${variant}". Known: ${Object.keys(VARIANTS).join(', ')}`);
  return `This is a miniature architectural model. Keep the model, geometry, camera, framing, base slab and transparent background exactly the same. Change only the lighting.\n${VARIANTS[variant]}`;
}

export async function loadPlaces() {
  const { places } = JSON.parse(await readFile(join(ROOT, 'scripts/miniatures.json'), 'utf8'));
  return places;
}

const exists = path => stat(path).then(() => true, () => false);
const IMAGE = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic']);
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

async function referencesFor(id) {
  const dir = join(REFERENCES, id);
  if (!(await exists(dir))) return [];
  const files = (await readdir(dir)).filter(f => IMAGE.has(extname(f).toLowerCase()) && !f.startsWith('.')).sort();
  const out = [];
  for (const file of files.slice(0, 4)) {
    let path = join(dir, file);
    // HEIC isn't accepted by the API; downscale everything to keep uploads small.
    const prepared = join(RAW, 'refs', `${id}-${basename(file, extname(file))}.jpg`);
    await mkdir(join(RAW, 'refs'), { recursive: true });
    await run('magick', [path, '-auto-orient', '-resize', '1536x1536>', '-quality', '88', prepared]);
    out.push(prepared);
  }
  return out;
}

async function callImageAPI({ prompt, images, model, quality }) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is not set. Run: OPENAI_API_KEY=… npm run render');
  const form = new FormData();
  form.set('model', model);
  form.set('prompt', prompt);
  form.set('background', 'transparent');
  form.set('output_format', 'png');
  form.set('size', '1024x1024');
  form.set('quality', quality);
  form.set('n', '1');
  for (const path of images) {
    const type = MIME[extname(path).toLowerCase()] || 'image/png';
    form.append('image[]', new Blob([await readFile(path)], { type }), basename(path));
  }
  const endpoint = images.length ? 'edits' : 'generations';
  let body = form;
  let headers = { Authorization: `Bearer ${key}` };
  if (!images.length) { // generations is JSON-only
    body = JSON.stringify({ model, prompt, background: 'transparent', output_format: 'png', size: '1024x1024', quality, n: 1 });
    headers = { ...headers, 'Content-Type': 'application/json' };
  }
  const response = await fetch(`https://api.openai.com/v1/images/${endpoint}`, { method: 'POST', headers, body, signal: AbortSignal.timeout(300_000) });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`OpenAI ${response.status}: ${json.error?.message || response.statusText}`);
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new Error('OpenAI returned no image data');
  return Buffer.from(b64, 'base64');
}

/** Corner alpha < 0.5 means the background really is transparent. */
export async function hasTransparentCorners(path) {
  const { stdout } = await run('magick', [path, '-format', '%[fx:(p{0,0}.a+p{w-1,0}.a+p{0,h-1}.a+p{w-1,h-1}.a)/4]', 'info:']);
  return Number(stdout) < 0.5;
}

/** Fallback when a model ignores `background: transparent`: flood-fill the near-white backdrop from all four corners. */
export async function keyOutBackdrop(path) {
  const { stdout } = await run('magick', [path, '-format', '%w %h', 'info:']);
  const [w, h] = stdout.trim().split(' ').map(Number);
  const fills = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].flatMap(([x, y]) => ['-draw', `color ${x},${y} floodfill`]);
  await run('magick', [path, '-alpha', 'set', '-fuzz', '7%', '-fill', 'none', ...fills, path]);
}

/** Trim, square up with the base on the bottom edge (so a bottom-anchored marker stands on its coordinate), export WebP sizes. */
export async function exportSizes(raw, id, variant, outRoot = OUT, urlRoot = "assets/renders") {
  const dir = join(outRoot, id);
  await mkdir(dir, { recursive: true });
  const files = {};
  for (const size of SIZES) {
    const pad = Math.round(size * 0.04);
    const file = `${variant}-${size}.webp`;
    const inner = size - 2 * pad;
    await run('magick', [raw, '-trim', '+repage', '-resize', `${inner}x${inner}`, '-background', 'none',
      '-gravity', 'south', '-extent', `${size}x${size - pad}`, // centred, base on the bottom edge
      '-gravity', 'north', '-extent', `${size}x${size}`,       // then a small bottom margin for the contact shadow
      '-define', 'webp:alpha-quality=90', '-quality', size > 300 ? '82' : '86', join(dir, file)]);
    files[size] = `${urlRoot}/${id}/${file}`;
  }
  return files;
}

async function readManifest() {
  try { return JSON.parse(await readFile(join(OUT, 'manifest.json'), 'utf8')); } catch { return {}; }
}

function parseArgs(argv) {
  const args = { ids: [], variants: ['day', 'night'], force: false, dryRun: false, style: null, model: process.env.OPENAI_IMAGE_MODEL || DEFAULT_MODEL, quality: 'high' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--force') args.force = true;
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--variants') args.variants = argv[++i].split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--style') args.style = argv[++i];
    else if (a === '--model') args.model = argv[++i];
    else if (a === '--quality') args.quality = argv[++i];
    else if (a.startsWith('--')) throw new Error(`Unknown option ${a}`);
    else args.ids.push(a);
  }
  if (!args.variants.includes('day')) args.variants.unshift('day'); // other variants are relit from the day render
  for (const v of args.variants) if (!(v in VARIANTS)) throw new Error(`Unknown variant "${v}"`);
  return args;
}

async function renderPlace(place, args, manifest) {
  const refs = await referencesFor(place.id);
  const style = args.style && !args.style.includes(place.id) ? join(ROOT, args.style) : null;
  if (!refs.length && !place.textOnly) {
    return `skip  ${place.id}: add ${place.reference} photo(s) to work/references/${place.id}/`;
  }
  const entry = manifest[place.id] ?? {};
  entry.name = place.name;
  entry.city = place.city;
  entry.variants ??= {};
  const log = [];
  for (const variant of args.variants) {
    const raw = join(RAW, `${place.id}-${variant}.png`);
    const prompt = variant === 'day' ? dayPrompt(place, { hasReference: refs.length > 0, hasStyle: Boolean(style) }) : variantPrompt(variant);
    const inputs = variant === 'day' ? [...refs, ...(style ? [style] : [])] : [join(RAW, `${place.id}-day.png`)];
    if (args.dryRun) { log.push(`--- ${place.id} / ${variant} (${inputs.map(p => basename(p)).join(', ') || 'text only'})\n${prompt}`); continue; }
    if (args.force || !(await exists(raw))) {
      await writeFile(raw, await callImageAPI({ prompt, images: inputs, model: args.model, quality: args.quality }));
    }
    if (!(await hasTransparentCorners(raw))) { await keyOutBackdrop(raw); log.push(`note  ${place.id}/${variant}: background keyed out (model returned opaque)`); }
    entry.variants[variant] = await exportSizes(raw, place.id, variant);
    log.push(`ok    ${place.id}/${variant}`);
  }
  if (!args.dryRun) {
    entry.provenance = { generator: `OpenAI ${args.model}`, generatedOn: new Date().toISOString().slice(0, 10), reference: refs.length ? place.reference : 'text only', aiGenerated: true };
    manifest[place.id] = entry;
  }
  return log.join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const places = (await loadPlaces()).filter(p => !args.ids.length || args.ids.includes(p.id));
  if (!places.length) throw new Error(`No matching places. Known ids are in scripts/miniatures.json`);
  if (!args.dryRun) {
    await run('magick', ['-version']).catch(() => { throw new Error('ImageMagick is required: brew install imagemagick'); });
    if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not set. Run: OPENAI_API_KEY=… npm run render');
  }
  await mkdir(RAW, { recursive: true });
  const manifest = await readManifest();
  // A few at a time: each call can take ~30–90 s.
  const queue = [...places];
  const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
    for (let place; (place = queue.shift());) {
      try { console.log(await renderPlace(place, args, manifest)); }
      catch (error) { console.error(`fail  ${place.id}: ${error.message}`); process.exitCode = 1; }
    }
  });
  await Promise.all(workers);
  if (!args.dryRun) {
    const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
    await writeFile(join(OUT, 'manifest.json'), `${JSON.stringify(sorted, null, 2)}\n`);
    const sheets = Object.keys(sorted).flatMap(id => Object.keys(sorted[id].variants).map(v => join(OUT, id, `${v}-240.webp`)));
    if (sheets.length) await run('magick', ['montage', ...sheets, '-tile', '6x', '-geometry', '+6+6', '-background', '#eeeeee', join(RAW, 'contact-sheet.png')]).catch(() => {});
    console.log(`\nManifest: assets/renders/manifest.json. Review: work/renders/contact-sheet.png`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exit(1); });
}
