'use strict';

const zlib = require('zlib');

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const name = Buffer.from(type);
  const body = Buffer.concat([name, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePNG(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeICO(images) {
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  let offset = 6 + 16 * count;
  const dirs = [];
  for (const image of images) {
    const dir = Buffer.alloc(16);
    dir[0] = image.width >= 256 ? 0 : image.width;
    dir[1] = image.height >= 256 ? 0 : image.height;
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(image.png.length, 8);
    dir.writeUInt32LE(offset, 12);
    offset += image.png.length;
    dirs.push(dir);
  }
  return Buffer.concat([header, ...dirs, ...images.map((image) => image.png)]);
}

function createSurface(width, height) {
  const data = Buffer.alloc(width * height * 4);
  function blend(x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= width || y >= height || a <= 0) return;
    const i = (y * width + x) * 4;
    const ai = a / 255;
    const inv = 1 - ai;
    data[i] = Math.round(r * ai + data[i] * inv);
    data[i + 1] = Math.round(g * ai + data[i + 1] * inv);
    data[i + 2] = Math.round(b * ai + data[i + 2] * inv);
    data[i + 3] = Math.round(a + data[i + 3] * inv);
  }
  return {
    width,
    height,
    data,
    fillCircle(cx, cy, rad, color) {
      const [r, g, b, a] = color;
      const r2 = rad * rad;
      const minX = Math.max(0, Math.floor(cx - rad - 1));
      const maxX = Math.min(width - 1, Math.ceil(cx + rad + 1));
      const minY = Math.max(0, Math.floor(cy - rad - 1));
      const maxY = Math.min(height - 1, Math.ceil(cy + rad + 1));
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const d = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2;
          if (d <= r2) blend(x, y, r, g, b, a);
        }
      }
    },
    fillRoundRect(x, y, w, h, radius, color) {
      const [r, g, b, a] = color;
      const rad = Math.min(radius, w / 2, h / 2);
      for (let yy = Math.floor(y); yy < y + h; yy++) {
        for (let xx = Math.floor(x); xx < x + w; xx++) {
          let inside = true;
          const dx = xx + 0.5;
          const dy = yy + 0.5;
          if (dx < x + rad && dy < y + rad) inside = (dx - (x + rad)) ** 2 + (dy - (y + rad)) ** 2 <= rad * rad;
          else if (dx > x + w - rad && dy < y + rad) inside = (dx - (x + w - rad)) ** 2 + (dy - (y + rad)) ** 2 <= rad * rad;
          else if (dx < x + rad && dy > y + h - rad) inside = (dx - (x + rad)) ** 2 + (dy - (y + h - rad)) ** 2 <= rad * rad;
          else if (dx > x + w - rad && dy > y + h - rad) inside = (dx - (x + w - rad)) ** 2 + (dy - (y + h - rad)) ** 2 <= rad * rad;
          if (inside) blend(xx, yy, r, g, b, a);
        }
      }
    },
  };
}

function downscale(surface, width, height) {
  const out = createSurface(width, height);
  const sx = surface.width / width;
  const sy = surface.height / height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      const x0 = Math.floor(x * sx);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      const y0 = Math.floor(y * sy);
      const y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * surface.width + xx) * 4;
          r += surface.data[i];
          g += surface.data[i + 1];
          b += surface.data[i + 2];
          a += surface.data[i + 3];
          n += 1;
        }
      }
      const i = (y * width + x) * 4;
      out.data[i] = Math.round(r / n);
      out.data[i + 1] = Math.round(g / n);
      out.data[i + 2] = Math.round(b / n);
      out.data[i + 3] = Math.round(a / n);
    }
  }
  return out;
}

module.exports = { encodePNG, encodeICO, createSurface, downscale };
