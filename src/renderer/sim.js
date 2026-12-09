'use strict';

/**
 * Car motion on a track. The track is any arc-length path with
 * pointAt(distance) and nearest(x, y). The desktop loop is one source;
 * a future window-edge path can be dropped in without changing this file.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeskSim = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const BASE_SPEED = 158;
  const MIN_SPEED = 48;
  const MAX_SPEED = 275;
  const SNAP_DISTANCE = 40;
  const CLICK_MAX_MOVE = 5;
  const CLICK_MAX_MS = 350;
  const SETTLE_SECONDS = 0.28;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerpAngle(a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function angleGap(a, b) {
    return Math.abs(lerpAngle(a, b, 1) - a);
  }

  /** Slope acceleration: positive grade is downhill on screen. */
  function speedFactor(angle) {
    const grade = Math.sin(angle);
    return clamp(1 + 0.85 * grade, MIN_SPEED / BASE_SPEED, MAX_SPEED / BASE_SPEED);
  }

  function createState() {
    return {
      model: 0,
      driving: true,
      s: 0,
      x: 0,
      y: 0,
      angle: 0,
      spin: 0,
      speed: BASE_SPEED,
      depth: 1,
      facing: 1,
      squash: 0,
      bump: 0,
      settling: null,
    };
  }

  function updateFacing(state) {
    const c = Math.cos(state.angle);
    if (state.facing !== 1 && state.facing !== -1) state.facing = c < 0 ? -1 : 1;
    if (c < -0.2) state.facing = -1;
    else if (c > 0.2) state.facing = 1;
    return state.facing;
  }

  function place(state, p, dt) {
    state.x = p.x;
    state.y = p.y;
    const targetDepth = p.depth == null ? 1 : p.depth;
    if (dt) {
      const turn = 1 - Math.exp(-16 * dt);
      state.angle = lerpAngle(state.angle, p.angle, turn);
      const depthK = 1 - Math.exp(-9 * dt);
      const from = state.depth == null ? targetDepth : state.depth;
      state.depth = from + (targetDepth - from) * depthK;
    } else {
      state.angle = p.angle;
      state.depth = targetDepth;
      state.facing = Math.cos(p.angle) < 0 ? -1 : 1;
    }
    updateFacing(state);
    state.spin = state.s / 6.5;
    state.bump = Math.min(2.2, (p.curve || 0) * 26);
    return state;
  }

  function sync(state, track) {
    state.settling = null;
    state.driving = true;
    state.squash = 0;
    if (!state.speed) state.speed = BASE_SPEED;
    return place(state, track.pointAt(state.s), 0);
  }

  function decaySquash(state, dt) {
    if (!state.squash) return;
    state.squash *= Math.exp(-7.5 * dt);
    if (state.squash < 0.02) state.squash = 0;
  }

  function step(state, track, dt) {
    if (!track) return state;
    const frame = Math.max(0, dt || 0);
    decaySquash(state, frame);
    if (state.settling) {
      const job = state.settling;
      job.t += frame;
      const u = Math.min(1, job.t / job.dur);
      const e = 1 - Math.pow(1 - u, 3);
      const target = track.pointAt(job.s);
      state.x = job.x0 + (target.x - job.x0) * e;
      state.y = job.y0 + (target.y - job.y0) * e;
      state.angle = lerpAngle(job.a0, target.angle, e);
      const fromDepth = job.depth0 == null ? 1 : job.depth0;
      state.depth = fromDepth + ((target.depth == null ? 1 : target.depth) - fromDepth) * e;
      updateFacing(state);
      state.bump = 0;
      if (u >= 1) {
        state.settling = null;
        state.driving = true;
        state.s = job.s;
        state.squash = 1;
        place(state, target, 0);
        state.squash = 1;
      }
      return state;
    }
    if (!state.driving) return state;
    const here = track.pointAt(state.s);
    const grade = Math.sin(here.angle);
    const accel = (BASE_SPEED - state.speed) * 1.35 + 340 * grade;
    state.speed = clamp(state.speed + accel * frame, MIN_SPEED, MAX_SPEED);
    state.s = (state.s + state.speed * frame) % track.length;
    if (state.s < 0) state.s += track.length;
    return place(state, track.pointAt(state.s), frame);
  }

  function dropAt(state, track, x, y) {
    const hit = track.nearest(x, y);
    if (hit.dist <= SNAP_DISTANCE) {
      state.driving = false;
      state.x = x;
      state.y = y;
      state.settling = {
        x0: x,
        y0: y,
        a0: state.angle || 0,
        depth0: state.depth == null ? 1 : state.depth,
        s: hit.s,
        t: 0,
        dur: SETTLE_SECONDS,
      };
      return 'snap';
    }
    state.settling = null;
    state.driving = false;
    state.x = x;
    state.y = y;
    return 'park';
  }

  function reset(state, track) {
    state.driving = true;
    state.s = 0;
    state.speed = BASE_SPEED;
    state.squash = 0;
    return sync(state, track);
  }

  function nextModel(state, count) {
    const n = count || 1;
    state.model = (state.model + 1) % n;
    return state.model;
  }

  function classifyRelease(movePx, elapsedMs) {
    if (movePx >= CLICK_MAX_MOVE) return 'drop';
    if (elapsedMs <= CLICK_MAX_MS) return 'switch';
    return 'none';
  }

  /**
   * Local-space hit test. `bounds` is {minX, maxX, minY, maxY} around the
   * track anchor (wheel contact). The car faces +x, roof toward -y, and is
   * flipped vertically when the nose points left so the roof stays screen-up.
   */
  function hitTest(px, py, state, bounds) {
    const dx = px - state.x;
    const dy = py - state.y;
    const cos = Math.cos(state.angle);
    const sin = Math.sin(state.angle);
    let lx = dx * cos + dy * sin;
    let ly = -dx * sin + dy * cos;
    if (cos < 0) ly = -ly;
    const pad = 8;
    return lx >= bounds.minX - pad && lx <= bounds.maxX + pad
      && ly >= bounds.minY - pad && ly <= bounds.maxY + pad;
  }

  return {
    BASE_SPEED,
    MIN_SPEED,
    MAX_SPEED,
    SNAP_DISTANCE,
    CLICK_MAX_MOVE,
    CLICK_MAX_MS,
    SETTLE_SECONDS,
    speedFactor,
    lerpAngle,
    angleGap,
    createState,
    updateFacing,
    sync,
    step,
    dropAt,
    reset,
    nextModel,
    classifyRelease,
    hitTest,
  };
});
