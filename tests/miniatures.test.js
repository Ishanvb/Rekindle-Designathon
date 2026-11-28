import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlaces, dayPrompt, variantPrompt, VARIANTS, SIZES } from '../scripts/render-miniatures.mjs';

test('every miniature entry is complete, kebab-case and unique', async () => {
  const places = await loadPlaces();
  assert.equal(places.length, 15);
  assert.equal(new Set(places.map(p => p.id)).size, places.length);
  for (const place of places) {
    assert.match(place.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, place.id);
    assert.ok(['toronto', 'waterloo', 'barcelona', 'delhi'].includes(place.city), place.id);
    assert.ok(['own-photo', 'street-view'].includes(place.reference), place.id);
    assert.ok(place.name && place.subject.length > 20, place.id);
  }
});

test('prompts carry the shared art direction and never ask for people or an opaque background', async () => {
  const [place] = await loadPlaces();
  for (const prompt of [dayPrompt(place), dayPrompt(place, { hasReference: false }), dayPrompt(place, { hasStyle: true })]) {
    assert.match(prompt, /base slab/);
    assert.match(prompt, /transparent/);
    assert.match(prompt, /Exclude: people/);
    assert.ok(prompt.includes(place.subject));
  }
  assert.match(dayPrompt(place, { hasStyle: true }), /last image/);
  for (const variant of Object.keys(VARIANTS).filter(v => v !== 'day')) assert.match(variantPrompt(variant), /Change only the lighting/);
  assert.throws(() => variantPrompt('day'), TypeError);
  assert.deepEqual(SIZES, [240, 480, 720]);
});
