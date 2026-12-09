'use strict';

const fs = require('fs');
const path = require('path');
const { encodePNG, encodeICO, createSurface, downscale } = require('./png');

function drawCarBadge(size) {
  const s = createSurface(size, size);
  const blue = [21, 101, 192, 255];
  const red = [229, 57, 53, 255];
  const redDark = [183, 28, 28, 255];
  const white = [255, 248, 225, 255];
  const black = [28, 28, 28, 255];
  s.fillCircle(size / 2, size / 2, size * 0.46, blue);
  const bodyW = size * 0.62;
  const bodyH = size * 0.28;
  const x = (size - bodyW) / 2;
  const y = size * 0.4;
  s.fillRoundRect(x, y, bodyW, bodyH, size * 0.08, red);
  s.fillRoundRect(x + bodyW * 0.22, y - bodyH * 0.55, bodyW * 0.42, bodyH * 0.62, size * 0.06, redDark);
  s.fillCircle(x + bodyW * 0.22, y + bodyH * 0.85, size * 0.075, black);
  s.fillCircle(x + bodyW * 0.75, y + bodyH * 0.85, size * 0.075, black);
  s.fillCircle(x + bodyW * 0.22, y + bodyH * 0.85, size * 0.032, white);
  s.fillCircle(x + bodyW * 0.75, y + bodyH * 0.85, size * 0.032, white);
  return s;
}

function main() {
  const root = path.join(__dirname, '..', 'assets');
  fs.mkdirSync(root, { recursive: true });
  const large = drawCarBadge(256);
  fs.writeFileSync(path.join(root, 'icon.png'), encodePNG(256, 256, large.data));
  const tray = downscale(large, 32, 32);
  fs.writeFileSync(path.join(root, 'tray.png'), encodePNG(32, 32, tray.data));
  const sizes = [16, 32, 48, 64, 128, 256];
  const images = sizes.map((size) => {
    const surface = size === 256 ? large : downscale(large, size, size);
    return { width: size, height: size, png: encodePNG(size, size, surface.data) };
  });
  fs.writeFileSync(path.join(root, 'icon.ico'), encodeICO(images));
  console.log('Wrote assets/icon.png, assets/tray.png, assets/icon.ico');
}

main();
