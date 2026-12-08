// sky, weather, lighting — driven by clock hour (0..24) + weather kind
import { D, sin, cos, mix, clampf, pk, hs, mulb, BAY, dith, lite, dark } from '../core/util.js';
import { W, H, buf } from '../core/fb.js';

/* ---- sky keyframes by hour ---- */
const KEYS = [
  { h: 0, top: [6, 10, 32], bot: [34, 48, 92], haze: [36, 50, 90] },
  { h: 4.6, top: [10, 14, 44], bot: [52, 60, 104], haze: [50, 62, 100] },
  { h: 5.8, top: [86, 104, 184], bot: [255, 190, 150], haze: [246, 196, 170] },
  { h: 7.2, top: [104, 160, 228], bot: [222, 226, 236], haze: [214, 220, 232] },
  { h: 11, top: [104, 168, 236], bot: [196, 224, 248], haze: [190, 212, 234] },
  { h: 15.5, top: [100, 160, 230], bot: [206, 224, 240], haze: [198, 214, 232] },
  { h: 17.6, top: [120, 140, 200], bot: [255, 190, 140], haze: [240, 190, 160] },
  { h: 19, top: [64, 66, 148], bot: [255, 136, 76], haze: [236, 142, 112] },
  { h: 20.4, top: [24, 28, 76], bot: [92, 76, 118], haze: [90, 80, 116] },
  { h: 22, top: [6, 10, 32], bot: [34, 48, 92], haze: [36, 50, 90] },
  { h: 24, top: [6, 10, 32], bot: [34, 48, 92], haze: [36, 50, 90] }
];
function skyLerp(h) {
  h = ((h % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const u = (h - a.h) / (b.h - a.h || 1);
  return {
    top: mix(a.top, b.top, u), bot: mix(a.bot, b.bot, u), haze: mix(a.haze, b.haze, u)
  };
}
export function nightAmount(h) {
  if (h >= 7 && h <= 18) return 0;
  if (h > 18 && h < 21) return (h - 18) / 3;
  if (h >= 21 || h < 5) return 1;
  return 1 - (h - 5) / 2;
}
/* weather: {kind, wind} kind: clear|cloudy|rain|fog|storm */
export function makeSky(h, weather) {
  const k = skyLerp(h), dark_ = nightAmount(h);
  const o = {
    h, night: dark_,
    top: k.top, bot: k.bot, haze: k.haze,
    rain: 0, fog: 0, storm: 0, wind: weather.wind || 1,
    cc: .3, cl: .15, snow: 0, au: 0
  };
  const w = weather.kind;
  if (w === 'cloudy') { o.cc = .95; o.cl = .42 }
  else if (w === 'rain') { o.cc = 1; o.cl = .8; o.rain = 1; o.fog = .18; o.wind = Math.max(o.wind, 1.6) }
  else if (w === 'storm') { o.cc = 1; o.cl = 1; o.rain = 1.5; o.storm = 1; o.fog = .25; o.wind = 3 }
  else if (w === 'fog') { o.fog = .85; o.cc = .6; o.cl = .5 }
  // sun / moon positions
  if (h >= 5.4 && h <= 19.4) {
    const u = (h - 5.4) / 14;
    o.sun = { x: .06 + u * .88, y: 140 - sin(u * Math.PI) * 118, vis: clampf(1 - o.fog * 1.4 - o.rain * .8 - o.cc * .3, 0, 1) };
  } else o.sun = null;
  if (h >= 17.4 || h <= 6.4) {
    const u = h >= 17.4 ? (h - 17.4) / 13 : (h + 24 - 17.4) / 13;
    o.moon = { x: .1 + u * .8, y: 130 - sin(u * Math.PI) * 100, vis: clampf(dark_ * 1.4 - o.fog * 1.2 - o.rain * .5, 0, 1) };
  } else o.moon = null;
  return o;
}
/* ---- lighting factors (T multiply, L add) ---- */
export function lightFactors(o) {
  const d = o.night;
  let T = mix([1, 1, 1], [.30, .36, .62], d);
  let L = mix([0, 0, 0], [5, 7, 18], d);
  if (o.h >= 5.4 && o.h < 7.4) { const u = (o.h - 5.4) / 2; T = mix(T, [1.04, .96, .88], (1 - u) * .8 * (1 - d)) }
  if (o.h > 17.4 && o.h <= 19.6) { const u = (o.h - 17.4) / 2.2; T = mix(T, [1.06, .92, .8], u * .8 * (1 - d)) }
  if (o.rain > 0) { T = [T[0] * .84, T[1] * .86, T[2] * .9]; L = [L[0] + 6, L[1] + 8, L[2] + 10] }
  if (o.fog > 0) { const f = o.fog * .8; T = mix(T, [1, 1, 1], f * .5); L = mix(L, [120 * f, 126 * f, 132 * f], f) }
  if (o.storm > 0) { T = [T[0] * .8, T[1] * .82, T[2] * .88] }
  return { T, L };
}
export function tp(o, c) {
  const { T, L } = lightFactors(o);
  return [c[0] * T[0] + L[0], c[1] * T[1] + L[1], c[2] * T[2] + L[2]];
}
function dpx(x, y, c) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  buf[y * W + x] = pk(c);
}
/* ---- sky gradient ---- */
export function drawSky(o, flash) {
  const N = 18, pal = [];
  const bot = flash > .3 ? mix(o.bot, [255, 255, 255], flash * .7) : o.bot;
  const top = flash > .3 ? mix(o.top, [230, 236, 255], flash * .5) : o.top;
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    pal.push(pk(mix(top, bot, k)));
  }
  for (let y = 0; y < H; y++) {
    const t = Math.min(1, y / 165) * N;
    for (let x = 0; x < W; x++) {
      let q = Math.floor(t + BAY[(y & 3) * 4 + (x & 3)] / 16);
      if (q > N) q = N;
      buf[y * W + x] = pal[q];
    }
  }
}
export function glow(cx, cy, R, c, k, a) {
  a = a || .4;
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
  const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x + .5 - cx, y + .5 - cy) / R; if (d >= 1) continue;
    if ((1 - d) * k <= BAY[(y & 3) * 4 + (x & 3)] / 16) continue;
    const i = y * W + x, v = buf[i];
    let r = v & 255, g = (v >> 8) & 255, b = (v >> 16) & 255;
    r += (c[0] - r) * a; g += (c[1] - g) * a; b += (c[2] - b) * a;
    buf[i] = pk([r, g, b]);
  }
}
export function drawStars(o) {
  if (o.night < .15) return;
  const AT = o.at || 0;
  for (let i = 0; i < 90; i++) {
    if (hs(i, 3) > o.night * .95) continue;
    const sx = Math.floor(hs(i, 1) * W), sy = Math.floor(hs(i, 2) * 130);
    const tw = .55 + .45 * sin(AT * (1.5 + hs(i, 4) * 2) + i), v = (150 + 105 * tw * o.night) | 0;
    dpx(sx, sy, [v, v, (v * .95 + 10) | 0]);
    if (hs(i, 5) > .93) { const q = [v * .6 | 0, v * .6 | 0, v * .7 | 0]; dpx(sx + 1, sy, q); dpx(sx - 1, sy, q); dpx(sx, sy + 1, q); dpx(sx, sy - 1, q) }
  }
}
export function drawSun(o) {
  if (!o.sun || o.sun.vis < .25) return;
  const cx = o.sun.x * W, cy = o.sun.y;
  const warm = clampf((cy - 50) / 70, 0, 1), col = mix([255, 246, 196], [255, 150, 70], warm);
  glow(cx, cy, 34, col, o.sun.vis * .9, .4);
  const c = pk(col);
  for (let y = Math.floor(cy - 8); y <= cy + 8; y++) for (let x = Math.floor(cx - 8); x <= cx + 8; x++) if (Math.hypot(x + .5 - cx, y + .5 - cy) <= 8) { if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c }
}
export function drawMoon(o) {
  if (!o.moon || o.moon.vis < .3) return;
  const cx = o.moon.x * W, cy = o.moon.y;
  glow(cx, cy, 26, [190, 205, 255], .7 * o.moon.vis, .35);
  for (let y = Math.floor(cy - 7); y <= cy + 7; y++) for (let x = Math.floor(cx - 7); x <= cx + 7; x++) {
    if (Math.hypot(x + .5 - cx, y + .5 - cy) > 7) continue;
    let q = [236, 238, 226];
    if (x > cx + 3) q = [200, 204, 200];
    for (const c of [[-2, -2, 1.7], [2, 2, 1.3], [3, -3, 1.1], [-3, 3, 1.2]]) if (Math.hypot(x + .5 - cx - c[0], y + .5 - cy - c[1]) < c[2]) q = [196, 200, 198];
    dpx(x, y, q);
  }
}
/* clouds list generated by game */
export function drawClouds(o, clouds, AT, scroll) {
  const n = o.cc * clouds.length, PW = W + 200;
  const lc = mix(mix([255, 255, 255], [96, 102, 116], o.cl), [o.bot[0], o.bot[1], o.bot[2]], .3);
  const k0 = clampf(o.top[0] / 255 + .4, 0, 1.4), k1 = clampf(o.top[1] / 255 + .4, 0, 1.4), k2 = clampf(o.top[2] / 255 + .5, 0, 1.4);
  const T = mix([1, 1, 1], [.4, .45, .7], o.night);
  const c1 = pk([lc[0] * k0 * T[0], lc[1] * k1 * T[1], lc[2] * k2 * T[2]]);
  const c2 = pk([lc[0] * k0 * T[0] * .78, lc[1] * k1 * T[1] * .8, lc[2] * k2 * T[2] * .88]);
  for (let i = 0; i < clouds.length; i++) {
    const k = clampf(n - i, 0, 1); if (k <= .02) continue;
    const c = clouds[i];
    const x = (((c.x + AT * c.sp * (.6 + o.wind * .4) - scroll * .05) % PW) + PW) % PW - 100;
    drawCloudP(x, c.y, c.s * k, c1, c2);
  }
}
function drawCloudP(cx, cy, s, c1, c2) {
  const parts = [[-14, 3, 7], [-6, -2, 9.5], [5, -1, 8.5], [14, 3, 6.5], [0, 2, 9]], yb = cy + 5 * s;
  for (const p of parts) {
    const r = p[2] * s, pxx = cx + p[0] * s, pyy = cy + p[1] * s;
    for (let y = Math.floor(pyy - r); y <= Math.ceil(pyy + r); y++) {
      if (y > yb) continue;
      for (let x = Math.floor(pxx - r); x <= Math.ceil(pxx + r); x++) {
        if (Math.hypot(x + .5 - pxx, y + .5 - pyy) > r) continue;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        buf[y * W + x] = (y > cy + 2.4 * s || (y > cy && x > cx + 7 * s)) ? c2 : c1;
      }
    }
  }
}
export function drawWeather(o, AT) {
  const m = clampf(1 - o.night * .5, .3, 1.2);
  if (o.rain > .02) {
    const n = Math.floor(o.rain * 130), c = pk([176 * m + 10, 190 * m + 10, 214 * m + 14]);
    for (let i = 0; i < n; i++) {
      const sp = 150 + hs(i, 1) * 90;
      const y = ((AT * sp + hs(i, 2) * (H + 40) * 3) % (H + 30)) - 12;
      const x0 = hs(i, 3) * (W + 80);
      const x = (((x0 - y * .22) % (W + 80)) + (W + 80)) % (W + 80) - 40;
      dpx(x, y, c); dpx(x - .7, y + 1.3, c); dpx(x - 1.4, y + 2.6, c);
    }
  }
  if (o.snow > .02) {
    const n = Math.floor(o.snow * 180), c = pk([246 * m, 248 * m, 255 * m]);
    for (let i = 0; i < n; i++) {
      const y = ((AT * (14 + hs(i, 1) * 16) + hs(i, 2) * H) % (H + 6)) - 3;
      const x = (((hs(i, 3) * W + sin(AT * 1.2 + i) * 6 + AT * o.wind * 7) % W) + W) % W;
      dpx(x, y, c); if (hs(i, 4) > .7) { dpx(x + 1, y, c); dpx(x, y + 1, c) }
    }
  }
}
export function drawBirds(o, AT, scroll, kind) {
  if (!kind) return;
  if (kind !== 'crow' && (o.night > .5 || o.rain > .5)) return;
  const m = clampf(1 - o.night, .2, 1);
  const col = kind === 'crow' ? pk([24, 20, 28]) : kind === 'gull' ? pk([246 * m, 246 * m, 250 * m]) : pk([50 * m + 20, 52 * m + 20, 62 * m + 20]);
  const n = kind === 'crow' ? 8 : 6;
  for (let i = 0; i < n; i++) {
    const sp = kind === 'crow' ? 16 : 22, PW = W + 80;
    const x = (((AT * sp + i * 31 - scroll * .1) % PW) + PW) % PW - 40;
    const y = 34 + i * 7 + sin(AT * .8 + i) * 5;
    const f = sin(AT * (kind === 'crow' ? 7 : 9) + i * 2) > 0 ? 1 : -1;
    dpx(x, y, col); dpx(x - 1, y + f, col); dpx(x + 1, y + f, col); dpx(x - 2, y + f * 2, col); dpx(x + 2, y + f * 2, col);
  }
}
/* full-frame lighting pass: multiply + lift with dithering */
export function lightingPass(o) {
  const { T, L } = lightFactors(o);
  const N = W * H;
  const tr = T[0], tg = T[1], tb = T[2], lr = L[0], lg = L[1], lb = L[2];
  for (let y = 0; y < H; y++) {
    const d4 = (y & 3) * 4;
    for (let x = 0; x < W; x++) {
      const i = y * W + x, v = buf[i];
      if (v === 0) continue;
      const d = BAY[d4 + (x & 3)] / 16 - .5;
      let r = (v & 255) * tr + lr + d, g = ((v >> 8) & 255) * tg + lg + d, b = ((v >> 16) & 255) * tb + lb + d;
      r = r < 0 ? 0 : r > 255 ? 255 : r | 0;
      g = g < 0 ? 0 : g > 255 ? 255 : g | 0;
      b = b < 0 ? 0 : b > 255 ? 255 : b | 0;
      buf[i] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
  }
}
