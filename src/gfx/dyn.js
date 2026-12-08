// dynamic world elements: smoke, flags, signs, mills, fires, lamps (ported from lib)
import { sin, cos, hs, mix, pk, clampf, mulb } from '../core/util.js';
import { W, H, buf } from '../core/fb.js';
import { lightFactors } from './sky.js';

function dpx(x, y, c) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  buf[y * W + x] = pk(c);
}
export function fireAt(x, y, s, sp, night) {
  if (night > .1) glowRaw(x, y - 5 * s, 22 * s, [255, 150, 50], night * 1.1, .35);
  for (const i of [0, 4, 1, 3, 2]) {
    const ph = AT * (8 + i * 1.3) + i * 2.1, h = (7 + 3 * sin(ph)) * s * (1 - Math.abs(i - 2) * .2);
    const ox = (i - 2) * 1.6 * s + sin(ph * .7) * .7, hw0 = (2.1 - Math.abs(i - 2) * .25) * s;
    for (let j = 0; j < h; j++) {
      const k = j / h, hw = hw0 * (1 - k) * (1 - .2 * k);
      const c = k < .28 ? [255, 238, 150] : k < .62 ? [255, 170, 44] : [228, 72, 28];
      for (let q = -Math.ceil(hw); q <= hw; q++) dpx(x + ox + q, y - j, c);
    }
  }
  if (sp) for (let i = 0; i < 5; i++) {
    const a = ((AT * .9 + i * .21 + hs(i, 9)) % 1);
    dpx(x + sin(a * 8 + i * 2) * 5 * s * a + (i - 2) * s, y - 6 * s - a * 26 * s, a < .7 ? [255, 210, 90] : [255, 130, 50]);
  }
}
export function glowRaw(cx, cy, R, c, k, a) {
  a = a || .4;
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
  const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x + .5 - cx, y + .5 - cy) / R; if (d >= 1) continue;
    if ((1 - d) * k <= ((y & 3) * 4 + (x & 3)) % 16 / 16) continue;
    const i = y * W + x, v = buf[i];
    let r = v & 255, g = (v >> 8) & 255, b = (v >> 16) & 255;
    r += (c[0] - r) * a; g += (c[1] - g) * a; b += (c[2] - b) * a;
    buf[i] = pk([r, g, b]);
  }
}
let AT = 0;
export function setDynTime(t) { AT = t }

