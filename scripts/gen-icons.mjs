// 生成托盘图标（自绘占位团子），产物 assets/icons/tray.png（32×32 RGBA）。
// 用法：node scripts/gen-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'assets', 'icons');
mkdirSync(outDir, { recursive: true });

const SIZE = 32;
const SS = 4; // 4x4 超采样抗锯齿

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function inCircle(x, y, cx, cy, r) {
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

function inEllipse(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

// 返回 [r,g,b,a]，a 为 0 或 1
function shade(x, y) {
  // 眼睛（最上层）
  if (inEllipse(x, y, 12.2, 17.2, 1.7, 2.4) || inEllipse(x, y, 19.8, 17.2, 1.7, 2.4)) {
    return [43, 33, 80, 1];
  }
  const body = inCircle(x, y, 16, 18.2, 10.4);
  const bunL = inCircle(x, y, 7.2, 8.2, 4.6);
  const bunR = inCircle(x, y, 24.8, 8.2, 4.6);
  if (body) {
    const t = (y - 8) / 21;
    const r = Math.round(lerp(0xc3, 0x87, Math.min(1, Math.max(0, t))));
    const g = Math.round(lerp(0xad, 0x65, Math.min(1, Math.max(0, t))));
    const b = Math.round(lerp(0xff, 0xe2, Math.min(1, Math.max(0, t))));
    return [r, g, b, 1];
  }
  if (bunL || bunR) return [169, 139, 245, 1];
  return [0, 0, 0, 0];
}

function renderRgba() {
  const buf = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS;
          const py = y + (sy + 0.5) / SS;
          const [cr, cg, cb, ca] = shade(px, py);
          r += cr * ca;
          g += cg * ca;
          b += cb * ca;
          a += ca;
        }
      }
      const n = SS * SS;
      const alpha = a / n;
      const i = (y * SIZE + x) * 4;
      if (alpha > 0) {
        buf[i] = Math.round(r / a);
        buf[i + 1] = Math.round(g / a);
        buf[i + 2] = Math.round(b / a);
        buf[i + 3] = Math.round(alpha * 255);
      }
    }
  }
  return buf;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const png = encodePng(SIZE, SIZE, renderRgba());
writeFileSync(path.join(outDir, 'tray.png'), png);
console.log('[icons] 已生成 assets/icons/tray.png', png.length, 'bytes');
