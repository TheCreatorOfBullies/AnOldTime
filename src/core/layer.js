// generic pixel layers (world strips & interior rooms) with drawing primitives
import { pk, mix, dark, hs } from './util.js';
import { buf as FB, W as FW, H as FH } from './fb.js';

export function mkLayer(ox, oy, w, h) {
  return { b: new Uint32Array(w * h), ox, oy, w, h, dyn: [] };
}
export function lp(L, x, y, v) {
  x = Math.floor(x); y = Math.floor(y);
  const lx = x - L.ox, ly = y - L.oy;
  if (lx < 0 || ly < 0 || lx >= L.w || ly >= L.h) return;
  L.b[ly * L.w + lx] = v;
}
export function lc(L, x, y) {
  x = Math.floor(x); y = Math.floor(y);
  const lx = x - L.ox, ly = y - L.oy;
  if (lx < 0 || ly < 0 || lx >= L.w || ly >= L.h) return;
  L.b[ly * L.w + lx] = 0;
}
export function lget(L, x, y) {
  x = Math.floor(x); y = Math.floor(y);
  const lx = x - L.ox, ly = y - L.oy;
  if (lx < 0 || ly < 0 || lx >= L.w || ly >= L.h) return 0;
  return L.b[ly * L.w + lx];
}
export function Rc(L, x, y, w, h, c) {
  x = Math.floor(x); y = Math.floor(y); w = Math.ceil(w); h = Math.ceil(h);
  const f = typeof c === 'function', v = f ? 0 : pk(c);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (f) { const q = c(x + i, y + j, i, j); if (q) lp(L, x + i, y + j, pk(q)) }
    else lp(L, x + i, y + j, v);
  }
}
export function Cl(L, x, y, w, h) {
  x = Math.floor(x); y = Math.floor(y);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) lc(L, x + i, y + j);
}
export function Pg(L, P, c) {
  let y0 = 1e9, y1 = -1e9;
  for (const p of P) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1] }
  const f = typeof c === 'function', v = f ? 0 : pk(c);
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const Y = y + .5, xs = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      if ((a[1] <= Y && b[1] > Y) || (b[1] <= Y && a[1] > Y)) xs.push(a[0] + (Y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) {
      if (f) { const q = c(x, y); if (q) lp(L, x, y, pk(q)) } else lp(L, x, y, v);
    }
  }
}
export function El(L, cx, cy, rx, ry, c) {
  const f = typeof c === 'function', v = f ? 0 : pk(c);
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry;
    if (a * a + b * b <= 1) { if (f) { const q = c(x, y); if (q) lp(L, x, y, pk(q)) } else lp(L, x, y, v) }
  }
}
export const Ci = (L, cx, cy, r, c) => El(L, cx, cy, r, r, c);
export function Ln(L, x0, y0, x1, y1, c, w) {
  w = w || 1;
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5) + 1, f = typeof c === 'function', v = f ? 0 : pk(c);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    for (let j = 0; j < w; j++) for (let k = 0; k < w; k++) {
      const X = Math.floor(x - w / 2 + .5) + j, Y = Math.floor(y - w / 2 + .5) + k;
      if (f) { const q = c(X, Y); if (q) lp(L, X, Y, pk(q)) } else lp(L, X, Y, v);
    }
  }
}
export function Ol(L, c) {
  const o = pk(c), b = L.b, src = b.slice(), WW = L.w, HH = L.h;
  for (let y = 0; y < HH; y++) for (let x = 0; x < WW; x++) {
    const i = y * WW + x; if (src[i]) continue;
    const l = x > 0 ? src[i - 1] : 0, r = x < WW - 1 ? src[i + 1] : 0, u = y > 0 ? src[i - WW] : 0, d = y < HH - 1 ? src[i + WW] : 0;
    if (l || r || u || d) b[i] = o;
  }
}
/* blit a layer strip into the screen buffer with parallax + haze (light tint is
   applied later by the global lighting pass). par: sampleX = screenX + camX*par */
export function blitLayer(L, camX, par, haze, hazeCol) {
  const buf = FB, W = FW;
  const y0 = Math.max(0, L.oy), y1 = Math.min(FH, L.oy + L.h);
  for (let x = 0; x < W; x++) {
    const wx = Math.floor(x + camX * par) - L.ox;
    if (wx < 0 || wx >= L.w) continue;
    for (let y = y0; y < y1; y++) {
      const v = L.b[(y - L.oy) * L.w + wx];
      if (!v) continue;
      let r = v & 255, g = (v >> 8) & 255, b = (v >> 16) & 255;
      if (haze > 0) { r += (hazeCol[0] - r) * haze; g += (hazeCol[1] - g) * haze; b += (hazeCol[2] - b) * haze; }
      buf[y * W + x] = (255 << 24) | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0);
    }
  }
}

