'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoopTrack } = require('../src/renderer/track');
const {
  createState,
  step,
  dropAt,
  reset,
  nextModel,
  classifyRelease,
  hitTest,
  speedFactor,
  SNAP_DISTANCE,
  CLICK_MAX_MOVE,
  CLICK_MAX_MS,
} = require('../src/renderer/sim');
const { CAR_MODELS, modelCount, SPRITE_SPEC, spriteFileName, boundsFor, spriteBounds } = require('../src/renderer/cars');

test('short click cycles cars and a drag drops', () => {
  assert.equal(classifyRelease(0, 80), 'switch');
  assert.equal(classifyRelease(4.9, CLICK_MAX_MS), 'switch');
  assert.equal(classifyRelease(CLICK_MAX_MOVE, 40), 'drop');
  assert.equal(classifyRelease(2, CLICK_MAX_MS + 50), 'none');
});

test('five distinct toy cars', () => {
  assert.equal(modelCount(), 5);
  const names = new Set(CAR_MODELS.map((car) => car.name));
  assert.equal(names.size, 5);
  assert.deepEqual(
    CAR_MODELS.map((car) => car.id),
    ['race', 'taxi', 'pickup', 'police', 'beetle']
  );
});

test('drop near the track snaps, drop away parks', () => {
  const track = createLoopTrack(1440, 900);
  const state = createState();
  reset(state, track);

  const on = track.pointAt(track.length * 0.33);
  const nx = Math.sin(on.angle);
  const ny = -Math.cos(on.angle);
  const near = dropAt(state, track, on.x + nx * (SNAP_DISTANCE - 8), on.y + ny * (SNAP_DISTANCE - 8));
  assert.equal(near, 'snap');
  assert.equal(state.driving, true);
  assert.ok(Math.hypot(state.x - on.x, state.y - on.y) < SNAP_DISTANCE + 4);

  const parked = dropAt(state, track, 1420, 24);
  assert.equal(parked, 'park');
  assert.equal(state.driving, false);
  assert.equal(state.x, 1420);
  assert.equal(state.y, 24);

  reset(state, track);
  assert.equal(state.driving, true);
  assert.ok(Math.abs(state.x - track.layout.pillarX) < 2);
  assert.ok(Math.abs(state.y - track.layout.top) < 2);
});

test('downhill is faster than uphill and the car stays on the loop', () => {
  assert.ok(speedFactor(Math.PI / 2) > speedFactor(0));
  assert.ok(speedFactor(-Math.PI / 2) < speedFactor(0));

  const track = createLoopTrack(1280, 720);
  const down = createState();
  const up = createState();
  const downhill = track.samples.find((p) => Math.sin(p.angle) > 0.45);
  const uphill = track.samples.find((p) => Math.sin(p.angle) < -0.45);
  assert.ok(downhill, 'expected a downhill stretch');
  assert.ok(uphill, 'expected an uphill stretch');
  down.s = downhill.s;
  up.s = uphill.s;
  const beforeDown = down.s;
  const beforeUp = up.s;
  step(down, track, 0.2);
  step(up, track, 0.2);
  const downDist = (down.s - beforeDown + track.length) % track.length;
  const upDist = (up.s - beforeUp + track.length) % track.length;
  assert.ok(downDist > upDist, `down ${downDist} up ${upDist}`);

  const state = createState();
  reset(state, track);
  for (let i = 0; i < 400; i++) step(state, track, 1 / 60);
  const hit = track.nearest(state.x, state.y);
  assert.ok(hit.dist < 1.5);
  assert.equal(state.driving, true);
});

test('click hit area follows the car and misses empty desktop', () => {
  const bounds = boundsFor(0);
  const state = { x: 400, y: 300, angle: 0 };
  assert.equal(hitTest(400, 300, state, bounds), true);
  assert.equal(hitTest(400 + bounds.maxX + 40, 300, state, bounds), false);
  state.angle = Math.PI;
  assert.equal(hitTest(400 - 20, 300, state, bounds), true);
  assert.equal(hitTest(10, 10, state, bounds), false);
});

test('sprite spec matches the designer handoff', () => {
  assert.equal(SPRITE_SPEC.fileWidth, 128);
  assert.equal(SPRITE_SPEC.fileHeight, 64);
  assert.equal(SPRITE_SPEC.displayWidth, 64);
  assert.equal(SPRITE_SPEC.displayHeight, 32);
  assert.equal(SPRITE_SPEC.anchorX, 64);
  assert.equal(SPRITE_SPEC.anchorY, 58);
  assert.equal(SPRITE_SPEC.directory, 'assets/cars');
  assert.deepEqual(
    CAR_MODELS.map((_car, index) => spriteFileName(index)),
    ['car-1.png', 'car-2.png', 'car-3.png', 'car-4.png', 'car-5.png']
  );
  const box = spriteBounds();
  assert.equal(box.minX, -32);
  assert.equal(box.maxX, 32);
  assert.equal(box.minY, -29);
  assert.equal(box.maxY, 3);
  assert.equal(box.maxY - box.minY, 32);
});

test('change car wraps', () => {
  const state = createState();
  for (let i = 0; i < modelCount(); i++) nextModel(state, modelCount());
  assert.equal(state.model, 0);
});
