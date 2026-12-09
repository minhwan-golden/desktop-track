'use strict';

/**
 * Desktop-loop track.
 *
 * The shape follows the owner's sketch. The window is the primary monitor's
 * work area, so y = height is the top edge of the taskbar:
 *
 *   - A thin pillar stands center-left, from the taskbar to near the top.
 *   - The car starts on top of the pillar.
 *   - The track goes right a little, then loops over to the left in a wide
 *     arc down the left side.
 *   - It runs back along the bottom, hugging the taskbar, to the pillar base.
 *   - It weaves up the pillar in four swings, wider at the bottom.
 *
 * The result is one closed polyline sampled by arc length. drawTrack paints
 * leftward weaves behind the pillar and rightward weaves in front of it.
 *
 * A future source can return this same object for window top-edges
 * (see src/future/window-edges.js). Callers only need pointAt, nearest,
 * length, samples, runs, and layout.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeskTrack = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Display pixels. 1 Blender unit = 16px. The blue driving surface is 24px;
  // cream lips sit on both edges and the side wall hangs below the centerline.
  const RAIL_WIDTH = 24;
  const ROAD_WIDTH = 24;
  const BUILDING_WIDTH = 56;
  const SAMPLE_SPACING = 3;
  const DISPLAY_PER_FILE = 0.5;
  // Roof deck (cream walking surface) inside building_roof.png, file pixels.
  const ROOF_FILE_H = 208;
  const ROOF_DECK_FILE_Y = 152;
  const FLOOR_PERIOD_FILE = 58.003698370345596;
  const BASE_ORIGIN_FILE_X = 86;
  const BASE_ORIGIN_FILE_Y = 43.04785314202309;
  // Side wall 0.45 BU seen at 25° elevation, and 0.18 BU cream lips.
  const WALL_DROP = 0.45 * Math.cos((25 * Math.PI) / 180) * 16;
  const LIP_PX = 0.18 * 16;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /**
   * Replace corners of a coarse polyline with circular arcs so the
   * centerline cannot kink. Radius shrinks when a segment is short.
   */
  function filletPolyline(points, radius) {
    const out = [];
    const n = points.length;
    if (n === 0) return out;
    out.push({ x: points[0].x, y: points[0].y });
    for (let i = 1; i < n - 1; i++) {
      const a = points[i - 1];
      const b = points[i];
      const c = points[i + 1];
      const v1x = b.x - a.x;
      const v1y = b.y - a.y;
      const v2x = c.x - b.x;
      const v2y = c.y - b.y;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 < 1 || l2 < 1) continue;
      const u1x = v1x / l1;
      const u1y = v1y / l1;
      const u2x = v2x / l2;
      const u2y = v2y / l2;
      const dot = clamp(u1x * u2x + u1y * u2y, -1, 1);
      const deflection = Math.acos(dot);
      if (deflection < 0.02) continue;
      const half = deflection / 2;
      const tanHalf = Math.tan(half);
      if (tanHalf < 1e-4) continue;
      const maxSet = Math.min(l1, l2) * 0.48;
      let setback = radius * tanHalf;
      if (setback > maxSet) setback = maxSet;
      const rEff = setback / tanHalf;
      const pStart = { x: b.x - u1x * setback, y: b.y - u1y * setback };
      const pEnd = { x: b.x + u2x * setback, y: b.y + u2y * setback };
      let nx = -u1y;
      let ny = u1x;
      if (nx * u2x + ny * u2y < 0) {
        nx = -nx;
        ny = -ny;
      }
      const center = { x: pStart.x + nx * rEff, y: pStart.y + ny * rEff };
      const a0 = Math.atan2(pStart.y - center.y, pStart.x - center.x);
      const a1 = Math.atan2(pEnd.y - center.y, pEnd.x - center.x);
      let sweep = a1 - a0;
      while (sweep > Math.PI) sweep -= Math.PI * 2;
      while (sweep < -Math.PI) sweep += Math.PI * 2;
      if (Math.abs(Math.abs(sweep) - deflection) > 0.35) {
        sweep += sweep < 0 ? Math.PI * 2 : -Math.PI * 2;
      }
      const steps = Math.max(3, Math.ceil((Math.abs(sweep) * Math.max(rEff, 8)) / 2));
      for (let k = 0; k <= steps; k++) {
        const ang = a0 + sweep * (k / steps);
        out.push({
          x: center.x + Math.cos(ang) * rEff,
          y: center.y + Math.sin(ang) * rEff,
        });
      }
    }
    out.push({ x: points[n - 1].x, y: points[n - 1].y });
    return out;
  }

  function buildLoopPolyline(w, h) {
    const margin = 18;
    const px = clamp(w * 0.4, 200, w - 160);
    // The roof deck is where the loop starts. Repeat floor tiles so that
    // deck lands on this band, then use the deck's real y as the track top.
    const desiredTop = clamp(h * 0.135, 96, h * 0.22);
    const stack = buildingStack(h, desiredTop);
    const top = stack.deckY;
    // Room under the centerline for the side wall, the lower cream lip, and the 2px shadow.
    const bottom = h - 26;
    const left = clamp(w * 0.048, margin, px * 0.4);
    const wide = Math.max(64, Math.min(px - left - w * 0.11, w - px - margin, w * 0.18));
    const narrow = Math.max(36, Math.min(wide * 0.28, w * 0.05, 84));
    const flatX = clamp(left + Math.max(80, w * 0.1), left + 70, px - 110);
    const filletR = clamp(Math.min(w, h) * 0.045, 36, 72);
    // Ellipse hook: right a little, over the top, then left. rx/ry keep the
    // tightest curvature (the right-hand tip) gentler than ~24px radius.
    const ry = clamp((top - 18) / 1.87, 26, 52);
    const rx = clamp((ry * ry) / 24, 32, Math.min(130, w * 0.11));
    const theta0 = -1.05;
    const theta1 = 2.2;

    const pts = [];
    function push(x, y, layer) {
      const yy = y > bottom ? bottom : y;
      const last = pts[pts.length - 1];
      if (last && Math.hypot(last.x - x, last.y - yy) < 0.35) return;
      pts.push({ x, y: yy, layer });
    }

    function cubic(p0, p1, p2, p3, layer, n) {
      for (let i = 0; i <= n; i++) {
        if (i === 0 && pts.length) continue;
        const t = i / n;
        const u = 1 - t;
        push(
          u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
          u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
          layer
        );
      }
    }

    // Right a little, over the pillar cap, then a wide arc down the left
    // side onto the taskbar. The landing controls stay on or above the
    // bottom line so the curve cannot bow into the taskbar.
    const floorJoin = Math.min(px - 40, flatX + Math.max(80, w * 0.06));
    const cx = px - rx * Math.cos(theta0);
    const cy = top + ry * Math.sin(theta0);
    const hookSteps = Math.max(24, Math.ceil((theta1 - theta0) * Math.max(rx, ry) / 2));
    for (let i = 0; i <= hookSteps; i++) {
      const theta = theta0 + (theta1 - theta0) * (i / hookSteps);
      push(cx + rx * Math.cos(theta), cy - ry * Math.sin(theta), 'front');
    }
    const hookEnd = pts[pts.length - 1];
    const hookPrev = pts[pts.length - 2];
    const exitLen = Math.hypot(hookEnd.x - hookPrev.x, hookEnd.y - hookPrev.y) || 1;
    const exitX = (hookEnd.x - hookPrev.x) / exitLen;
    const exitY = (hookEnd.y - hookPrev.y) / exitLen;
    const coarse = [
      hookEnd,
      { x: hookEnd.x + exitX * 64, y: hookEnd.y + exitY * 64 },
      { x: left + w * 0.03, y: h * 0.22 },
      { x: left, y: h * 0.4 },
      { x: left, y: h * 0.6 },
      { x: left + w * 0.035, y: h * 0.78 },
      { x: flatX - Math.min(28, w * 0.025), y: bottom - 14 },
      { x: flatX, y: bottom },
      { x: floorJoin, y: bottom },
    ];
    const filleted = filletPolyline(coarse, filletR);
    for (let i = 0; i < filleted.length; i++) push(filleted[i].x, filleted[i].y, 'front');

    const floorStart = pts[pts.length - 1].x;
    const floorSteps = Math.max(4, Math.round((px - floorStart) / 8));
    for (let i = 1; i <= floorSteps; i++) {
      const t = i / floorSteps;
      push(floorStart + (px - floorStart) * t, bottom, 'front');
    }

    function ampAt(u) {
      const s = u * u * (3 - 2 * u);
      return wide + (narrow - wide) * s;
    }
    function zig(u) {
      return {
        x: px + Math.sin(u * Math.PI * 4) * ampAt(u),
        y: bottom + (top - bottom) * u,
      };
    }

    // Four upward swings (right, left, right, left), wider at the bottom.
    // u=0 is the pillar base, already the end of the straight taskbar run,
    // and the sine leaves it heading up-right. The last sample is the
    // narrow left peak; a bezier then closes over the cap.
    const uEnd = 0.875;
    const zigSteps = 320;
    let prev = { x: px, y: bottom };
    for (let i = 1; i <= zigSteps; i++) {
      const u = (uEnd * i) / zigSteps;
      const p = zig(u);
      const layer = p.x - prev.x < -0.05 ? 'back' : 'front';
      push(p.x, p.y, layer);
      prev = p;
    }

    const peak = zig(uEnd);
    const rise = Math.min(90, Math.max(24, (peak.y - top) * 0.62));
    const leaveX = -rx * Math.sin(theta0);
    const leaveY = -ry * Math.cos(theta0);
    const leaveLen = Math.hypot(leaveX, leaveY) || 1;
    cubic(
      peak,
      { x: peak.x, y: Math.max(top + 6, peak.y - rise) },
      {
        x: px - (leaveX / leaveLen) * 42,
        y: top - (leaveY / leaveLen) * 42,
      },
      { x: px, y: top },
      'front',
      28
    );

    return {
      points: pts,
      layout: {
        width: w,
        height: h,
        pillarX: px,
        top,
        bottom,
        flatX,
        floorStart,
        left,
        wide,
        narrow,
        railWidth: RAIL_WIDTH,
        roadWidth: ROAD_WIDTH,
        buildingWidth: BUILDING_WIDTH,
        floors: stack.floors,
        pillarWidth: BUILDING_WIDTH,
      },
    };
  }

  /**
   * How many floor tiles put the roof deck near desiredTop.
   * Pieces stack roof + tile×N + base. Display scale is half the file.
   */
  function buildingStack(height, desiredTop) {
    const fixedFile = (ROOF_FILE_H - ROOF_DECK_FILE_Y) + BASE_ORIGIN_FILE_Y;
    let floors = Math.round(((height - desiredTop) / DISPLAY_PER_FILE - fixedFile) / FLOOR_PERIOD_FILE);
    if (floors < 4) floors = 4;
    if (floors > 48) floors = 48;
    function deckY(n) {
      return height - (fixedFile + n * FLOOR_PERIOD_FILE) * DISPLAY_PER_FILE;
    }
    // Keep the opening hook, which rises above the deck, on screen.
    while (deckY(floors) < 72 && floors > 4) floors -= 1;
    return { floors, deckY: deckY(floors) };
  }

  function pointAlong(pts, cum, total, close, distance) {
    let d = distance % total;
    if (d < 0) d += total;
    const loopLen = cum[cum.length - 1];
    if (d >= loopLen - 1e-6) {
      const last = pts[pts.length - 1];
      const first = pts[0];
      const t = close < 1e-6 ? 0 : (d - loopLen) / close;
      return {
        x: last.x + (first.x - last.x) * t,
        y: last.y + (first.y - last.y) * t,
        layer: first.layer,
        s: distance,
      };
    }
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const seg = cum[lo + 1] - cum[lo] || 1;
    const t = (d - cum[lo]) / seg;
    const p = pts[lo];
    const q = pts[lo + 1];
    return {
      x: p.x + (q.x - p.x) * t,
      y: p.y + (q.y - p.y) * t,
      layer: q.layer,
      s: distance,
    };
  }

  function resampleClosed(raw, spacingTarget) {
    const pts = [];
    for (let i = 0; i < raw.length; i++) {
      const p = raw[i];
      const last = pts[pts.length - 1];
      if (last && Math.hypot(last.x - p.x, last.y - p.y) < 0.2) continue;
      pts.push({ x: p.x, y: p.y, layer: p.layer });
    }
    if (pts.length > 2) {
      const a = pts[0];
      const b = pts[pts.length - 1];
      if (Math.hypot(a.x - b.x, a.y - b.y) < 1.25) pts.pop();
    }

    const cum = [0];
    for (let i = 1; i < pts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    }
    const first = pts[0];
    const last = pts[pts.length - 1];
    const close = Math.hypot(first.x - last.x, first.y - last.y);
    const total = cum[cum.length - 1] + close;
    const n = Math.max(12, Math.round(total / spacingTarget));
    const step = total / n;
    const samples = [];
    for (let i = 0; i < n; i++) {
      const p = pointAlong(pts, cum, total, close, i * step);
      p.s = i * step;
      samples.push(p);
    }
    for (let i = 0; i < n; i++) {
      const a = samples[(i - 1 + n) % n];
      const b = samples[(i + 1) % n];
      samples[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
    }
    return { samples, length: total, spacing: step };
  }

  function angleDelta(a, b) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /**
   * depth 0 = behind the building (smaller, dimmer), 1 = in front.
   * A segment is behind when its screen-space tangent points left while it
   * is on the spiral or crossing the roof. The tower body is 56px wide.
   * Back samples stay below 0.5 so the car is drawn before the building,
   * including the roof crossing the old cutoff used to leave in front.
   */
  function classifySamples(samples, layout) {
    const n = samples.length;
    const half = layout.buildingWidth / 2;
    const behind = new Array(n);
    for (let i = 0; i < n; i++) {
      const p = samples[i];
      const prev = samples[(i - 1 + n) % n];
      const dx = p.x - prev.x;
      const localX = Math.abs(p.x - layout.pillarX);
      const aboveTaskbar = p.y < layout.bottom - 18;
      const onSpiral = localX < layout.wide + 30 && aboveTaskbar && p.y > layout.top - 140;
      const overRoof = localX < half + 48 && p.y < layout.top + 90;
      behind[i] = dx < -0.04 && (onSpiral || overRoof);
    }
    const radius = 6;
    for (let i = 0; i < n; i++) {
      let sum = 0;
      let weight = 0;
      for (let k = -radius; k <= radius; k++) {
        const w = radius + 1 - Math.abs(k);
        sum += (behind[(i + k + n) % n] ? 0 : 1) * w;
        weight += w;
      }
      const smoothed = sum / weight;
      samples[i].depth = behind[i] ? Math.min(smoothed, 0.34) : Math.max(smoothed, 0.66);
      samples[i].layer = behind[i] ? 'back' : 'front';
      const ahead = samples[(i + 1) % n];
      samples[i].curve = Math.abs(angleDelta(samples[i].angle, ahead.angle));
    }
  }

  function layerRuns(samples, layer) {
    const n = samples.length;
    if (!n) return [];
    const isLayer = (i) => samples[((i % n) + n) % n].layer === layer;
    let origin = -1;
    for (let i = 0; i < n; i++) {
      if (!isLayer(i)) {
        origin = i;
        break;
      }
    }
    if (origin === -1) {
      const run = samples.slice();
      run.push(samples[0]);
      return [run];
    }
    const runs = [];
    let i = 0;
    while (i < n) {
      const idx = (origin + i) % n;
      if (!isLayer(idx)) {
        i += 1;
        continue;
      }
      const run = [];
      run.push(samples[(idx - 1 + n) % n]);
      let j = i;
      while (j < n && isLayer((origin + j) % n)) {
        run.push(samples[(origin + j) % n]);
        j += 1;
      }
      run.push(samples[(origin + j) % n]);
      if (run.length >= 2) runs.push(run);
      i = j;
    }
    return runs;
  }

  function lerpAngle(a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function createLoopTrack(w, h) {
    const built = buildLoopPolyline(w, h);
    const sampled = resampleClosed(built.points, SAMPLE_SPACING);
    classifySamples(sampled.samples, built.layout);
    const track = {
      length: sampled.length,
      spacing: sampled.spacing,
      samples: sampled.samples,
      layout: built.layout,
      runs: {
        front: layerRuns(sampled.samples, 'front'),
        back: layerRuns(sampled.samples, 'back'),
      },
      paths: null,
    };

    track.pointAt = function pointAt(distance) {
      const n = track.samples.length;
      const length = track.length;
      let s = distance % length;
      if (s < 0) s += length;
      const f = s / track.spacing;
      const i = Math.floor(f) % n;
      const t = f - Math.floor(f);
      const a = track.samples[i];
      const b = track.samples[(i + 1) % n];
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        angle: lerpAngle(a.angle, b.angle, t),
        depth: (a.depth == null ? 1 : a.depth) + ((b.depth == null ? 1 : b.depth) - (a.depth == null ? 1 : a.depth)) * t,
        curve: (a.curve || 0) + ((b.curve || 0) - (a.curve || 0)) * t,
        s,
        layer: t < 0.5 ? a.layer : b.layer,
      };
    };

    track.nearest = function nearest(x, y) {
      const samples = track.samples;
      const n = samples.length;
      let best = Infinity;
      let bestS = 0;
      let bestX = 0;
      let bestY = 0;
      let bestAngle = 0;
      for (let i = 0; i < n; i++) {
        const a = samples[i];
        const b = samples[(i + 1) % n];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((x - a.x) * dx + (y - a.y) * dy) / len2;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        const px = a.x + dx * t;
        const py = a.y + dy * t;
        const d2 = (px - x) * (px - x) + (py - y) * (py - y);
        if (d2 < best) {
          best = d2;
          const segLen = Math.sqrt(len2);
          bestS = (a.s + segLen * t) % track.length;
          bestX = px;
          bestY = py;
          bestAngle = Math.atan2(dy, dx);
        }
      }
      return { dist: Math.sqrt(best), s: bestS, x: bestX, y: bestY, angle: bestAngle };
    };

    return track;
  }

  function maxCornerDegrees(track) {
    const samples = track.samples;
    const n = samples.length;
    let max = 0;
    for (let i = 0; i < n; i++) {
      const a = samples[i];
      const b = samples[(i + 1) % n];
      const c = samples[(i + 2) % n];
      const a1 = Math.atan2(b.y - a.y, b.x - a.x);
      const a2 = Math.atan2(c.y - b.y, c.x - b.x);
      let d = Math.abs(a2 - a1);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d > max) max = d;
    }
    return (max * 180) / Math.PI;
  }

  function runsToPath(runs) {
    const path = new Path2D();
    for (let r = 0; r < runs.length; r++) {
      const run = runs[r];
      if (run.length < 2) continue;
      path.moveTo(run[0].x, run[0].y);
      for (let i = 1; i < run.length; i++) path.lineTo(run[i].x, run[i].y);
    }
    return path;
  }

  function ensurePaths(track) {
    if (track.paths || typeof Path2D === 'undefined') return track.paths;
    const allRun = track.samples.concat([track.samples[0]]);
    track.paths = {
      all: runsToPath([allRun]),
      front: runsToPath(track.runs.front),
      back: runsToPath(track.runs.back),
    };
    return track.paths;
  }

  function strokePath(ctx, path, width, color, offsetX, offsetY) {
    if (!path) return;
    ctx.save();
    if (offsetX || offsetY) ctx.translate(offsetX || 0, offsetY || 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.setLineDash([]);
    ctx.stroke(path);
    ctx.restore();
  }

  const TOY_BLUE = '#2F7BD6';
  const TOY_BLUE_DARK = '#1F57A0';
  const CREAM = '#F6EEDC';
  const NAVY = '#1B2A4A';

  /**
   * 2D stand-in for the 25° rail section:
   * shadow 2px down-right at 18% navy, side wall shifted down,
   * blue top, cream lips on both edges, 1px navy outline.
   * The blue surface is ROAD_WIDTH (24px) and stays on the centerline.
   */
  function paintRoad(ctx, path, recessed) {
    const top = ROAD_WIDTH;
    const full = top + LIP_PX * 2;
    ctx.save();
    ctx.globalAlpha = recessed ? 0.9 : 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    strokePath(ctx, path, full + 2, 'rgba(27,42,74,0.18)', 2, 2);
    strokePath(ctx, path, full + 2, NAVY, 0, WALL_DROP);
    strokePath(ctx, path, full, TOY_BLUE_DARK, 0, WALL_DROP);
    strokePath(ctx, path, full + 2, NAVY, 0, 0);
    strokePath(ctx, path, full, CREAM, 0, 0);
    strokePath(ctx, path, top, TOY_BLUE, 0, 0);
    ctx.restore();
  }

  const buildingImages = { roof: null, floor: null, base: null };
  let buildingExpected = 0;
  let buildingFinished = 0;

  function loadBuilding() {
    if (typeof Image === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.has('nobuilding')) return;
    const files = {
      roof: 'building_roof.png',
      floor: 'building_floor_tile.png',
      base: 'building_base.png',
    };
    buildingExpected = 3;
    Object.keys(files).forEach((key) => {
      const img = new Image();
      img.onload = () => {
        buildingImages[key] = img;
        buildingFinished += 1;
      };
      img.onerror = () => {
        buildingFinished += 1;
      };
      img.src = '../../assets/building/' + files[key];
    });
  }

  function buildingReady() {
    return Boolean(buildingImages.roof && buildingImages.floor && buildingImages.base);
  }

  function buildingSettled() {
    return buildingExpected === 0 || buildingFinished >= buildingExpected;
  }

  function drawBuilding(ctx, track) {
    const layout = track.layout;
    const scale = DISPLAY_PER_FILE;
    const left = layout.pillarX - BASE_ORIGIN_FILE_X * scale;
    const groundY = layout.height;
    const baseTop = groundY - BASE_ORIGIN_FILE_Y * scale;
    if (!buildingReady()) {
      const w = layout.buildingWidth;
      ctx.fillStyle = '#F6EEDC';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 2;
      ctx.fillRect(layout.pillarX - w / 2, layout.top, w, Math.max(8, groundY - layout.top));
      ctx.strokeRect(layout.pillarX - w / 2, layout.top, w, Math.max(8, groundY - layout.top));
      return;
    }
    const roof = buildingImages.roof;
    const tile = buildingImages.floor;
    const base = buildingImages.base;
    const n = layout.floors;
    const tileH = FLOOR_PERIOD_FILE * scale;
    const roofH = roof.height * scale;
    const roofTop = baseTop - n * tileH - roofH;
    ctx.drawImage(roof, left, roofTop, roof.width * scale, roofH);
    for (let i = 0; i < n; i++) {
      ctx.drawImage(tile, left, baseTop - (i + 1) * tileH, tile.width * scale, tileH);
    }
    ctx.drawImage(base, left, baseTop, base.width * scale, base.height * scale);
  }

  function drawTrack(ctx, track, phase) {
    const paths = ensurePaths(track);
    if (!paths) return;
    const drawBack = !phase || phase === 'back';
    const drawPost = !phase || phase === 'pillar';
    const drawFront = !phase || phase === 'front';
    if (drawBack) paintRoad(ctx, paths.back, true);
    if (drawPost) drawBuilding(ctx, track);
    if (drawFront) paintRoad(ctx, paths.front, false);
  }

  function toSVG(track) {
    const layout = track.layout;
    const cmds = track.samples.map((p, i) => {
      return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1);
    }).join(' ');
    const back = track.samples.filter((p) => p.layer === 'back').map((p) => {
      return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="1.4" fill="#0a326e"/>';
    }).join('');
    const pillar = layout.pillarWidth;
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + layout.width + '" height="' + layout.height + '" viewBox="0 0 ' + layout.width + ' ' + layout.height + '">',
      '<rect width="100%" height="100%" fill="#d5e4ef"/>',
      '<path d="' + cmds + ' Z" fill="none" stroke="#1e88e5" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"/>',
      '<path d="' + cmds + ' Z" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="12 16"/>',
      back,
      '<rect x="' + (layout.pillarX - pillar / 2) + '" y="' + (layout.top - 4) + '" width="' + pillar + '" height="' + (layout.height - layout.top) + '" fill="none" stroke="#8a7b6b" stroke-width="2"/>',
      '</svg>',
    ].join('');
  }

  if (typeof window !== 'undefined' && window.document) loadBuilding();

  return {
    RAIL_WIDTH,
    ROAD_WIDTH,
    BUILDING_WIDTH,
    SAMPLE_SPACING,
    createLoopTrack,
    drawTrack,
    toSVG,
    maxCornerDegrees,
    layerRuns,
    buildingReady,
    buildingSettled,
  };
});
