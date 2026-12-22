// Генератор PNG-иконок Moodly без внешних зависимостей.
// Рисует каплю с волной (как в favicon.svg) с 3x сглаживанием и кодирует PNG вручную (zlib).
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'client', 'public', 'icons');

const CREAM = [247, 241, 232];
const LAVENDER = [142, 124, 195];

// ---------- PNG ----------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData), 0);
  return Buffer.concat([length, typeAndData, crc]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // фильтр None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- Геометрия в виртуальных единицах 64x64 ----------
const DROP = { cx: 32, centerY: 38, radius: 17, topY: 9, power: 0.85 };
const WAVE = { x0: 20.5, x1: 43.5, midY: 38.5, amp: 2.4, wavelength: 23, halfWidth: 1.85 };

function inDrop(x, y) {
  const r = DROP.radius;
  const insideCircle = (x - DROP.cx) ** 2 + (y - DROP.centerY) ** 2 <= r * r;
  if (insideCircle) return true;
  if (y < DROP.topY || y > DROP.centerY) return false;
  const t = (y - DROP.topY) / (DROP.centerY - DROP.topY);
  const halfWidth = r * Math.pow(t, DROP.power);
  return Math.abs(x - DROP.cx) <= halfWidth;
}

function waveY(x) {
  return WAVE.midY - WAVE.amp * Math.sin(((x - WAVE.x0) / WAVE.wavelength) * Math.PI * 2);
}

function inWave(x, y) {
  if (x < WAVE.x0 || x > WAVE.x1) return false;
  return Math.abs(y - waveY(x)) <= WAVE.halfWidth;
}

function roundedRectContains(nx, ny, radius) {
  // nx, ny в диапазоне [-1, 1]
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const inner = 1 - radius;
  if (ax <= inner || ay <= inner) return true;
  return (ax - inner) ** 2 + (ay - inner) ** 2 <= radius * radius;
}

/**
 * @param {number} size — сторона в пикселях
 * @param {{ rounded: boolean, scale: number }} options
 */
function renderIcon(size, { rounded, scale }) {
  const SS = 3;
  const rgba = Buffer.alloc(size * size * 4);
  const cornerRadius = 0.46; // доля от половины стороны (=> ~23% от стороны)

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const fx = (px + (sx + 0.5) / SS) / size; // 0..1
          const fy = (py + (sy + 0.5) / SS) / size;

          // Фон
          if (rounded && !roundedRectContains(fx * 2 - 1, fy * 2 - 1, cornerRadius)) continue;

          // Координаты внутри виртуального холста 64x64 с учётом масштаба содержимого
          const vx = 32 + (fx - 0.5) * 64 / scale;
          const vy = 32 + (fy - 0.5) * 64 / scale;

          let color = CREAM;
          if (inDrop(vx, vy)) color = inWave(vx, vy) ? CREAM : LAVENDER;

          r += color[0];
          g += color[1];
          b += color[2];
          a += 255;
        }
      }
      const samples = SS * SS;
      const offset = (py * size + px) * 4;
      rgba[offset] = Math.round(r / samples);
      rgba[offset + 1] = Math.round(g / samples);
      rgba[offset + 2] = Math.round(b / samples);
      rgba[offset + 3] = Math.round(a / samples);
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync(OUT_DIR, { recursive: true });

const jobs = [
  // purpose: any — скруглённый квадрат, логотип почти на всю площадь
  { file: 'icon-192.png', size: 192, options: { rounded: true, scale: 0.92 } },
  { file: 'icon-512.png', size: 512, options: { rounded: true, scale: 0.92 } },
  // purpose: maskable — фон на весь квадрат, логотип в безопасной зоне
  { file: 'icon-maskable-192.png', size: 192, options: { rounded: false, scale: 0.74 } },
  { file: 'icon-maskable-512.png', size: 512, options: { rounded: false, scale: 0.74 } },
  // iOS сам скругляет углы; фон на весь квадрат, логотип чуть крупнее
  { file: 'apple-touch-icon.png', size: 180, options: { rounded: false, scale: 0.84 } },
  // favicon.png для браузеров, которые не понимают SVG-иконки
  { file: 'favicon-32.png', size: 32, options: { rounded: true, scale: 0.92 } },
];

for (const job of jobs) {
  const png = renderIcon(job.size, job.options);
  writeFileSync(join(OUT_DIR, job.file), png);
  console.log(`✓ ${job.file} (${job.size}x${job.size}, ${(png.length / 1024).toFixed(1)} КБ)`);
}

console.log(`Иконки сохранены в ${OUT_DIR}`);
