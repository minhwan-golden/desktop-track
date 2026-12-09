'use strict';

/**
 * Five toy cars, drawn facing +x with the roof toward -y (screen up before
 * the world rotation is applied). No images are fetched at runtime.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeskCars = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawWheel(ctx, x, y, r, spin, hub) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1c1c1c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = hub || '#eceff1';
    ctx.fill();
    ctx.strokeStyle = '#78909c';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, 0);
    ctx.lineTo(r * 0.42, 0);
    ctx.moveTo(0, -r * 0.42);
    ctx.lineTo(0, r * 0.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#455a64';
    ctx.fill();
    ctx.restore();
  }

  function glass(ctx, x, y, w, h, r) {
    roundRect(ctx, x, y, w, h, r);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#f7fdff');
    g.addColorStop(0.45, '#90a4ae');
    g.addColorStop(1, '#37474f');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    roundRect(ctx, x + w * 0.12, y + h * 0.15, w * 0.38, h * 0.28, 1);
    ctx.fill();
  }

  function headlight(ctx, x, y, w, h) {
    roundRect(ctx, x, y, w, h, 1.5);
    ctx.fillStyle = '#fff8e1';
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 140, 0.9)';
    ctx.fillRect(x, y, w * 0.4, h);
  }

  function drawRace(ctx, spin) {
    drawWheel(ctx, -30, 10, 9, spin, '#ffcdd2');
    drawWheel(ctx, 28, 10, 9, spin, '#ffcdd2');

    ctx.beginPath();
    ctx.moveTo(-40, 11);
    ctx.lineTo(-38, -4);
    ctx.quadraticCurveTo(-20, -12, 6, -11);
    ctx.quadraticCurveTo(28, -10, 48, -1);
    ctx.lineTo(50, 8);
    ctx.quadraticCurveTo(20, 14, -20, 13);
    ctx.closePath();
    const body = ctx.createLinearGradient(0, -12, 0, 14);
    body.addColorStop(0, '#ff6e6e');
    body.addColorStop(0.45, '#e53935');
    body.addColorStop(1, '#b71c1c');
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = '#8e1515';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#fff59d';
    ctx.beginPath();
    ctx.moveTo(-32, 1);
    ctx.lineTo(44, -1);
    ctx.lineTo(44, 3);
    ctx.lineTo(-32, 5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(2, -7, 14, 7, -0.1, Math.PI, 0, true);
    ctx.fillStyle = '#263238';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(4, -8, 6, 2.2, -0.2, 0, Math.PI);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-14, 1, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.fillStyle = '#c62828';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', -14, 1.5);

    headlight(ctx, 44, 1, 7, 5);

    ctx.fillStyle = '#c62828';
    ctx.beginPath();
    ctx.moveTo(-40, -2);
    ctx.lineTo(-38, -15);
    ctx.lineTo(-33, -15);
    ctx.lineTo(-31, -2);
    ctx.closePath();
    ctx.fill();
    roundRect(ctx, -50, -20, 26, 6, 2);
    ctx.fillStyle = '#b71c1c';
    ctx.fill();
    ctx.fillRect(-50, -20, 3, 10);
    ctx.fillRect(-27, -20, 3, 10);
  }

  function drawTaxi(ctx, spin) {
    drawWheel(ctx, -28, 12, 8.5, spin);
    drawWheel(ctx, 26, 12, 8.5, spin);

    roundRect(ctx, -10, -30, 26, 11, 2);
    ctx.fillStyle = '#212121';
    ctx.fill();
    ctx.fillStyle = '#ffeb3b';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAXI', 3, -24.5);

    roundRect(ctx, -42, -16, 84, 28, 6);
    const body = ctx.createLinearGradient(0, -16, 0, 12);
    body.addColorStop(0, '#fff176');
    body.addColorStop(0.55, '#fdd835');
    body.addColorStop(1, '#f9a825');
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = '#f57f17';
    ctx.lineWidth = 1;
    ctx.stroke();

    glass(ctx, -16, -13, 22, 12, 3);
    glass(ctx, 10, -13, 18, 12, 3);

    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#212121' : '#fafafa';
      ctx.fillRect(-40 + i * 8, 6, 8, 5);
    }
    headlight(ctx, 38, -2, 6, 5);
  }

  function drawPickup(ctx, spin) {
    drawWheel(ctx, -30, 12, 9.5, spin, '#bbdefb');
    drawWheel(ctx, 28, 12, 9.5, spin, '#bbdefb');

    roundRect(ctx, -50, -6, 46, 18, 3);
    ctx.fillStyle = '#0d47a1';
    ctx.fill();
    roundRect(ctx, -46, -4, 38, 8, 2);
    ctx.fillStyle = '#0a2f66';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.lineTo(-6, -8);
    ctx.lineTo(8, -20);
    ctx.lineTo(36, -18);
    ctx.lineTo(46, -6);
    ctx.lineTo(46, 12);
    ctx.closePath();
    const cab = ctx.createLinearGradient(0, -20, 0, 12);
    cab.addColorStop(0, '#64b5f6');
    cab.addColorStop(0.5, '#1e88e5');
    cab.addColorStop(1, '#1565c0');
    ctx.fillStyle = cab;
    ctx.fill();
    ctx.strokeStyle = '#0d47a1';
    ctx.lineWidth = 1;
    ctx.stroke();

    glass(ctx, 8, -16, 22, 12, 3);
    headlight(ctx, 40, -2, 7, 5);

    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-48, -6, 10, 2);
  }

  function drawPolice(ctx, spin) {
    drawWheel(ctx, -28, 12, 8.5, spin);
    drawWheel(ctx, 28, 12, 8.5, spin);

    const phase = Math.sin(spin * 3);
    roundRect(ctx, -14, -26, 30, 8, 2);
    ctx.fillStyle = '#212121';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-6, -22, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = phase > 0 ? '#ff1744' : '#b71c1c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(8, -22, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = phase > 0 ? '#0d47a1' : '#40c4ff';
    ctx.fill();

    roundRect(ctx, -44, -14, 90, 26, 6);
    const body = ctx.createLinearGradient(0, -14, 0, 12);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.55, '#f5f5f5');
    body.addColorStop(1, '#cfd8dc');
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = '#546e7a';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#1565c0';
    ctx.fillRect(-44, 0, 90, 6);
    ctx.fillStyle = '#eceff1';
    ctx.font = 'bold 6px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLICE', -8, 3);

    glass(ctx, -18, -11, 20, 10, 2);
    glass(ctx, 8, -11, 20, 10, 2);

    ctx.beginPath();
    ctx.moveTo(24, -6);
    ctx.lineTo(28, -1);
    ctx.lineTo(24, 4);
    ctx.lineTo(22, 4);
    ctx.lineTo(26, -1);
    ctx.lineTo(22, -6);
    ctx.closePath();
    ctx.fillStyle = '#fbc02d';
    ctx.fill();

    headlight(ctx, 40, -4, 6, 5);
    ctx.fillStyle = '#263238';
    ctx.fillRect(-46, 6, 5, 4);
  }

  function drawBeetle(ctx, spin) {
    drawWheel(ctx, -26, 11, 9, spin, '#f8bbd0');
    drawWheel(ctx, 26, 11, 9, spin, '#f8bbd0');

    ctx.beginPath();
    ctx.ellipse(-26, 8, 16, 9, 0, Math.PI, 0);
    ctx.ellipse(24, 8, 15, 9, 0, Math.PI, 0);
    ctx.fillStyle = '#e91e63';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-46, 8);
    ctx.bezierCurveTo(-48, 8, -46, -6, -28, -12);
    ctx.bezierCurveTo(-14, -24, 12, -24, 26, -12);
    ctx.bezierCurveTo(40, -4, 48, 2, 46, 10);
    ctx.lineTo(-46, 10);
    ctx.closePath();
    const body = ctx.createLinearGradient(0, -24, 0, 12);
    body.addColorStop(0, '#ff8ab8');
    body.addColorStop(0.5, '#f06292');
    body.addColorStop(1, '#ec407a');
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = '#ad1457';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-2, -10, 14, 9, 0, Math.PI * 1.05, Math.PI * 1.95, true);
    ctx.fill();
    glass(ctx, -14, -16, 26, 12, 8);

    ctx.beginPath();
    ctx.ellipse(40, -1, 4, 3, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8e1';
    ctx.fill();
    ctx.strokeStyle = '#f48fb1';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-18, -1, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#fce4ec';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-18, -2.2, 1.6, 0, Math.PI * 2);
    ctx.fillStyle = '#f48fb1';
    ctx.fill();

    ctx.fillStyle = '#ad1457';
    ctx.fillRect(-48, 6, 8, 3);
    ctx.fillRect(42, 6, 6, 3);
  }

  // Original toy shapes. Beetle is gone. Final art replaces the PNGs in place.
  const CAR_MODELS = [
    { id: 'delivery', name: 'Delivery van', color: '#2F7BD6' },
    { id: 'pickup', name: 'Pickup', color: '#E8453C' },
    { id: 'formula', name: 'Formula', color: '#E8453C' },
    { id: 'icecream', name: 'Ice cream truck', color: '#F6EEDC' },
    { id: 'city', name: 'City car', color: '#F5B82E' },
  ];

  // Must match tools/render/config.json. d00 faces screen +x; index increases
  // clockwise, the same direction as canvas atan2 (y down).
  const DIRECTION_COUNT = 32;
  const DIRECTION_STEP = Math.PI * 2 / DIRECTION_COUNT;

  /**
   * 256×256 file, shown at 128×128. Pivot (128,128) is the wheel contact,
   * which is the center of both the file and the on-screen square.
   * The car graphic itself is about 64px long on screen.
   */
  const SPRITE_SPEC = {
    fileWidth: 256,
    fileHeight: 256,
    displayWidth: 128,
    displayHeight: 128,
    anchorX: 128,
    anchorY: 128,
    directions: DIRECTION_COUNT,
    directory: 'assets/cars',
  };

  const frames = CAR_MODELS.map(() => new Array(DIRECTION_COUNT).fill(null));
  let spriteExpected = 0;
  let spriteFinished = 0;

  function directionFileName(id, index) {
    const n = String(index).padStart(2, '0');
    return id + '/' + id + '_d' + n + '.png';
  }

  function rawDirection(angle) {
    const i = Math.round(angle / DIRECTION_STEP);
    return ((i % DIRECTION_COUNT) + DIRECTION_COUNT) % DIRECTION_COUNT;
  }

  /**
   * Nearest of the 32 baked headings, with a little hysteresis so the frame
   * does not flicker when the smoothed angle sits on a boundary.
   */
  function selectDirection(angle, hold) {
    const next = rawDirection(angle);
    if (hold == null || hold === next) return next;
    const center = hold * DIRECTION_STEP;
    let a = angle;
    while (a - center > Math.PI) a -= Math.PI * 2;
    while (center - a > Math.PI) a += Math.PI * 2;
    if (Math.abs(a - center) < DIRECTION_STEP * 0.62) return hold;
    return next;
  }

  function hasSprite(model) {
    const row = frames[model % CAR_MODELS.length];
    return Boolean(row && row[0]);
  }

  function loadedCounts() {
    return frames.map((row) => row.filter(Boolean).length);
  }

  function spritesSettled() {
    return spriteFinished >= spriteExpected;
  }

  function loadDirectionSprites() {
    if (typeof Image === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.has('nosprites')) return;
    CAR_MODELS.forEach((car, model) => {
      for (let dir = 0; dir < DIRECTION_COUNT; dir++) {
        spriteExpected += 1;
        const img = new Image();
        const finish = () => {
          spriteFinished += 1;
        };
        img.onload = () => {
          if (img.naturalWidth > 0) frames[model][dir] = img;
          finish();
        };
        img.onerror = () => finish();
        img.src = '../../assets/cars/' + directionFileName(car.id, dir);
      }
    });
  }

  function drawDirectionSprite(ctx, model, direction) {
    const index = model % CAR_MODELS.length;
    const img = frames[index][direction % DIRECTION_COUNT];
    const dw = SPRITE_SPEC.displayWidth;
    const dh = SPRITE_SPEC.displayHeight;
    const ax = dw / 2;
    const ay = dh / 2;
    if (!img) {
      ctx.fillStyle = CAR_MODELS[index].color;
      ctx.fillRect(-32, -18, 64, 22);
      return false;
    }
    ctx.drawImage(img, -ax, -ay, dw, dh);
    return true;
  }

  function modelCount() {
    return CAR_MODELS.length;
  }

  if (typeof window !== 'undefined' && window.document) loadDirectionSprites();

  return {
    CAR_MODELS,
    DIRECTION_COUNT,
    SPRITE_SPEC,
    modelCount,
    selectDirection,
    rawDirection,
    directionFileName,
    hasSprite,
    loadedCounts,
    spritesSettled,
    drawDirectionSprite,
  };
});
