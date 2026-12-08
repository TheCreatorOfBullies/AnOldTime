// math / color / rng helpers shared by everything
export const D = Math.PI / 180, sin = Math.sin, cos = Math.cos;
export const pk = c => (255 << 24) | ((c[2] | 0) << 16) | ((c[1] | 0) << 8) | (c[0] | 0);
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dark = (c, t) => mix(c, [10, 5, 5], t);
export const lite = (c, t) => mix(c, [255, 255, 255], t);
export const OL = [40, 24, 22];
export const clampf = (x, a, b) => x < a ? a : x > b ? b : x;
export const clamp = clampf;
export const lerp = (a, b, t) => a + (b - a) * t;
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const rnd = (n, c) => { let v; do { v = Math.floor(Math.random() * n) } while (v === c && n > 1); return v };
export function wpick(w) { let s = 0; for (const v of w) s += v; let r = Math.random() * s; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i } return w.length - 1 }
export function lerpO(a, b, u) { const r = {}; for (const k in b) r[k] = a[k] + (b[k] - a[k]) * u; return r }
// deterministic hash noise
export const hs = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
// seeded rng (mulberry32)
export function mulb(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
// simple baynes-ish dither
export const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dith = (x, y) => BAY[(y & 3) * 4 + (x & 3)] / 16;

/* ---------- appearance palettes ---------- */
export const SKINS = [[255, 224, 196], [240, 192, 150], [200, 148, 104], [144, 94, 64], [98, 64, 44]];
export const HAIRC = [[34, 26, 22], [92, 58, 34], [202, 156, 72], [172, 72, 42], [176, 176, 182], [60, 112, 200], [205, 62, 120]];
export const UNDS = [[205, 42, 52], [44, 92, 192], [34, 34, 40], [238, 238, 238], [40, 152, 92], [242, 172, 32], [132, 62, 172]];
// body builds: ch (chest), wa (waist), hp (hips), lg (legs), ar (arms), nk, trap, belly, jaw, bust
export const BUILDS = [
  { ch: .8, wa: .72, hp: .82, lg: .78, ar: .76, nk: .8, trap: .8, belly: 0, jw: -.5, bust: 0 },
  { ch: 1, wa: 1, hp: 1, lg: 1, ar: 1, nk: 1, trap: 1, belly: 0, jw: 0, bust: 0 },
  { ch: 1.12, wa: .9, hp: .95, lg: 1.08, ar: 1.18, nk: 1.2, trap: 1.4, belly: 0, jw: .15, bust: 0 },
  { ch: 1.2, wa: 1.4, hp: 1.28, lg: 1.28, ar: 1.25, nk: 1.3, trap: 1.1, belly: 4.5, jw: 1.1, bust: 0 },
  { ch: 1.3, wa: 1.7, hp: 1.5, lg: 1.5, ar: 1.45, nk: 1.55, trap: 1.2, belly: 8, jw: 2, bust: 0 }
];
export const FBUILDS = [
  { ch: .78, wa: .7, hp: .95, lg: .8, ar: .7, nk: .72, trap: .7, belly: 0, jw: -1, bust: 2.6 },
  { ch: .88, wa: .78, hp: 1.08, lg: .9, ar: .78, nk: .78, trap: .75, belly: 0, jw: -.8, bust: 3.2 },
  { ch: .95, wa: .92, hp: 1.25, lg: 1.05, ar: .9, nk: .82, trap: .8, belly: 0, jw: -.6, bust: 3.8 },
  { ch: 1.05, wa: 1.25, hp: 1.4, lg: 1.2, ar: 1.05, nk: .9, trap: .9, belly: 3, jw: -.2, bust: 4.4 }
];
export const BW = [[4, 8, 76, 8, 4], [8, 44, 40, 8]]; // build weights: [male, female-ish]
export const STY_NAMES_M = ['Короткая', 'Взъерошенная', 'Налысо', 'Длинная', 'Вверх', 'Лысый'];
export const STY_NAMES_F = ['Гладкая', 'Распущенная', 'Короткая', 'Хвост', 'Косы'];
