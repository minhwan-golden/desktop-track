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
  const BASE_SPEED = 168;
  const SNAP_DISTANCE = 40;
  const CLICK_MAX_MOVE = 5;
  const CLICK_MAX_MS = 350;

  function speedFactor(angle) {
    const grade = Math.sin(angle);
    return Math.min(1.5, Math.max(0.68, 1 + 0.42 * grade));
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
    };
  }

  function sync(state, track) {
    const p = track.pointAt(state.s);
    state.x = p.x;
    state.y = p.y;
    state.angle = p.angle;
    state.spin = state.s / 8;
    return state;
  }

  function step(state, track, dt) {
    if (!state.driving || !track) return state;
    const here = track.pointAt(state.s);
    const distance = BASE_SPEED * speedFactor(here.angle) * dt;
    state.s = (state.s + distance) % track.length;
    if (state.s < 0) state.s += track.length;
    return sync(state, track);
  }

  function dropAt(state, track, x, y) {
    const hit = track.nearest(x, y);
    if (hit.dist <= SNAP_DISTANCE) {
      state.driving = true;
      state.s = hit.s;
      sync(state, track);
      return 'snap';
    }
    state.driving = false;
    state.x = x;
    state.y = y;
    return 'park';
  }

  function reset(state, track) {
    state.driving = true;
    state.s = 0;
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
    SNAP_DISTANCE,
    CLICK_MAX_MOVE,
    CLICK_MAX_MS,
    speedFactor,
    createState,
    sync,
    step,
    dropAt,
    reset,
    nextModel,
    classifyRelease,
    hitTest,
  };
});
