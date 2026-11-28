import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PLACES, renderAlt } from '../src/places.js';
import { renderPrompt, PROMPT_VERSION } from '../scripts/render.mjs';

test('every place has a unique id, valid coordinates and a render path matching its id', () => {
  const ids = PLACES.map(p => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of PLACES) {
    assert.ok(Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90, `${p.id} latitude`);
    assert.ok(Number.isFinite(p.longitude) && Math.abs(p.longitude) <= 180, `${p.id} longitude`);
    assert.equal(p.render, `assets/renders/${p.id}.webp`);
    assert.ok(p.renderDetails && p.renderDetails.length > 10, `${p.id} renderDetails`);
    assert.ok(/^(work\/sources|assets\/memories)\//.test(p.renderSource || ''), `${p.id} renderSource is a gitignored or committed reference`);
  }
});

test('the manifest and the places list agree', async () => {
  const manifest = JSON.parse(await readFile(new URL('../assets/renders/manifest.json', import.meta.url), 'utf8'));
  const ids = new Set(PLACES.map(p => p.id));
  for (const [id, entry] of Object.entries(manifest)) {
    assert.ok(ids.has(id), `manifest entry ${id} is a known place`);
    if (entry.render) {
      const place = PLACES.find(p => p.id === id);
      assert.equal(entry.render.path, place.render);
      assert.equal(entry.render.aiGenerated, true);
      assert.ok(entry.render.model && entry.render.promptVersion && entry.render.generatedAt);
    }
  }
});

test('one shared prompt template, filled per place, with the agreed look', () => {
  const place = PLACES.find(p => p.id === 'sagrada-familia');
  const prompt = renderPrompt(place, { hasSource: true, hasStyle: true });
  assert.match(prompt, /Sagrada Família, Barcelona, Spain/);
  assert.match(prompt, /isometric three-quarter view/);
  assert.match(prompt, /transparent/);
  assert.match(prompt, /approved miniature from the same series/);
  assert.doesNotMatch(renderPrompt(place, { hasSource: false, hasStyle: false }), /reference photo|approved miniature/);
  assert.ok(PROMPT_VERSION);
  assert.equal(renderAlt(place), 'Miniature model of Sagrada Família');
});