/* pre-light (tinted by global lighting): smoke, flags, signs, mills */
export function drawDynPre(d, sx) {
  const wd = G_wind;
  if (d.t === 'smoke') {
    const sc = d.sc || 1;
    for (let i = 0; i < 8; i++) {
      const a = ((AT * .4 + i / 8 + (d.s || 0)) % 1);
      const x = sx + sin(a * 6 + i * 1.7) * 2.2 * sc + a * a * (3 + wd * 10);
      const y = d.y - a * 30 * sc, r = (1.2 + a * 3.4) * sc;
      const c = mix([232, 232, 236], [176, 180, 190], a);
      const keep = a < .4 ? 0 : a < .7 ? 1 : 2;
      for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) {
        if (Math.hypot(xx + .5 - x, yy + .5 - y) > r) continue;
        if (keep === 1 && ((xx + yy) & 1)) continue;
        if (keep === 2 && ((xx & 1) || (yy & 1))) continue;
        dpx(xx, yy, c);
      }
    }
  } else if (d.t === 'flag') {
    const c = d.c, c2 = mix(d.c, [10, 5, 5], .3);
    for (let i = 0; i < d.w; i++) {
      const k = i / d.w;
      const dy = sin(AT * (5 + wd * 1.5) - i * .65) * (.5 + wd * .5) * (.4 + k * 1.6);
      const hh = Math.max(1, Math.round(d.h * (1 - k * .6)));
      for (let j = 0; j < hh; j++) dpx(sx + i, d.y + j + dy + k * 1.5, (j === hh - 1 || j === 0) ? c2 : c);
    }
  } else if (d.t === 'sign') {
    const ang = sin(AT * 1.7 + d.x) * .14 * (.5 + wd * .6);
    const c = [150, 108, 62], c2 = [90, 60, 38], em = [226, 180, 60];
    dpx(sx, d.y, [60, 60, 66]); dpx(sx, d.y + 1, [60, 60, 66]);
    for (let j = 0; j < 11; j++) {
      const off = Math.round(j * ang * 1.4);
      for (let i = -7; i < 7; i++) {
        const edge = j === 0 || j === 10 || i === -7 || i === 6;
        const mug = j >= 3 && j <= 8 && i >= -3 && i <= 2 && !(i === 2 && (j === 3 || j === 8));
        dpx(sx + i + off, d.y + 3 + j, edge ? c2 : mug ? em : c);
      }
    }
  } else if (d.t === 'mill') {
    const wheel = d.k === 'wheel', n = wheel ? 12 : 4;
    const ang = wheel ? -AT * .55 : AT * (.22 + wd * .42);
    const wood = [104, 74, 46], cl1 = [238, 230, 208], cl2 = [196, 186, 160], w2 = [130, 96, 60];
    for (let k = 0; k < n; k++) {
      const a = ang + k * 2 * Math.PI / n, ca = cos(a), sa = sin(a);
      for (let s = d.r * .12; s <= d.r; s += .6) {
        dpx(sx + ca * s, d.y + sa * s, wood);
        if (!wheel) dpx(sx + ca * s + sa * .7, d.y + sa * s - ca * .7, wood);
      }
      if (wheel) {
        for (let s = d.r - 5; s <= d.r; s += .7) for (let w = -2; w <= 2; w++) dpx(sx + ca * s - sa * w, d.y + sa * s + ca * w, (w & 1) ? wood : w2);
      } else {
        for (let s = d.r * .25; s <= d.r - 1; s += .8) for (let w = 1.5; w <= 6; w += .8) dpx(sx + ca * s - sa * w, d.y + sa * s + ca * w, ((Math.floor(s / 2) + Math.floor(w)) & 1) ? cl1 : cl2);
      }
    }
    if (wheel) for (let a = 0; a < 6.28; a += .05) dpx(sx + cos(a) * (d.r - 5), d.y + sin(a) * (d.r - 5), wood);
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j <= 5) dpx(sx + i, d.y + j, wood);
  }
}
/* post-light (bright emissive) */
export function drawDynPost(d, sx, night) {
  if (d.t === 'fire') fireAt(sx, d.y, d.s, d.sp, night);
  else if (d.t === 'lamp') {
    const f = [60, 56, 50];
    if (night > .1) glowRaw(sx, d.y + 2, 16, [255, 190, 90], night * 1.1, .4);
    for (let j = 0; j < 4; j++) for (let i = -1; i <= 1; i++) dpx(sx + i, d.y + j, (i === 0 && j > 0 && j < 3) ? [255, 222, 120] : f);
  }
}
let G_wind = 1;
export function setWind(w) { G_wind = w }
/* night window glow */
export function drawWindowGlows(glows, camX, night) {
  if (night < .18) return;
  const k = Math.min(1, night * 1.2);
  for (const g of glows) {
    const sx = g.x - camX;
    if (sx < -50 || sx > W + 50) continue;
    const warm = [255, 196, 100];
    // soft glow around window
    glowRaw(sx + g.w / 2, g.y + g.h / 2, Math.max(g.w, g.h) * 1.3 + 6, warm, k * .8, .3 * k);
    // lit interior pixels
    for (let y = g.y; y < g.y + g.h; y++) for (let x = 0; x < g.w; x++) {
      const px = Math.floor(sx + x);
      if (px < 0 || px >= W || y < 0 || y >= H) continue;
      const i = y * W + px, v = buf[i];
      let r = v & 255, gg = (v >> 8) & 255, b = (v >> 16) & 255;
      const t = k * .75;
      r += (255 - r) * t; gg += (210 - gg) * t * .9; b += (120 - b) * t * .6;
      buf[i] = pk([r, gg, b]);
    }
  }
}
