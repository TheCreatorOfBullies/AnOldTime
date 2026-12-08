// framebuffer + raster primitives (ported from the Pixel Man library)
import { pk, mix, dark, OL } from './util.js';

export let W = 480, H = 200;
export let cv, ctx, img, buf, M, CL, TM, HM;

export function initCanvas(el) {
  cv = el; ctx = cv.getContext('2d', { alpha: false });
  setCanvas(W, H);
}
export function setCanvas(w, h) {
  W = w; H = h;
  cv.width = W; cv.height = H;
  img = ctx.createImageData(W, H);
  buf = new Uint32Array(img.data.buffer);
  M = new Uint8Array(W * H); CL = new Uint32Array(W * H);
  TM = new Uint8Array(W * H); HM = new Uint8Array(W * H);
}
export function present() { ctx.putImageData(img, 0, 0); }

export function px(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x; M[i] = 1; CL[i] = pk(c);
}
export function put(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  buf[y * W + x] = pk(c);
}
export function gBegin() { M.fill(0) }
export function gEnd(oc, skip) {
  const o = pk(oc);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (M[i]) buf[i] = CL[i];
    else if (!(skip && skip[i]) && ((x > 0 && M[i - 1]) || (x < W - 1 && M[i + 1]) || (y > 0 && M[i - W]) || (y < H - 1 && M[i + W]))) buf[i] = o;
  }
}
export function cap(ax, ay, bx, by, r0, r1, fn) {
  const rm = Math.max(r0, r1);
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - rm)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + rm));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by) - rm)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + rm));
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-6;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const X = x + .5, Y = y + .5;
    let t = ((X - ax) * dx + (Y - ay) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ox = X - (ax + dx * t), oy = Y - (ay + dy * t), r = r0 + (r1 - r0) * t;
    if (ox * ox + oy * oy <= r * r) {
      let c = typeof fn === 'function' ? fn(x, y, t) : fn;
      if (!c) continue;
      if (r > 1.8 && (ox * .6 - oy * .8) < -.5 * r) c = dark(c, .2);
      px(x, y, c);
    }
  }
}
export const circle = (x, y, r, fn) => cap(x, y, x, y, r, r, fn);
export function lshape(C, f, u, R, fn, direct) {
  const x0 = Math.max(0, Math.floor(C[0] - R)), x1 = Math.min(W - 1, Math.ceil(C[0] + R));
  const y0 = Math.max(0, Math.floor(C[1] - R)), y1 = Math.min(H - 1, Math.ceil(C[1] + R));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const X = x + .5 - C[0], Y = y + .5 - C[1];
    const c = fn(X * f[0] + Y * f[1], X * u[0] + Y * u[1]);
    if (c) { direct ? put(x, y, c) : px(x, y, c) }
  }
}
export function sd(U, V, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay; let t = ((U - ax) * dx + (V - ay) * dy) / (dx * dx + dy * dy); t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(U - ax - dx * t, V - ay - dy * t);
}
export function dline(ax, ay, bx, by, c) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1;
  for (let i = 0; i <= n; i++) { const t = i / n; put(Math.floor(ax + (bx - ax) * t), Math.floor(ay + (by - ay) * t), c) }
}
export function tline(ax, ay, bx, by, c) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1, v = pk(c);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = Math.floor(ax + (bx - ax) * t), y = Math.floor(ay + (by - ay) * t);
    if (x >= 0 && y >= 0 && x < W && y < H && buf[y * W + x] === 0xFFFFFFFF) buf[y * W + x] = v;
  }
}
export function sline(ax, ay, bx, by, c) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1, v = pk(c);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = Math.floor(ax + (bx - ax) * t), y = Math.floor(ay + (by - ay) * t);
    for (let k = 0; k < 2; k++) { const yy = y + k; if (x >= 0 && yy >= 0 && x < W && yy < H && TM[yy * W + x]) buf[yy * W + x] = v }
  }
}
export function ddot(x, y, r, c) {
  for (let j = Math.floor(y - r); j <= Math.ceil(y + r); j++) for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++)
    if (Math.hypot(i + .5 - x, j + .5 - y) <= r) put(i, j, c);
}
// filled rect straight into buf (no outline), clipped
export function frect(x, y, w, h, c) {
  const v = pk(c);
  const x0 = Math.max(0, x | 0), x1 = Math.min(W, (x + w) | 0), y0 = Math.max(0, y | 0), y1 = Math.min(H, (y + h) | 0);
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) buf[j * W + i] = v;
}
