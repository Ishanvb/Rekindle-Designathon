import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { access } from 'node:fs/promises';
import { CITIES, PLACES, renderFor, PLACEHOLDER_RENDER } from '../src/places.js';

test('place fixtures are unique, valid and belong to a known city', async () => {
  const { places: prompts } = JSON.parse(await readFile(new URL('../scripts/miniatures.json', import.meta.url), 'utf8'));
  assert.equal(new Set(PLACES.map(p => p.id)).size, PLACES.length);
  assert.deepEqual(PLACES.map(p => p.id).sort(), prompts.map(p => p.id).sort());
  for (const p of PLACES) {
    assert.ok(CITIES.some(c => c.id === p.city), p.id);
    assert.ok(Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180, p.id);
  }
});

test('render lookup uses the manifest, collapses vector renders and falls back to the placeholder', async () => {
  const manifest = JSON.parse(await readFile(new URL('../assets/renders/manifest.json', import.meta.url), 'utf8'));
  for (const [id, entry] of Object.entries(manifest)) {
    for (const path of Object.values(entry.variants.day)) await access(new URL(`../${path}`, import.meta.url));
    assert.ok(PLACES.some(p => p.id === id), id);
  }
  assert.deepEqual(renderFor(manifest, 'pho-tien-thanh'), { src: 'assets/renders/pho-tien-thanh/day.svg', srcset: '', placeholder: false });
  assert.equal(renderFor(manifest, 'sagrada-familia').src, PLACEHOLDER_RENDER);
  const webp = { x: { variants: { day: { 240: 'a-240.webp', 480: 'a-480.webp', 720: 'a-720.webp' } } } };
  assert.equal(renderFor(webp, 'x').srcset, 'a-240.webp 1x, a-480.webp 2x, a-720.webp 3x');
});
