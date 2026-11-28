import test from 'node:test';
import assert from 'node:assert/strict';
import { countWords, limitColor, mentionQueryAt, findMentions, WORD_LIMIT } from '../src/note-editor.js';

const friends = [{ id: 'a', name: 'Maya' }, { id: 'b', name: 'Jordan' }, { id: 'c', name: 'Priya' }];

test('word count and limit gauge colour run from green to red', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('  one two\nthree  '), 3);
  assert.ok(WORD_LIMIT > 0);
  const hue = colour => Number(colour.match(/hsl\(([\d.]+)/)[1]);
  assert.ok(hue(limitColor(0)) > 120, 'starts green');
  assert.ok(hue(limitColor(1)) < 10, 'ends red');
  assert.ok(hue(limitColor(.5)) < hue(limitColor(.2)));
});

test('an @ at a word start opens a query; mid-word @ (emails) does not', () => {
  assert.deepEqual(mentionQueryAt('dinner with @Ma', 15), { start: 12, query: 'Ma' });
  assert.deepEqual(mentionQueryAt('@', 1), { start: 0, query: '' });
  assert.equal(mentionQueryAt('me@home', 7), null);
  assert.equal(mentionQueryAt('with @Maya and', 14), null);
});

test('typed or chosen friend names become mentions, case-insensitive, whole names only', () => {
  const text = 'Pho with @Maya and @jordan, then @Mayan and @Sam';
  const found = findMentions(text, friends);
  assert.deepEqual(found.map(range => range.name), ['Maya', 'Jordan']);
  assert.equal(text.slice(found[0].start, found[0].end), '@Maya');
  assert.equal(text.slice(found[1].start, found[1].end), '@jordan');
});
