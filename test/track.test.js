'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoopTrack, maxCornerDegrees, ROAD_WIDTH, BUILDING_WIDTH } = require('../src/renderer/track');

const SIZES = [
  [1280, 720],
  [1920, 1080],
  [2560, 1440],
  [1366, 768],
  [800, 600],
];

function weaveExtrema(track) {
  const { pillarX, top, bottom, wide } = track.layout;
  const samples = track.samples;
  let count = 0;
  for (let i = 1; i < samples.length - 1; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    const c = samples[i + 1];
    const dx1 = b.x - a.x;
    const dx2 = c.x - b.x;
    if (dx1 === 0 || dx2 === 0 || dx1 * dx2 >= 0) continue;
    if (b.y <= top + 6 || b.y >= bottom - 10) continue;
    const dx = Math.abs(b.x - pillarX);
    if (dx < 24 || dx > wide + 40) continue;
    count += 1;
  }
  return count;
}

for (const [w, h] of SIZES) {
  test(`desktop loop fits a ${w}x${h} work area`, () => {
    const track = createLoopTrack(w, h);
    const { pillarX, top, bottom, floorStart, railWidth } = track.layout;
    assert.equal(bottom, h - 26);
    assert.ok(track.length > w, 'loop should be longer than the width');
    assert.equal(track.samples.length > 50, true);

    const start = track.pointAt(0);
    assert.ok(Math.abs(start.x - pillarX) < 2, `start x ${start.x} vs pillar ${pillarX}`);
    assert.ok(Math.abs(start.y - top) < 2, `start y ${start.y} vs top ${top}`);

    let maxX = -Infinity;
    let minX = Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let wentRight = false;
    let wentAbove = false;
    for (let s = 0; s <= 220; s += 4) {
      const p = track.pointAt(s);
      if (p.x > pillarX + 24) wentRight = true;
      if (p.y < top - 4) wentAbove = true;
    }
    assert.equal(wentRight, true, 'track should leave the pillar toward the right');
    assert.equal(wentAbove, true, 'the opening hook should rise a little');

    for (const p of track.samples) {
      if (p.x > maxX) maxX = p.x;
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    assert.ok(minX < w * 0.09, `left arc should reach the left side, minX=${minX}`);
    assert.ok(minY > 6, `track should stay on screen, minY=${minY}`);
    assert.ok(maxY <= bottom + 0.75, `centerline should not sink below the taskbar hug, maxY=${maxY} bottom=${bottom}`);
    assert.ok(maxX < w - 8, `track should stay inside the right edge, maxX=${maxX}`);
    assert.ok(minX > 6, `track should stay inside the left edge, minX=${minX}`);

    const floor = track.samples.filter((p) => Math.abs(p.y - bottom) < 1.25);
    assert.ok(floor.length > 8, `expected a flat run above the taskbar, got ${floor.length} (floorStart ${floorStart})`);
    const floorXs = floor.map((p) => p.x);
    const span = Math.max(...floorXs) - Math.min(...floorXs);
    assert.ok(span > Math.min(120, w * 0.12), `bottom run span ${span}`);
    assert.ok(Math.max(...floorXs) >= pillarX - 8, 'bottom run should reach the pillar base');

    const end = track.pointAt(track.length - track.spacing);
    assert.ok(
      Math.hypot(end.x - start.x, end.y - start.y) < track.spacing * 2,
      'loop should close'
    );

    const corner = maxCornerDegrees(track);
    assert.ok(corner < 32, `path has a sharp corner of ${corner.toFixed(1)}°`);

    const swings = weaveExtrema(track);
    assert.ok(swings >= 3 && swings <= 6, `expected about 4 pillar swings, found ${swings}`);

    const depths = track.samples.map((p) => p.depth);
    assert.ok(Math.min(...depths) < 0.2, 'weave should pass behind the pillar');
    assert.ok(Math.max(...depths) > 0.9, 'track should also run in front of the pillar');

    const back = track.samples.filter((p) => p.layer === 'back');
    assert.ok(back.length > 20, 'leftward weaves should pass behind the pillar');
    for (const p of back) {
      assert.ok(Math.abs(p.x - pillarX) < track.layout.wide + 50, 'back layer should stay on the pillar weave');
      assert.ok(p.y < bottom - 8 && p.y > 4, 'back layer stays on the spiral and the roof hook');
    }
    assert.ok(track.runs.front.length > 0);
    assert.ok(track.runs.back.length > 0);

    assert.equal(track.layout.roadWidth, 24);
    assert.equal(track.layout.buildingWidth, 56);
    assert.equal(ROAD_WIDTH, 24);
    assert.equal(BUILDING_WIDTH, 56);

    const roofBehind = track.samples.filter((p) => p.layer === 'back' && p.y < top + 30);
    assert.ok(roofBehind.length > 4, 'the leftward roof crossing is behind the building');
    for (const p of track.samples) {
      if (p.layer === 'back') assert.ok(p.depth < 0.5, 'back samples stay behind');
      else assert.ok(p.depth > 0.5, 'front samples stay in front');
    }
    const occluded = track.samples.filter((p) => {
      return p.layer === 'back' && Math.abs(p.x - pillarX) < track.layout.buildingWidth / 2;
    });
    assert.ok(occluded.length > 6, 'back centerline crosses the 56px tower');
  });
}

test('nearest point snaps along the centerline', () => {
  const track = createLoopTrack(1280, 720);
  const on = track.pointAt(400);
  const hit = track.nearest(on.x, on.y);
  assert.ok(hit.dist < 1.5, `dist ${hit.dist}`);

  const far = track.nearest(1260, 20);
  assert.ok(far.dist > 40, `top-right should be off the track, dist ${far.dist}`);
});

test('arc-length samples are evenly spaced', () => {
  const track = createLoopTrack(1280, 720);
  const samples = track.samples;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    assert.ok(Math.abs(d - track.spacing) < 0.65, `spacing ${d} vs ${track.spacing}`);
  }
});
