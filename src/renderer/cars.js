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

  const CAR_MODELS = [
    { id: 'race', name: 'Race car', draw: drawRace },
    { id: 'taxi', name: 'Taxi', draw: drawTaxi },
    { id: 'pickup', name: 'Pickup', draw: drawPickup },
    { id: 'police', name: 'Police car', draw: drawPolice },
    { id: 'beetle', name: 'Beetle', draw: drawBeetle },
  ];

  // Canvas drawings keep their wheels around local y = 20. Drawing shifts
  // by this amount so the contact point is the origin, matching sprite y=58.
  const CANVAS_WHEEL_Y = 20;

  /**
   * PNG sprites, optional. See README.
   * 128×64 file, drawn at 64×32. Anchor is the horizontal center and the
   * wheel bottoms (y = 58), and that point sits on the track centerline.
   */
  const SPRITE_SPEC = {
    fileWidth: 128,
    fileHeight: 64,
    displayWidth: 64,
    displayHeight: 32,
    anchorX: 64,
    anchorY: 58,
    directory: 'assets/cars',
  };

  // Hit boxes in anchor space: origin on the wheel contact, roof toward -y.
  const CANVAS_BOUNDS = [
    { minX: -52, maxX: 52, minY: -40, maxY: 2 },
    { minX: -46, maxX: 46, minY: -52, maxY: 2 },
    { minX: -54, maxX: 50, minY: -42, maxY: 3 },
    { minX: -48, maxX: 48, minY: -48, maxY: 2 },
    { minX: -50, maxX: 50, minY: -46, maxY: 2 },
  ];

  const loaded = [null, null, null, null, null];
  let spriteExpected = 0;
  let spriteFinished = 0;

  function spriteFileName(index) {
    return 'car-' + (index + 1) + '.png';
  }

  function spriteBounds() {
    const sx = SPRITE_SPEC.displayWidth / SPRITE_SPEC.fileWidth;
    const sy = SPRITE_SPEC.displayHeight / SPRITE_SPEC.fileHeight;
    return {
      minX: -SPRITE_SPEC.anchorX * sx,
      maxX: (SPRITE_SPEC.fileWidth - SPRITE_SPEC.anchorX) * sx,
      minY: -SPRITE_SPEC.anchorY * sy,
      maxY: (SPRITE_SPEC.fileHeight - SPRITE_SPEC.anchorY) * sy,
    };
  }

  function hasSprite(model) {
    return Boolean(loaded[model % CAR_MODELS.length]);
  }

  function boundsFor(model) {
    const index = model % CAR_MODELS.length;
    return loaded[index] ? spriteBounds() : CANVAS_BOUNDS[index];
  }

  function spritesSettled() {
    return spriteFinished >= spriteExpected;
  }

  function useSprites(urls) {
    if (typeof Image === 'undefined' || !urls) return;
    urls.forEach((url, index) => {
      if (!url || index >= CAR_MODELS.length) return;
      spriteExpected += 1;
      const img = new Image();
      const finish = () => {
        spriteFinished += 1;
      };
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) loaded[index] = img;
        finish();
      };
      img.onerror = () => {
        loaded[index] = null;
        finish();
      };
      img.src = url;
    });
  }

  function drawCar(ctx, model, spin) {
    const index = model % CAR_MODELS.length;
    const img = loaded[index];
    if (img) {
      const dw = SPRITE_SPEC.displayWidth;
      const dh = SPRITE_SPEC.displayHeight;
      const ax = SPRITE_SPEC.anchorX * (img.naturalWidth / SPRITE_SPEC.fileWidth);
      const ay = SPRITE_SPEC.anchorY * (img.naturalHeight / SPRITE_SPEC.fileHeight);
      ctx.drawImage(img, -ax * (dw / img.naturalWidth), -ay * (dh / img.naturalHeight), dw, dh);
      return;
    }
    ctx.save();
    ctx.translate(0, -CANVAS_WHEEL_Y);
    CAR_MODELS[index].draw(ctx, spin || 0);
    ctx.restore();
  }

  function modelCount() {
    return CAR_MODELS.length;
  }

  return {
    CAR_MODELS,
    CANVAS_WHEEL_Y,
    SPRITE_SPEC,
    drawCar,
    modelCount,
    spriteFileName,
    spriteBounds,
    hasSprite,
    boundsFor,
    useSprites,
    spritesSettled,
  };
});
