import test from 'node:test';
import assert from 'node:assert/strict';
import { createTravelPlayback, travelDuration } from '../src/travel-playback.js';

function settle(playback, seconds = .8) {
  let state = playback.getState();
  for (let frame = 0; frame < seconds * 120 && !state.settled; frame++) state = playback.update(1 / 120);
  assert.equal(state.settled, true, 'the latest destination finishes within its short completion budget');
  return state;
}

test('initial jumps are under 700ms and drag response stays around 100ms at every scale', () => {
  assert.ok(travelDuration(500) < .35);
  assert.ok(travelDuration(6_500_000) <= .7);
  assert.equal(travelDuration(500, { interacting: true }), .1);
  assert.equal(travelDuration(6_500_000, { interacting: true, scrubVelocity: 40 }), .1);
  assert.equal(travelDuration(Infinity), travelDuration(0));
});

test('distance stays monotonic and bounded, then reaches the exact target without idle motion', () => {
  const playback = createTravelPlayback({ initialCursor: 50 });
  const requested = playback.setTarget(6_500_050);
  assert.equal(requested.cursor, 50);
  assert.equal(requested.longTravel, true);
  let previous = 50, state;
  for (let index = 0; index < 96; index++) {
    state = playback.update(1 / 120);
    assert.ok(state.cursor >= previous && state.cursor <= 6_500_050);
    previous = state.cursor;
  }
  assert.equal(state.cursor, 6_500_050); assert.equal(state.settled, true); assert.equal(state.velocity, 0);
  assert.deepEqual(playback.update(1 / 60), state);
});

test('active pursuit preserves velocity on retarget and reverses without moving toward the old target', () => {
  const playback = createTravelPlayback();
  playback.setTarget(10_000, { interacting: true });
  for (let index = 0; index < 3; index++) playback.update(1 / 60);
  const moving = playback.getState();
  const retargeted = playback.setTarget(15_000, { interacting: true });
  assert.equal(retargeted.cursor, moving.cursor);
  assert.equal(retargeted.velocity, moving.velocity);
  const reverse = playback.setTarget(-500, { interacting: true });
  assert.equal(reverse.cursor, moving.cursor);
  const next = playback.update(1 / 60);
  assert.ok(next.cursor < reverse.cursor && next.cursor > -500);
  assert.equal(settle(playback).cursor, -500);
});

test('nearby targets cannot overshoot even with a high incoming velocity', () => {
  const playback = createTravelPlayback();
  playback.setTarget(8_000_000, { interacting: true });
  for (let index = 0; index < 4; index++) playback.update(1 / 60);
  const before = playback.getState().cursor, target = before + 10;
  playback.setTarget(target, { interacting: true });
  for (let index = 0; index < 50; index++) {
    const state = playback.update(1 / 120);
    assert.ok(state.cursor >= before && state.cursor <= target);
  }
  assert.equal(playback.getState().cursor, target);
});

test('fast input follows only the latest target on the next frame, without an intent queue', () => {
  const playback = createTravelPlayback();
  for (let index = 1; index <= 6; index++) playback.setTarget(index * 1_000, { interacting: true, scrubVelocity: 80 });
  const state = playback.getState();
  assert.equal(state.target, 6_000); assert.equal(state.activeTarget, 6_000);
  assert.equal(state.coalescing, false); assert.equal(state.interacting, true);
  const next = playback.update(1 / 60);
  assert.ok(next.cursor > 0 && next.cursor < 6_000);
  for (let index = 0; index < 5; index++) playback.update(1 / 60);
  assert.ok(playback.getState().cursor > 6_000 * .9, 'pursuit reaches over90% of a static target in100ms');
});

test('release is applied even when the cursor is unchanged and ends within350ms local or550ms world', () => {
  for (const [distance, deadline] of [[10_000, .35], [6_500_000, .55]]) {
    const playback = createTravelPlayback();
    playback.setTarget(distance, { interacting: true, scrubVelocity: 40 });
    playback.update(1 / 60);
    const before = playback.getState().cursor;
    const released = playback.setTarget(distance, { interacting: false });
    assert.equal(released.interacting, false);
    assert.equal(released.cursor, before, 'release itself never jumps position');
    assert.equal(settle(playback, deadline).cursor, distance);
  }
});

test('snap frames share the release budget instead of continually restarting catch-up', () => {
  const playback = createTravelPlayback();
  playback.setTarget(1_000, { interacting: true }); playback.update(.02);
  playback.setTarget(1_000, { interacting: false });
  for (let index = 1; index <= 12; index++) {
    playback.setTarget(1_000 + index * 10, { interacting: false });
    playback.update(1 / 60);
  }
  assert.equal(settle(playback, .15).cursor, 1_120);
});

test('immediate mode cancels momentum and malformed input cannot corrupt state', () => {
  const playback = createTravelPlayback();
  playback.setTarget(10_000, { interacting: true }); playback.update(.02);
  const immediate = playback.setTarget(75, { immediate: true });
  assert.equal(immediate.cursor, 75); assert.equal(immediate.settled, true); assert.equal(immediate.velocity, 0);
  assert.deepEqual(playback.update(.02), immediate);
  assert.deepEqual(playback.setTarget(NaN), immediate);
  assert.deepEqual(playback.update(NaN), immediate);
  assert.deepEqual(playback.update(-1), immediate);
});

test('static-target pursuit is deterministic across frame rates', () => {
  const a = createTravelPlayback(), b = createTravelPlayback();
  a.setTarget(900_000, { interacting: true }); b.setTarget(900_000, { interacting: true });
  for (let frame = 0; frame < 6; frame++) a.update(1 / 60);
  for (let frame = 0; frame < 12; frame++) b.update(1 / 120);
  assert.ok(Math.abs(a.getState().cursor - b.getState().cursor) < 1e-6);
  assert.equal(settle(a).cursor, 900_000);
});


test('retargeting a fast chase nearby decelerates into the endpoint instead of clamping there instantly', () => {
  const playback = createTravelPlayback();
  playback.setTarget(8_000_000, { interacting: true });
  for (let index = 0; index < 4; index++) playback.update(1 / 60);
  const before = playback.getState().cursor, target = before + 100;
  playback.setTarget(target, { interacting: true });
  const first = playback.update(1 / 60), second = playback.update(1 / 60);
  assert.ok(first.cursor > before && first.cursor < target);
  assert.ok(second.cursor > first.cursor && second.cursor < target);
  assert.ok(second.velocity < first.velocity && second.velocity > 0);
  assert.equal(settle(playback).cursor, target);
});

test('a dropped active frame cannot consume more than50ms of pursuit motion', () => {
  const normal = createTravelPlayback(), stalled = createTravelPlayback();
  normal.setTarget(8_000, { interacting: true }); stalled.setTarget(8_000, { interacting: true });
  const expected = normal.update(.05), actual = stalled.update(.1);
  assert.ok(Math.abs(actual.cursor - expected.cursor) < 1e-9);
  assert.ok(actual.cursor < 8_000 * .65, 'the dot does not leap almost all the way after a dropped frame');
});

test('release still consumes real elapsed time on low-frame-rate updates', () => {
  const playback = createTravelPlayback();
  playback.setTarget(10_000, { interacting: true }); playback.update(.05);
  playback.setTarget(10_000, { interacting: false });
  for (let index = 0; index < 3; index++) playback.update(.1);
  assert.equal(playback.getState().settled, true);
  assert.equal(playback.getState().cursor, 10_000);
});
