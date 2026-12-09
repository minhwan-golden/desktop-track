'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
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
  lerpAngle,
  SNAP_DISTANCE,
  CLICK_MAX_MOVE,
  CLICK_MAX_MS,
  MIN_SPEED,
  MAX_SPEED,
} = require('../src/renderer/sim');
const { CAR_MODELS, modelCount, SPRITE_SPEC, directionFileName } = require('../src/renderer/cars');

test('short click cycles cars and a drag drops', () => {
  assert.equal(classifyRelease(0, 80), 'switch');
  assert.equal(classifyRelease(4.9, CLICK_MAX_MS), 'switch');
  assert.equal(classifyRelease(CLICK_MAX_MOVE, 40), 'drop');
  assert.equal(classifyRelease(2, CLICK_MAX_MS + 50), 'none');
});

test('five original toy cars, no beetle', () => {
  assert.equal(modelCount(), 5);
  assert.deepEqual(
    CAR_MODELS.map((car) => car.id),
    ['box_van', 'toy_pickup', 'formula', 'icecream_truck', 'city_car']
  );
  assert.equal(CAR_MODELS.some((car) => car.id === 'beetle'), false);
});

test('drop near the track snaps, drop away parks', () => {
  const track = createLoopTrack(1440, 900);
  const state = createState();
  reset(state, track);

  const on = track.pointAt(track.length * 0.33);
  const nx = Math.sin(on.angle);
  const ny = -Math.cos(on.angle);
  const dropX = on.x + nx * (SNAP_DISTANCE - 8);
  const dropY = on.y + ny * (SNAP_DISTANCE - 8);
  const near = dropAt(state, track, dropX, dropY);
  assert.equal(near, 'snap');
  assert.equal(state.driving, false);
  assert.ok(state.settling);
  assert.ok(Math.hypot(state.x - dropX, state.y - dropY) < 1);
  step(state, track, 0.05);
  assert.equal(state.driving, false);
  assert.ok(Math.hypot(state.x - on.x, state.y - on.y) > 4, 'ease-out should still be in progress');
  step(state, track, 0.3);
  assert.equal(state.driving, true);
  assert.equal(state.settling, null);
  assert.ok(track.nearest(state.x, state.y).dist < 2);
  assert.ok(state.squash > 0.5, 'landing squash');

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
  assert.ok(state.speed >= MIN_SPEED && state.speed <= MAX_SPEED);
});

test('heading eases toward the tangent instead of snapping', () => {
  const track = createLoopTrack(1280, 720);
  const state = createState();
  reset(state, track);
  state.s = track.length * 0.22;
  state.angle = track.pointAt(state.s).angle + Math.PI * 0.85;
  const before = state.angle;
  step(state, track, 1 / 60);
  const target = track.pointAt(state.s).angle;
  const remaining = Math.abs(lerpAngle(state.angle, target, 1) - state.angle);
  const moved = Math.abs(lerpAngle(before, state.angle, 1) - before);
  const initial = Math.abs(lerpAngle(before, target, 1) - before);
  assert.ok(moved > 0.01, 'angle should start turning');
  assert.ok(moved < initial * 0.55, `turned too far in one frame (${moved} of ${initial})`);
  assert.ok(remaining > 0.2);
});

test('click hit area is around the pivot and does not mirror', () => {
  const state = { x: 400, y: 300, angle: 0, depth: 1 };
  assert.equal(hitTest(400, 290, state), true);
  assert.equal(hitTest(400, 360, state), false);
  state.angle = Math.PI;
  assert.equal(hitTest(400, 290, state), true);
  assert.equal(hitTest(10, 10, state), false);
});

test('spiral headings come from the screen tangent and pass through diagonals', () => {
  const { selectDirection } = require('../src/renderer/cars');
  const track = createLoopTrack(1280, 720);
  const state = createState();
  reset(state, track);
  const seen = new Set();
  let prev = null;
  for (let i = 0; i < 30 * 16; i++) {
    step(state, track, 1 / 30);
    const frame = selectDirection(state.angle, prev);
    if (prev != null) {
      const jump = Math.min((frame - prev + 32) % 32, (prev - frame + 32) % 32);
      assert.ok(jump <= 1, `heading jumped ${jump} frames at s=${state.s.toFixed(0)}`);
    }
    const path = track.pointAt(state.s);
    const gap = Math.abs(lerpAngle(state.angle, path.angle, 1) - state.angle);
    assert.ok(gap < 0.9, 'car heading stays on the screen tangent');
    seen.add(frame);
    prev = frame;
  }
  const diagonals = [...seen].filter((frame) => frame % 8 !== 0);
  assert.ok(diagonals.length >= 8, `expected intermediate headings, saw ${[...seen].sort((a, b) => a - b)}`);
});

test('32 directions match canvas atan2 and hold across a boundary', () => {
  const { selectDirection, rawDirection, DIRECTION_COUNT } = require('../src/renderer/cars');
  assert.equal(DIRECTION_COUNT, 32);
  assert.equal(rawDirection(0), 0);
  assert.equal(rawDirection(Math.PI / 2), 8);
  assert.equal(rawDirection(Math.PI), 16);
  assert.equal(rawDirection(-Math.PI / 2), 24);
  const step = Math.PI * 2 / 32;
  assert.equal(selectDirection(step * 0.4, 0), 0);
  assert.equal(selectDirection(step * 0.8, 0), 1);
});

test('direction sprites are 256 square with a center pivot spec', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tools', 'render', 'config.json'), 'utf8'));
  assert.equal(cfg.directions, SPRITE_SPEC.directions);
  assert.equal(SPRITE_SPEC.fileWidth, 256);
  assert.equal(SPRITE_SPEC.displayWidth, 128);
  assert.equal(SPRITE_SPEC.anchorX, 128);
  assert.equal(SPRITE_SPEC.anchorY, 128);
  const dir = path.join(__dirname, '..', 'assets', 'cars');
  for (const car of CAR_MODELS) {
    const buf = fs.readFileSync(path.join(dir, directionFileName(car.id, 0)));
    assert.equal(buf.readUInt32BE(16), 256);
    assert.equal(buf.readUInt32BE(20), 256);
    assert.equal(buf[25], 6);
    assert.equal(fs.existsSync(path.join(dir, directionFileName(car.id, 31))), true);
  }
});

test('change car wraps', () => {
  const state = createState();
  for (let i = 0; i < modelCount(); i++) nextModel(state, modelCount());
  assert.equal(state.model, 0);
});
