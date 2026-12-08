// world vegetation, rocks, resource nodes
import { pk, mix, dark, hs, mulb, lite } from '../core/util.js';
import { Rc, Pg, Ci, El, Ln, lp, lc } from '../core/layer.js';

export const pal3 = c => [dark(c, .28), c, mix(c, [255, 255, 255], .22), [84, 60, 40]];
export const OAKF = pal3([94, 140, 110]), OAKM = pal3([70, 126, 64]), OAKN = [[32, 82, 44], [58, 120, 52], [98, 160, 68], [84, 58, 38]];
export const PINF = [[48, 82, 82], [62, 100, 92], [80, 120, 108], [66, 52, 44]];
export const PINM = [[24, 60, 48], [38, 86, 60], [60, 114, 78], [70, 50, 38]];
export const PINN = [[18, 48, 38], [30, 72, 50], [52, 100, 68], [70, 48, 34]];

export function tOak(L, x, by, s, pal) {
  Rc(L, x - s * 1.2, by - s * 9, s * 2.4, s * 9, pal[3]);
  for (const c of [[0, -12, 7], [-6, -9, 5.6], [6, -9, 5.6], [0, -17, 5.6], [-3.5, -14, 5], [3.5, -14, 5]]) {
    const cx = x + c[0] * s, cy = by + c[1] * s, r = c[2] * s;
    Ci(L, cx, cy, r, (px_, py_) => { const v = ((px_ - cx) * .5 - (py_ - cy) * .9) / r + hs(px_, py_) * .45; return v > .85 ? pal[2] : v > -.1 ? pal[1] : pal[0] });
  }
}
export function tPine(L, x, by, s, pal) {
  Rc(L, x - s * .8, by - s * 5, s * 1.6, s * 5, pal[3]);
  for (let i = 0; i < 5; i++) {
    const yb = by - s * (4 + i * 6.5), w = s * (11 - i * 1.9), hh = s * 9;
    Pg(L, [[x - w, yb], [x, yb - hh], [x + w, yb]], (px_, py_) => { const f = (px_ - x) / w; return f < -.25 ? pal[2] : f > .3 ? pal[0] : pal[1] });
  }
}
export function tDead(L, x, by, s, c, seed) {
  const r = mulb(seed);
  const br = (x0, y0, a, l, w, d) => {
    const x1 = x0 + Math.cos(a) * l, y1 = y0 - Math.sin(a) * l;
    Ln(L, x0, y0, x1, y1, c, w);
    if (d > 0) { br(x1, y1, a + .45 + r() * .5, l * .72, Math.max(1, w - 1), d - 1); br(x1, y1, a - .45 - r() * .5, l * .72, Math.max(1, w - 1), d - 1) }
  };
  br(x, by, 1.57 + (r() - .5) * .3, s * 13, Math.max(2, Math.round(s * 1.6)), 3);
}
export function rock(L, x, by, r, col) {
  El(L, x, by, r, r * .7, (px_, py_) => {
    if (py_ > by) return null;
    const v = ((px_ - x) * .5 - (py_ - by) * .8) / r + hs(px_, py_) * .3;
    return v > .5 ? mix(col, [255, 255, 255], .18) : v > -.2 ? col : dark(col, .25);
  });
}
export function shroom(L, x, by, s) {
  Rc(L, x, by - 4 * s, 1.6 * s, 4 * s, [236, 226, 200]);
  El(L, x + .8 * s, by - 4.5 * s, 3 * s, 2 * s, (px_, py_) => py_ > by - 4 * s ? null : (((px_ + py_) & 3) === 0 ? [250, 240, 230] : [196, 48, 44]));
}
export function fence(L, x, by, n, c) {
  for (let i = 0; i <= n; i++) Rc(L, x + i * 9, by - 14, 3, 14, c || [128, 90, 54]);
  Rc(L, x, by - 11, n * 9 + 3, 2, c || [128, 90, 54]);
  Rc(L, x, by - 5, n * 9 + 3, 2, c || [128, 90, 54]);
}
export function tufts(L, r, n, c1, c2, fl, x0, x1, gy) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(x0 + r() * (x1 - x0)), y = gy;
    for (let k = 0; k < 3; k++) {
      const h = 2 + Math.floor(hs(x, k) * 3);
      for (let j = 0; j < h; j++) lp(L, x + k - 1 + (j > 2 ? k - 1 : 0), y - 1 - j, pk(k === 1 ? c1 : c2));
    }
    if (fl && r() < .45) lp(L, x + 1, y - 5, pk(fl[Math.floor(r() * fl.length)]));
  }
}
/* foreground bush (bottom layer) — big leafy mass */
export function bushFG(L, x, y, r, seed, col) {
  const r2 = mulb(seed);
  const base = col || [26, 62, 40];
  const parts = [];
  const n = 4 + Math.floor(r2() * 3);
  for (let i = 0; i < n; i++) parts.push([(r2() - .5) * r * 1.6, -r2() * r * .5, r * (.45 + r2() * .5)]);
  for (const p of parts) {
    const cx = x + p[0], cy = y + p[1], rr = p[2];
    El(L, cx, cy, rr, rr * .8, (px_, py_) => {
      if (py_ > y + 1) return null;
      const v = ((px_ - cx) * .6 - (py_ - cy) * .8) / rr + hs(px_ * 3, py_ * 5) * .5;
      if (v > .75) return mix(base, [255, 255, 255], .28);
      if (v > -.1) return base;
      return dark(base, .3);
    });
  }
  // occasional berries / highlights
  if (r2() < .5) for (let i = 0; i < 5; i++) Ci(L, x + (r2() - .5) * r * 1.4, y - r * (.2 + r2() * .5), 1.2, [170, 40, 60]);
}
/* resource node visuals (drawn into ground layer at spawn) */
export function nodeVisual(L, type, x, gy) {
  if (type === 'berry') {
    // leafy bush with berries
    El(L, x, gy - 7, 11, 8, (px_, py_) => {
      if (py_ > gy) return null;
      const v = ((px_ - x) * .55 - (py_ - (gy - 7)) * .85) / 11 + hs(px_ * 3, py_ * 5) * .5;
      if (v > .8) return [86, 150, 70];
      if (v > 0) return [44, 104, 52];
      return [28, 74, 40];
    });
    for (let i = 0; i < 7; i++) {
      const a = hs(i, 11) * 6.28;
      Ci(L, x + Math.cos(a) * 6, gy - 7 + Math.sin(a) * 4.5, 1.4, i % 3 ? [214, 40, 52] : [244, 120, 60]);
    }
    Rc(L, x - 1, gy - 3, 2, 3, [70, 50, 34]);
  } else if (type === 'herb') {
    for (let i = -2; i <= 2; i++) Ln(L, x, gy, x + i * 2.4, gy - 7 - Math.abs(i), i % 2 ? [58, 120, 56] : [96, 160, 70], 1);
    Ci(L, x, gy - 9, 2, [226, 230, 240]);
    Ci(L, x, gy - 9, 1, [255, 255, 255]);
  } else if (type === 'mushroom') {
    shroom(L, x - 3, gy + 1, 1.4);
    shroom(L, x + 4, gy, 1.1);
  } else if (type === 'log') {
    Rc(L, x - 9, gy - 6, 18, 6, (px_, py_) => (py_ === gy - 6 || px_ === x - 9) ? [70, 48, 30] : ((px_ + py_) % 4 === 0 ? [110, 78, 46] : [96, 66, 40]));
    El(L, x + 9, gy - 3, 3, 3, (px_, py_) => { const d = Math.hypot(px_ - x - 9, py_ - gy + 3); return d > 2 ? null : (d > 1.2 ? [140, 104, 62] : [104, 74, 44]) });
    El(L, x - 9, gy - 3, 3, 3, (px_, py_) => { const d = Math.hypot(px_ - x + 9, py_ - gy + 3); return d > 2 ? null : (d > 1.2 ? [140, 104, 62] : [104, 74, 44]) });
  } else if (type === 'ore') {
    rock(L, x, gy, 7, [122, 118, 116]);
    Ci(L, x - 2, gy - 5, 1.5, [220, 190, 90]);
    Ci(L, x + 3, gy - 4, 1.2, [220, 190, 90]);
  } else if (type === 'flower') {
    for (let i = 0; i < 3; i++) {
      const fx = x + (i - 1) * 4;
      Ln(L, fx, gy, fx, gy - 5, [70, 140, 60], 1);
      Ci(L, fx, gy - 6, 1.6, [[240, 200, 80], [230, 110, 140], [240, 240, 250]][i]);
    }
  }
}
/* grass ground decoration */
export function grassTuft(L, x, gy, c) {
  for (let k = 0; k < 3; k++) {
    const h = 3 + Math.floor(hs(x + k, 2) * 4);
    for (let j = 0; j < h; j++) lp(L, x + k - 1, gy - 1 - j, pk(k === 1 ? c : dark(c, .25)));
  }
}
