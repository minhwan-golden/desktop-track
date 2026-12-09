'use strict';

(function () {
  const trackApi = window.DeskTrack;
  const carApi = window.DeskCars;
  const sim = window.DeskSim;
  const pet = window.pet || {
    setInteractive() {},
    onCursor() {},
    onReset() {},
    onNextCar() {},
    onSprites() {},
  };

  const params = new URLSearchParams(location.search);
  const preview = params.has('preview');
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');

  if (preview) document.body.classList.add('preview');

  let track = null;
  let state = sim.createState();
  let frozen = params.has('still');
  let gesture = null;
  let interactive = false;
  let cursor = { x: -10000, y: -10000, valid: false };
  let lastFrame = 0;
  const modelParam = params.get('model');
  if (modelParam !== null && modelParam !== '') {
    state.model = Math.abs(parseInt(modelParam, 10) || 0) % carApi.modelCount();
  }

  function cssSize() {
    return { w: window.innerWidth, h: window.innerHeight };
  }

  function resizeCanvas() {
    const { w, h } = cssSize();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function buildTrack(w, h) {
    // Only source today. Swap this for a window-edge track later;
    // step/draw/drag already talk to the generic track interface.
    return trackApi.createLoopTrack(w, h);
  }

  function relayout() {
    const { w, h } = cssSize();
    if (w < 2 || h < 2) return;
    const hadTrack = Boolean(track);
    const driving = state.driving;
    const frac = hadTrack ? state.s / track.length : 0;
    const parked = { x: state.x, y: state.y };
    resizeCanvas();
    track = buildTrack(w, h);
    if (hadTrack && !driving) {
      state.x = Math.min(w - 12, Math.max(12, parked.x));
      state.y = Math.min(h - 12, Math.max(12, parked.y));
    } else {
      state.s = frac * track.length;
      sim.sync(state, track);
    }
    const seek = params.get('t');
    if (!hadTrack && seek !== null && seek !== '') {
      sim.step(state, track, Math.max(0, parseFloat(seek) || 0));
    }
    document.documentElement.dataset.ready = '1';
  }

  function currentBounds() {
    return carApi.boundsFor(state.model);
  }

  function setInteractive(next) {
    if (next === interactive) return;
    interactive = next;
    pet.setInteractive(next);
    document.body.classList.toggle('over-car', next && !gesture);
    document.body.classList.toggle('grabbing', Boolean(gesture && gesture.dragging));
  }

  function updateHover() {
    if (!track) return;
    if (gesture && gesture.dragging) {
      setInteractive(true);
      document.body.classList.add('grabbing');
      document.body.classList.remove('over-car');
      return;
    }
    const over = cursor.valid && sim.hitTest(cursor.x, cursor.y, state, currentBounds());
    setInteractive(over);
  }

  function drawWallpaper(w, h) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#8ebad8');
    sky.addColorStop(0.55, '#d5e6c8');
    sky.addColorStop(1, '#cbb89a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    const sun = ctx.createRadialGradient(w * 0.78, h * 0.16, 10, w * 0.78, h * 0.16, w * 0.22);
    sun.addColorStop(0, 'rgba(255, 248, 220, 0.95)');
    sun.addColorStop(1, 'rgba(255, 248, 220, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.16, w * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  function paintCar() {
    sim.updateFacing(state);
    const depth = state.depth == null ? 1 : state.depth;
    const depthScale = 0.87 + 0.13 * depth;
    const squash = state.squash || 0;
    const bob = Math.sin((state.spin || 0) * 2) * 0.75;
    const hop = (state.bump || 0) + squash * 1.6;
    const flip = state.facing < 0;

    ctx.save();
    ctx.translate(state.x, state.y + 2);
    ctx.scale(depthScale, depthScale * 0.42);
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(30, 24, 18, ' + (0.1 + 0.08 * depth) + ')';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.8 + 0.2 * depth;
    ctx.translate(state.x, state.y);
    ctx.rotate(state.angle);
    if (flip) ctx.scale(1, -1);
    ctx.translate(0, -(bob + hop));
    ctx.scale(depthScale * (1 + squash * 0.12), depthScale * (1 - squash * 0.16));
    carApi.drawCar(ctx, state.model, flip ? -(state.spin || 0) : state.spin);
    ctx.restore();
  }

  function paint() {
    if (!track) return;
    const { w, h } = cssSize();
    ctx.clearRect(0, 0, w, h);
    if (preview) drawWallpaper(w, h);
    const behind = (state.depth == null ? 1 : state.depth) < 0.5;
    trackApi.drawTrack(ctx, track, 'back');
    if (behind) paintCar();
    trackApi.drawTrack(ctx, track, 'pillar');
    trackApi.drawTrack(ctx, track, 'front');
    if (!behind) paintCar();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!track) return;
    const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0;
    lastFrame = now;
    if (!frozen && !(gesture && gesture.dragging)) sim.step(state, track, dt);
    updateHover();
    paint();
  }

  function localPoint(event) {
    return { x: event.clientX, y: event.clientY };
  }

  window.addEventListener('pointerdown', (event) => {
    if (!track || event.button !== 0) return;
    const p = localPoint(event);
    cursor = { x: p.x, y: p.y, valid: true };
    if (!sim.hitTest(p.x, p.y, state, currentBounds())) return;
    gesture = {
      id: event.pointerId,
      x: p.x,
      y: p.y,
      t: performance.now(),
      moved: 0,
      dragging: false,
    };
    setInteractive(true);
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(event.pointerId); } catch (err) { /* already released */ }
    }
    event.preventDefault();
  });

  window.addEventListener('pointermove', (event) => {
    const p = localPoint(event);
    cursor = { x: p.x, y: p.y, valid: true };
    if (!gesture || event.pointerId !== gesture.id) return;
    const moved = Math.hypot(p.x - gesture.x, p.y - gesture.y);
    if (moved > gesture.moved) gesture.moved = moved;
    if (gesture.moved >= sim.CLICK_MAX_MOVE) {
      gesture.dragging = true;
      state.settling = null;
      state.driving = false;
      const dx = p.x - state.x;
      const dy = p.y - state.y;
      if (Math.hypot(dx, dy) > 0.4) {
        state.angle = sim.lerpAngle(state.angle || 0, Math.atan2(dy, dx), 0.45);
        sim.updateFacing(state);
      }
      state.spin = (state.spin || 0) + Math.hypot(dx, dy) / 9;
      state.x = p.x;
      state.y = p.y;
      state.depth = 1;
      document.body.classList.add('grabbing');
    }
  });

  function endGesture(event) {
    if (!gesture) return;
    if (event && event.pointerId !== undefined && event.pointerId !== gesture.id) return;
    const elapsed = performance.now() - gesture.t;
    const kind = sim.classifyRelease(gesture.moved, elapsed);
    const point = event && event.clientX !== undefined
      ? localPoint(event)
      : { x: state.x, y: state.y };
    if (kind === 'switch') sim.nextModel(state, carApi.modelCount());
    else if (kind === 'drop') sim.dropAt(state, track, point.x, point.y);
    gesture = null;
    document.body.classList.remove('grabbing');
    updateHover();
  }

  window.addEventListener('pointerup', endGesture);
  window.addEventListener('pointercancel', endGesture);
  window.addEventListener('blur', () => endGesture(null));

  window.addEventListener('resize', () => relayout());

  pet.onCursor((point) => {
    if (!point) return;
    cursor = { x: point.x, y: point.y, valid: true };
  });
  pet.onReset(() => {
    if (!track) return;
    gesture = null;
    sim.reset(state, track);
  });
  pet.onNextCar(() => {
    sim.nextModel(state, carApi.modelCount());
  });
  pet.onSprites((urls) => {
    carApi.useSprites(urls);
  });
  if (!window.pet) {
    const standalone = [];
    for (let i = 0; i < carApi.modelCount(); i++) {
      standalone.push('../../assets/cars/' + carApi.spriteFileName(i));
    }
    if (!params.has('nosprites')) carApi.useSprites(standalone);
  }

  function renderModelCard(model) {
    const spec = carApi.CAR_MODELS[model % carApi.modelCount()];
    const card = document.createElement('canvas');
    card.width = 440;
    card.height = 280;
    const g = card.getContext('2d');
    g.fillStyle = '#f4f0e6';
    g.fillRect(0, 0, card.width, card.height);
    g.fillStyle = '#263238';
    g.font = '600 28px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(spec.name, card.width / 2, 36);
    g.save();
    g.translate(card.width / 2, 210);
    g.scale(2.35, 2.35);
    carApi.drawCar(g, model, 0.7);
    g.restore();
    return card.toDataURL('image/png');
  }

  window.desktopTrack = {
    stats() {
      return {
        length: track ? track.length : 0,
        s: state.s,
        model: state.model,
        driving: state.driving,
        settling: Boolean(state.settling),
        x: state.x,
        y: state.y,
        angle: state.angle,
        depth: state.depth,
        speed: state.speed,
        width: cssSize().w,
        height: cssSize().h,
        models: carApi.CAR_MODELS.map((m) => m.name),
        sprites: carApi.CAR_MODELS.map((_car, index) => carApi.hasSprite(index)),
      };
    },
    spriteStatus() {
      return {
        settled: carApi.spritesSettled(),
        using: carApi.CAR_MODELS.map((_car, index) => carApi.hasSprite(index)),
      };
    },
    advance(dt) {
      if (!track) return 0;
      sim.step(state, track, dt);
      paint();
      return state.s;
    },
    seekFraction(fraction) {
      if (!track) return;
      state.driving = true;
      state.s = ((fraction % 1) + 1) % 1 * track.length;
      sim.sync(state, track);
      paint();
    },
    setModel(index) {
      state.model = Math.abs(index) % carApi.modelCount();
      paint();
      return carApi.CAR_MODELS[state.model].name;
    },
    parkAt(x, y) {
      const result = sim.dropAt(state, track, x, y);
      paint();
      return { result, driving: state.driving, settling: Boolean(state.settling), x: state.x, y: state.y };
    },
    poseForShot() {
      if (!track) return null;
      let best = track.samples[0];
      let score = Infinity;
      const wantX = track.layout.pillarX * 0.62;
      for (let i = 0; i < track.samples.length; i++) {
        const p = track.samples[i];
        if (Math.abs(p.y - track.layout.bottom) > 3) continue;
        const d = Math.abs(p.x - wantX);
        if (d < score) {
          score = d;
          best = p;
        }
      }
      state.s = best.s;
      sim.sync(state, track);
      paint();
      return { x: state.x, y: state.y, s: state.s };
    },
    weaveFraction() {
      if (!track) return 0.5;
      const samples = track.samples;
      for (let i = 16; i < samples.length; i++) {
        if (samples[i].depth < 0.28 && samples[i - 10].depth > 0.72) {
          return samples[Math.max(0, i - 18)].s / track.length;
        }
      }
      return 0.62;
    },
    modelCard(index) {
      return renderModelCard(index);
    },
    showCard(index) {
      const { w, h } = cssSize();
      const spec = carApi.CAR_MODELS[index % carApi.modelCount()];
      ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
      ctx.fillStyle = '#f4f0e6';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#263238';
      ctx.font = '600 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spec.name, w / 2, h / 2 - 120);
      ctx.save();
      ctx.translate(w / 2, h / 2 + 36);
      ctx.scale(3.1, 3.1);
      carApi.drawCar(ctx, index, 0.4);
      ctx.restore();
    },
    freeze(value) {
      frozen = Boolean(value);
    },
  };

  relayout();
  paint();
  requestAnimationFrame(frame);
})();
