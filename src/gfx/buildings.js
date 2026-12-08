// buildings & structures — draw into layers, register doors/colliders/glows
import { pk, mix, dark, hs, mulb, lite } from '../core/util.js';
import { mkLayer, lp, lc, Rc, Cl, Pg, El, Ci, Ln, Ol } from '../core/layer.js';

export const ST = [152, 148, 142], STD = [118, 114, 114], WD = [128, 90, 54], WDD = [92, 62, 38];
export const PLC = [226, 212, 182], RED = [170, 70, 52], SLT = [92, 102, 120], THC = [184, 150, 84], GLD = [214, 176, 76];
export const WINA = [250, 14, 247]; // legacy marker
export const GLASS = [54, 42, 36]; // day interior seen through glass

/* registration context set by worldgen before drawing */
export let REG = null;
export function setReg(r) { REG = r }
export function reg(o) { if (REG) REG.push(o) }

/* materials */
export const M_stone = c => (x, y) => { const r = Math.floor(y / 4), j = (x + ((r & 1) * 4)) & 7; if ((y & 3) === 0 || j === 0) return dark(c, .24); const n = hs(x >> 1, y >> 1); return n < .16 ? dark(c, .1) : n > .88 ? mix(c, [255, 255, 255], .1) : c };
export const M_wood = c => (x, y) => { const k = x & 3; if (k === 0) return dark(c, .2); return hs(x, y >> 2) < .06 ? dark(c, .12) : (k === 1 ? mix(c, [255, 255, 255], .06) : c) };
export const M_plank = c => (x, y) => (y & 3) === 0 ? dark(c, .22) : ((hs(x >> 2, y >> 2) < .12) ? dark(c, .08) : c);
export const M_plast = c => (x, y) => hs(x, y) < .1 ? dark(c, .07) : hs(x, y) > .95 ? mix(c, [255, 255, 255], .12) : c;
export const M_shing = c => (x, y) => { const r = Math.floor(y / 3), o = (r & 1) * 2; if (y % 3 === 2) return dark(c, .28); if (((x + o) & 3) === 0) return dark(c, .14); return hs(x >> 1, r) < .2 ? dark(c, .07) : c };
export const M_thatch = c => (x, y) => { if ((y & 3) === 3) return dark(c, .2); const n = hs(x, y >> 1); return n < .22 ? dark(c, .16) : n > .85 ? mix(c, [255, 240, 190], .18) : c };
export const M_tile = c => (x, y) => { const r = Math.floor(y / 4), o = (r & 1) * 3, k = (((x + o) % 6) + 6) % 6; if ((y & 3) === 3) return dark(c, .3); if (k === 0) return dark(c, .15); return (y & 3) === 0 ? mix(c, [255, 255, 255], .1) : c };
export const lit = (fn, cx, w) => (x, y) => { const q = fn(x, y); return x > cx + w * .18 ? dark(q, .18) : x < cx - w * .3 ? mix(q, [255, 255, 255], .07) : q };

/* window with a tiny interior vignette visible from outside */
export function win(L, x, y, w, h, sh) {
  Rc(L, x - 1, y - 1, w + 2, h + 2, WDD);
  // interior scene inside the glass
  Rc(L, x, y, w, h, (px, py) => {
    const fy = y + h - 1;
    if (py >= fy) return [92, 66, 44];                 // floor
    if (py === y && px > x && px < x + w - 1) return [70, 50, 38]; // ceiling
    const wall = (px + py) % 5 === 0 ? [58, 46, 40] : [46, 36, 32];
    if (py > y + h * .45 && px > x + 1 && px < x + 2 + (w > 8 ? 2 : 0)) return [120, 84, 52]; // table leg-ish
    if (py > y + h * .4 && py < y + h * .55 && px > x + 1 && px < x + Math.min(w - 2, 5)) return [150, 108, 64]; // table
    if (py > y + h * .25 && py < y + h * .45 && px > x + w - 4 && px < x + w - 2) return [130, 96, 60]; // shelf
    if (py > y + 1 && py < y + 3 && px > x + Math.floor(w / 2) - 1 && px < x + Math.floor(w / 2)) return [236, 190, 90]; // candle
    return wall;
  });
  Rc(L, x + Math.floor(w / 2), y, 1, h, WDD);
  if (h > 7) Rc(L, x, y + Math.floor(h / 2), w, 1, WDD);
  if (sh) { Rc(L, x - 3, y - 1, 3, h + 2, sh); Rc(L, x + w, y - 1, 3, h + 2, sh) }
  Rc(L, x - 2, y + h + 1, w + 4, 2, STD);
  reg({ t: 'glow', x, y, w, h });
}
export function door(L, x, gy, w, h, c, houseId) {
  const hw = Math.floor(w / 2), f = M_wood(c);
  Rc(L, x - 1, gy - h + hw, w + 2, h - hw, STD); El(L, x + w / 2, gy - h + hw, w / 2 + 1, hw + 1, STD);
  Rc(L, x, gy - h + hw, w, h - hw, f); El(L, x + w / 2, gy - h + hw, w / 2, hw, f);
  Rc(L, x, gy - h * .68, w, 1, [60, 60, 66]); Rc(L, x, gy - h * .3, w, 1, [60, 60, 66]);
  Rc(L, x + w - 3, gy - h * .45, 2, 2, GLD);
  if (houseId != null) reg({ t: 'door', x: x + Math.floor(w / 2), y: gy, id: houseId, w });
}
export function lancet(L, x, y, w, h) {
  Rc(L, x - 1, y + w / 2, w + 2, h - w / 2, STD); El(L, x + w / 2, y + w / 2, w / 2 + 1, w / 2 + 1, STD);
  Rc(L, x, y + w / 2, w, h - w / 2, (px, py) => ((px + py) % 7 === 0) ? [70, 56, 46] : GLASS); El(L, x + w / 2, y + w / 2, w / 2, w / 2, (px, py) => ((px + py) % 7 === 0) ? [70, 56, 46] : GLASS);
  Rc(L, x + Math.floor(w / 2), y, 1, h, WDD);
  reg({ t: 'glow', x, y, w, h });
}

/* props */
export function barrel(L, cx, by, w, h, c) {
  const hw = w / 2;
  for (let j = 0; j < h; j++) {
    const t = h > 1 ? j / (h - 1) : 0, hr = hw * (.86 + .14 * (1 - Math.pow(2 * t - 1, 2))), y = by - h + j;
    for (let x = Math.floor(cx - hr); x <= Math.ceil(cx + hr - 1); x++) {
      const u = (x + .5 - cx) / hr; if (Math.abs(u) > 1) continue;
      let q = c;
      if (u < -.5) q = mix(c, [255, 255, 255], .14); else if (u > .45) q = dark(c, .22);
      if ((((x - Math.floor(cx)) % 4) + 4) % 4 === 0) q = dark(q, .16);
      if (j === 1 || j === h - 2 || j === Math.floor(h * .3) || j === Math.floor(h * .7)) q = u > .4 ? [64, 66, 72] : [116, 118, 128];
      if (j === 0 || j === h - 1) q = dark(q, .25);
      lp(L, x, y, pk(q));
    }
  }
}
export function crate(L, x, by, s) {
  Rc(L, x, by - s, s, s, M_plank(WD)); Rc(L, x, by - s, s, 2, WDD); Rc(L, x, by - 2, s, 2, WDD);
  Rc(L, x, by - s, 2, s, WDD); Rc(L, x + s - 2, by - s, 2, s, WDD);
  Ln(L, x + 2, by - s + 2, x + s - 3, by - 3, WDD, 2);
}
export function pWheel(L, cx, cy, r, dm) {
  const rim = dm ? [60, 40, 28] : [92, 62, 38], rim2 = dm ? [80, 56, 38] : [122, 84, 50];
  Ci(L, cx, cy, r, (x, y) => { const d = Math.hypot(x + .5 - cx, y + .5 - cy); return d > r - 1 ? [84, 86, 92] : d > r - 3.2 ? rim2 : null });
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .2; Ln(L, cx, cy, cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2), rim, 1) }
  Ci(L, cx, cy, 3, rim); Ci(L, cx, cy, 1.2, [150, 152, 160]);
}
export function pCart(L, v, X, gy) {
  const wy = gy - 17;
  pWheel(L, X + 16, wy, 15, 1);
  Ln(L, X - 38, gy - 40, X - 66, gy - 5, WDD, 3);
  Rc(L, X - 42, gy - 46, 84, 9, M_plank(WD)); Rc(L, X - 44, gy - 48, 88, 3, WDD); Rc(L, X - 42, gy - 37, 84, 2, WDD);
  if (v === 0) {
    for (const s of [-40, -16, 10, 38]) Rc(L, X + s, gy - 64, 3, 18, M_wood(WD));
    El(L, X, gy - 46, 44, 24, (x, y) => { if (y > gy - 45) return null; const n = hs(x, y >> 1); return ((x + y * 2) % 7 === 0) ? [188, 148, 58] : n < .25 ? [198, 160, 68] : n > .82 ? [240, 208, 122] : [220, 186, 98] });
  } else if (v === 1) {
    Rc(L, X - 42, gy - 58, 84, 10, M_plank(WD));
    for (const s of [-40, -12, 16, 38]) Rc(L, X + s, gy - 60, 3, 14, WDD);
    El(L, X - 20, gy - 58, 10, 8, M_plast([206, 186, 142])); El(L, X - 2, gy - 60, 9, 10, M_plast([196, 176, 132]));
    barrel(L, X + 26, gy - 48, 22, 24, WD);
  } else {
    El(L, X, gy - 50, 42, 30, (x, y) => { if (y > gy - 47) return null; const k = (((x - X + 42) % 14) + 14) % 14; return k === 0 ? [150, 134, 104] : x > X + 10 ? [198, 184, 152] : [228, 216, 188] });
    Rc(L, X - 44, gy - 50, 88, 4, WDD);
    Rc(L, X - 42, gy - 62, 3, 14, WDD);
  }
  pWheel(L, X - 8, wy, 18, 0);
  reg({ t: 'coll', x: X - 46, y: gy - 48, w: 92, h: 48 });
}
export function pBarrels(L, v, X, gy) {
  if (v === 0) { barrel(L, X - 26, gy, 28, 34, WD); barrel(L, X + 4, gy, 28, 34, [118, 82, 48]); barrel(L, X - 11, gy - 34, 28, 34, [138, 98, 58]); barrel(L, X + 36, gy, 22, 26, WD) }
  else if (v === 1) { barrel(L, X, gy, 46, 56, WD); Rc(L, X + 20, gy - 24, 9, 3, [150, 152, 160]); Rc(L, X + 27, gy - 24, 3, 6, [150, 152, 160]); Rc(L, X - 52, gy - 11, 8, 11, [196, 160, 80]); Rc(L, X - 45, gy - 8, 2, 5, [196, 160, 80]) }
  else { barrel(L, X - 40, gy, 26, 32, WD); crate(L, X - 14, gy, 26); crate(L, X + 14, gy, 24); crate(L, X - 2, gy - 26, 20); El(L, X + 46, gy - 8, 10, 8, M_plast([204, 184, 140])) }
  reg({ t: 'coll', x: X - 54, y: gy - 56, w: 100, h: 56 });
}

/* houses */
export const HCF = [
  { wall: M_plast(PLC), fl: 1, fh: 44, roof: M_thatch(THC), rh: 38, tim: 0, chim: 1, ov: 7, shut: [70, 110, 76] },
  { wall: M_plast([232, 220, 192]), fl: 2, fh: 32, roof: M_tile(RED), rh: 34, tim: 1, chim: 1, ov: 6 },
  { wall: M_stone(ST), fl: 1, fh: 50, roof: M_shing(SLT), rh: 34, tim: 0, chim: 1, ov: 5, shut: [120, 60, 50] },
  { wall: M_plank([142, 102, 62]), fl: 1, fh: 40, roof: M_shing([124, 88, 56]), rh: 30, tim: 0, chim: 0, ov: 6 },
  { wall: M_plast([230, 214, 180]), fl: 2, fh: 34, roof: M_tile([150, 64, 50]), rh: 38, tim: 1, chim: 2, ov: 7, sign: 1 },
  { wall: M_plast([214, 206, 190]), fl: 2, fh: 34, roof: M_shing(SLT), rh: 36, tim: 1, chim: 1, ov: 6, sign: 1, lamp: 1 },
  { wall: M_stone([138, 132, 126]), fl: 2, fh: 34, roof: M_tile([112, 60, 50]), rh: 36, tim: 0, chim: 2, ov: 6, sign: 1, shut: [60, 90, 70] }
];
export function pHouse(L, cf, X, gy, w, houseId) {
  const x0 = Math.round(X - w / 2), wh = cf.fl * cf.fh, top = gy - wh, nb = Math.max(2, Math.round(w / 28)), ov = cf.ov, rh = cf.rh;
  if (cf.chim > 0) {
    for (let c = 0; c < cf.chim; c++) {
      const cx = Math.round(x0 + w * (c ? .26 : .7));
      Rc(L, cx - 4, top - rh - 6, 9, rh + 8, lit(M_stone([138, 132, 128]), cx, 9));
      Rc(L, cx - 5, top - rh - 8, 11, 3, STD);
      reg({ t: 'smoke', x: cx, y: top - rh - 9, s: c * .37, sc: 1 });
    }
  }
  Rc(L, x0, top, w, wh, cf.wall);
  Rc(L, x0 - 1, gy - 5, w + 2, 5, M_stone(STD));
  if (cf.tim) {
    const tc = [84, 58, 40];
    Rc(L, x0, top, 3, wh, tc); Rc(L, x0 + w - 3, top, 3, wh, tc);
    for (let f = 0; f <= cf.fl; f++) Rc(L, x0, top + f * cf.fh - (f === cf.fl ? 4 : 1), w, 3, tc);
    for (let i = 1; i < nb; i++) Rc(L, x0 + Math.round(w * i / nb) - 1, top, 3, wh, tc);
    for (let f = 0; f < cf.fl; f++) { const yy = top + f * cf.fh; Ln(L, x0 + 3, yy + 3, x0 + w * .2, yy + cf.fh - 5, tc, 2); Ln(L, x0 + w - 3, yy + 3, x0 + w * .8, yy + cf.fh - 5, tc, 2) }
  }
  for (let f = 0; f < cf.fl; f++) {
    const yy = top + f * cf.fh;
    for (let i = 0; i < nb; i++) {
      const cx = x0 + w * (i + .5) / nb;
      if (f === cf.fl - 1 && i === (nb > 2 ? 1 : 0)) {
        door(L, Math.round(cx - 6), gy - 1, 12, 25, cf.shut ? cf.shut : WDD, houseId);
        if (cf.sign || cf.lamp) { Rc(L, Math.round(cx + 9), gy - 30, 2, 3, [60, 60, 66]); reg({ t: 'lamp', x: Math.round(cx + 10), y: gy - 26 }) }
      } else win(L, Math.round(cx - 5), yy + Math.floor((cf.fh - 12) / 2) - (f === cf.fl - 1 ? 2 : 0), 10, 12, cf.shut || null);
    }
  }
  Pg(L, [[x0 - ov, top], [X, top - rh], [x0 + w + ov, top]], (x, y) => { const q = cf.roof(x, y); return x > X + 2 ? dark(q, .2) : q });
  Rc(L, x0 - ov, top, w + 2 * ov, 2, [70, 50, 38]);
  if (rh >= 34) win(L, Math.round(X - 4), Math.round(top - rh * .5), 8, 9, null);
  if (cf.sign) {
    Ln(L, x0, top + cf.fh * .55, x0 - 20, top + cf.fh * .55, [60, 60, 66], 2);
    reg({ t: 'sign', x: x0 - 16, y: top + cf.fh * .55 + 1 });
    barrel(L, x0 + w + 8, gy, 14, 18, WD);
  }
  reg({ t: 'coll', x: x0 - 4, y: top - rh - 8, w: w + 8, h: wh + rh + 8 });
  return { w, top, doorX: Math.round(X + (nb > 2 ? w * .5 / nb : 0)) };
}
export function pHouseP(L, v, X, gy, houseId) { return pHouse(L, HCF[v], X, gy, v === 0 ? 92 : v === 1 ? 86 : v === 2 ? 80 : 76, houseId) }
export function pTavern(L, v, X, gy, houseId) { return pHouse(L, HCF[4 + v], X, gy, 118, houseId) }

/* church */
export function pChurch(L, v, X, gy) {
  const sf = M_stone([164, 158, 150]);
  if (v === 0) {
    Rc(L, X - 84, gy - 40, 84, 40, lit(sf, X - 40, 84));
    Pg(L, [[X - 90, gy - 40], [X - 70, gy - 62], [X + 2, gy - 62], [X + 4, gy - 40]], M_shing(SLT));
    for (let i = 0; i < 4; i++) lancet(L, X - 76 + i * 20, gy - 34, 7, 22);
    for (let i = 0; i < 5; i++) Rc(L, X - 84 + i * 20, gy - 40, 4, 40, STD);
    door(L, X - 34, gy, 14, 26, WDD, null);
    Rc(L, X, gy - 96, 40, 96, lit(sf, X + 20, 40));
    Rc(L, X - 2, gy - 100, 44, 4, STD); for (let i = 0; i < 44; i += 8) Rc(L, X - 2 + i, gy - 105, 5, 5, STD);
    Pg(L, [[X - 2, gy - 100], [X + 20, gy - 146], [X + 42, gy - 100]], (x, y) => { const q = M_tile([86, 96, 116])(x, y); return x > X + 20 ? dark(q, .2) : q });
    Rc(L, X + 19, gy - 160, 2, 14, GLD); Rc(L, X + 15, gy - 156, 10, 2, GLD);
    Rc(L, X + 13, gy - 88, 14, 22, [26, 22, 28]); El(L, X + 20, gy - 88, 7, 6, [26, 22, 28]); Ci(L, X + 20, gy - 72, 3, GLD);
    Ci(L, X + 20, gy - 52, 8, STD); Ci(L, X + 20, gy - 52, 6, (x, y) => ((x + y) & 3) ? [70, 60, 110] : [150, 60, 60]); Rc(L, X + 13, gy - 53, 14, 1, WDD); Rc(L, X + 19, gy - 59, 1, 14, WDD);
    door(L, X + 13, gy, 14, 24, WDD, null);
  } else if (v === 1) {
    Rc(L, X - 34, gy - 44, 68, 44, lit(sf, X, 68));
    Pg(L, [[X - 40, gy - 44], [X, gy - 84], [X + 40, gy - 44]], (x, y) => { const q = M_shing([110, 80, 56])(x, y); return x > X ? dark(q, .2) : q });
    Ci(L, X, gy - 36, 7, STD); Ci(L, X, gy - 36, 5, (x, y) => ((x + y) & 3) ? [70, 60, 110] : [150, 60, 60]); Rc(L, X, gy - 41, 1, 10, WDD); Rc(L, X - 5, gy - 36, 10, 1, WDD);
    door(L, X - 9, gy, 18, 32, WDD, null);
    Rc(L, X - 4, gy - 100, 8, 18, [110, 80, 56]); Pg(L, [[X - 6, gy - 100], [X, gy - 112], [X + 6, gy - 100]], M_shing(SLT)); Rc(L, X - 2, gy - 98, 4, 7, [26, 22, 28]);
    Rc(L, X - 1, gy - 122, 2, 12, GLD); Rc(L, X - 4, gy - 118, 8, 2, GLD);
    lancet(L, X - 26, gy - 34, 6, 20); lancet(L, X + 20, gy - 34, 6, 20);
  } else {
    Rc(L, X - 30, gy - 84, 60, 84, lit(sf, X, 60));
    Pg(L, [[X - 34, gy - 84], [X, gy - 120], [X + 34, gy - 84]], M_tile([96, 104, 124]));
    Rc(L, X - 1, gy - 132, 2, 14, GLD); Rc(L, X - 5, gy - 128, 10, 2, GLD);
    for (const sx of [-62, 62]) {
      Rc(L, X + sx - 14, gy - 100, 28, 100, lit(sf, X + sx, 28)); Rc(L, X + sx - 16, gy - 104, 32, 4, STD);
      Pg(L, [[X + sx - 16, gy - 104], [X + sx, gy - 156], [X + sx + 16, gy - 104]], M_tile([86, 96, 116]));
      lancet(L, X + sx - 4, gy - 84, 8, 26); lancet(L, X + sx - 4, gy - 48, 8, 26);
      Rc(L, X + sx - 1, gy - 166, 2, 12, GLD); Rc(L, X + sx - 4, gy - 162, 8, 2, GLD);
    }
    Rc(L, X - 48, gy - 60, 18, 60, lit(sf, X - 40, 18)); Rc(L, X + 30, gy - 60, 18, 60, lit(sf, X + 40, 18));
    Ci(L, X, gy - 62, 10, STD); Ci(L, X, gy - 62, 8, (x, y) => { const a = Math.atan2(y - (gy - 62), x - X); return (Math.floor((a + 7) * 4) & 1) ? [60, 90, 170] : [190, 60, 60] });
    door(L, X - 10, gy, 20, 38, WDD, null);
    for (const sx of [-22, 22]) lancet(L, X + sx - 3, gy - 50, 6, 24);
  }
  reg({ t: 'coll', x: X - 96, y: gy - 170, w: 192, h: 170 });
}

/* towers / castles / gates */
export function mtower(L, cx, top, w, gy, col, cone, fc) {
  const sf = lit(M_stone(col), cx, w);
  Rc(L, cx - w / 2, top, w, gy - top, sf);
  if (!cone) {
    Rc(L, cx - w / 2 - 2, top - 4, w + 4, 5, lit(M_stone(dark(col, .06)), cx, w));
    for (let i = 0; i < w + 4; i += 6) Rc(L, cx - w / 2 - 2 + i, top - 9, 4, 5, sf);
  } else {
    const ap = top - w * 1.15;
    Pg(L, [[cx - w / 2 - 4, top], [cx, ap], [cx + w / 2 + 4, top]], (x, y) => { const q = cone(x, y); return x > cx + 1 ? dark(q, .2) : q });
    Rc(L, cx - w / 2 - 3, top, w + 6, 3, dark(col, .3));
    if (fc) { Rc(L, cx, ap - 12, 1, 13, [80, 60, 40]); reg({ t: 'flag', x: cx + 1, y: ap - 12, w: 14, h: 7, c: fc }) }
  }
  let k = 0;
  for (let y = top + 9; y < gy - 16; y += 15, k++) { Rc(L, cx - 1, y, 3, 7, [34, 30, 36]); if (k & 1) reg({ t: 'glow', x: cx - 1, y, w: 3, h: 7 }) }
  reg({ t: 'coll', x: cx - w / 2, y: top - 14, w, h: gy - top + 14 });
}
export function crenWall(L, x, y, w, h, col) {
  const sf = lit(M_stone(col), x + w / 2, w);
  Rc(L, x, y, w, h, sf); Rc(L, x - 1, y - 3, w + 2, 4, lit(M_stone(dark(col, .08)), x + w / 2, w));
  for (let i = 0; i < w; i += 7) Rc(L, x + i, y - 8, 4, 5, sf);
  reg({ t: 'coll', x, y: y - 8, w, h: h + 8 });
}
export function gateArch(L, X, gy, w, h, port) {
  const hw = w / 2;
  Rc(L, X - hw, gy - h + hw, w, h - hw, [22, 18, 24]); El(L, X, gy - h + hw, hw, hw, [22, 18, 24]);
  if (port) {
    for (let x = X - hw + 2; x < X + hw - 1; x += 4) Rc(L, x, gy - h + hw - hw + 3, 1, h - 4, [88, 88, 98]);
    for (let y = gy - h + 6; y < gy - 4; y += 7) Rc(L, X - hw + 1, y, w - 2, 1, [88, 88, 98]);
  }
  Rc(L, X - hw - 2, gy - h + hw - 1, 2, h - hw + 1, STD); Rc(L, X + hw, gy - h + hw - 1, 2, h - hw + 1, STD);
}
export function pCastle(L, v, X, gy) {
  const cone = c => M_tile(c);
  if (v === 0) {
    mtower(L, X, gy - 134, 44, gy, [150, 146, 140], cone([150, 52, 52]), [210, 50, 50]);
    crenWall(L, X - 114, gy - 52, 228, 52, [158, 154, 148]);
    mtower(L, X - 102, gy - 96, 26, gy, [150, 146, 140], cone([60, 84, 150]), [60, 90, 190]);
    mtower(L, X + 102, gy - 96, 26, gy, [150, 146, 140], cone([60, 84, 150]), [60, 90, 190]);
    mtower(L, X - 34, gy - 84, 22, gy, [146, 142, 138], cone([150, 52, 52]), null);
    mtower(L, X + 34, gy - 84, 22, gy, [146, 142, 138], cone([150, 52, 52]), null);
    Rc(L, X - 24, gy - 62, 48, 62, lit(M_stone([156, 152, 146]), X, 48));
    for (let i = 0; i < 48; i += 7) Rc(L, X - 24 + i, gy - 68, 4, 6, lit(M_stone([156, 152, 146]), X, 48));
    gateArch(L, X, gy, 28, 38, 1);
    win(L, X - 14, gy - 58, 7, 8, null); win(L, X + 7, gy - 58, 7, 8, null);
    for (const sx of [-70, 70]) win(L, X + sx - 3, gy - 34, 6, 10, null);
  } else if (v === 1) {
    crenWall(L, X - 118, gy - 34, 70, 34, [150, 146, 140]); crenWall(L, X + 48, gy - 34, 70, 34, [150, 146, 140]);
    mtower(L, X - 118, gy - 62, 22, gy, [146, 142, 138], cone([60, 110, 80]), [230, 200, 70]);
    mtower(L, X + 118, gy - 62, 22, gy, [146, 142, 138], cone([60, 110, 80]), [230, 200, 70]);
    mtower(L, X - 44, gy - 136, 18, gy, [150, 146, 140], cone([150, 52, 52]), [210, 50, 50]);
    mtower(L, X + 44, gy - 136, 18, gy, [150, 146, 140], cone([150, 52, 52]), [210, 50, 50]);
    Rc(L, X - 38, gy - 118, 76, 118, lit(M_stone([160, 156, 150]), X, 76));
    Rc(L, X - 42, gy - 124, 84, 6, lit(M_stone([140, 136, 130]), X, 84));
    for (let i = 0; i < 84; i += 8) Rc(L, X - 42 + i, gy - 130, 5, 6, lit(M_stone([160, 156, 150]), X, 84));
    Rc(L, X - 10, gy - 112, 20, 34, [170, 40, 44]); Rc(L, X - 10, gy - 96, 20, 4, GLD); Pg(L, [[X - 10, gy - 78], [X, gy - 86], [X + 10, gy - 78]], [170, 40, 44]);
    for (const sx of [-26, 18]) for (const sy of [-104, -70, -46]) lancet(L, X + sx, gy + sy, 8, 18);
    gateArch(L, X, gy, 22, 30, 0);
    for (let i = 0; i < 4; i++) Rc(L, X - 14 + i * 7, gy - i * 2 - 2, 28 - i * 7, 2, M_stone(STD));
  } else {
    const jag = (x0, w, hmax, col, sd_) => { for (let i = 0; i < w; i++) { const h = Math.max(8, Math.floor(hmax - hs(i >> 1, sd_) * hmax * .5 - 6 * Math.sin(i * .35))); Rc(L, x0 + i, gy - h, 1, h, lit(M_stone(col), x0 + w / 2, w)) } };
    jag(X - 100, 70, 64, [150, 146, 140], 3);
    jag(X - 30, 44, 112, [146, 142, 138], 5);
    jag(X + 14, 30, 80, [150, 146, 140], 8);
    jag(X + 44, 68, 50, [152, 148, 142], 11);
    Cl(L, X - 18, gy - 96, 6, 12); Cl(L, X - 12, gy - 62, 6, 14); Cl(L, X + 22, gy - 60, 6, 12); Cl(L, X - 76, gy - 44, 8, 12); Cl(L, X + 68, gy - 34, 8, 12);
    Rc(L, X - 6, gy - 30, 14, 30, [22, 18, 24]); El(L, X + 1, gy - 30, 7, 7, [22, 18, 24]);
    for (const [ex, ey, r] of [[-72, -30, 8], [-20, -70, 9], [22, -40, 7], [60, -34, 9], [-38, -12, 6]]) El(L, X + ex, gy + ey, r, r * .8, (x, y) => hs(x, y) < .4 ? [56, 112, 52] : [44, 92, 44]);
    for (let i = 0; i < 12; i++) Ci(L, X - 90 + hs(i, 3) * 180, gy - 2 - hs(i, 4) * 4, 2 + hs(i, 5) * 2, hs(i, 6) < .5 ? [130, 126, 122] : [104, 100, 100]);
    reg({ t: 'coll', x: X - 110, y: gy - 112, w: 220, h: 112 });
  }
}
export function pTower(L, v, X, gy) {
  if (v === 0) {
    for (const s of [-1, 1]) Ln(L, X + s * 24, gy, X + s * 15, gy - 84, M_wood(WD), 4);
    Ln(L, X - 22, gy - 4, X + 15, gy - 52, WDD, 2); Ln(L, X + 22, gy - 4, X - 15, gy - 52, WDD, 2);
    Ln(L, X - 17, gy - 52, X + 20, gy - 82, WDD, 2); Ln(L, X + 17, gy - 52, X - 20, gy - 82, WDD, 2);
    Rc(L, X - 22, gy - 88, 44, 5, M_plank(WD));
    Rc(L, X - 17, gy - 114, 34, 26, M_plank([146, 106, 66])); Rc(L, X - 8, gy - 106, 16, 8, [26, 22, 28]);
    Pg(L, [[X - 24, gy - 114], [X, gy - 138], [X + 24, gy - 114]], (x, y) => { const q = M_shing([112, 78, 52])(x, y); return x > X ? dark(q, .2) : q });
    Rc(L, X - 20, gy - 100, 3, 12, WDD);
    Rc(L, X - 34, gy - 86, 2, 86, WD); Rc(L, X - 26, gy - 86, 2, 86, WD);
    for (let y = gy - 6; y > gy - 86; y -= 7) Rc(L, X - 34, y, 10, 2, WDD);
    Rc(L, X + 8, gy - 152, 1, 14, [80, 60, 40]); reg({ t: 'flag', x: X + 9, y: gy - 152, w: 16, h: 8, c: [200, 50, 50] });
    reg({ t: 'lamp', x: X + 18, y: gy - 96 });
    reg({ t: 'coll', x: X - 36, y: gy - 152, w: 72, h: 152 });
  } else if (v === 1) {
    const sf = lit(M_stone([152, 148, 142]), X, 44);
    Pg(L, [[X - 26, gy], [X - 22, gy - 112], [X + 22, gy - 112], [X + 26, gy]], sf);
    Rc(L, X - 30, gy - 128, 60, 16, M_plank([138, 98, 60]));
    for (let i = 0; i < 60; i += 10) Rc(L, X - 30 + i, gy - 124, 5, 6, [26, 22, 28]);
    Pg(L, [[X - 34, gy - 128], [X, gy - 170], [X + 34, gy - 128]], (x, y) => { const q = M_tile([140, 56, 50])(x, y); return x > X ? dark(q, .2) : q });
    Rc(L, X, gy - 182, 1, 13, [80, 60, 40]); reg({ t: 'flag', x: X + 1, y: gy - 182, w: 16, h: 8, c: [60, 90, 190] });
    for (const y of [-96, -70, -46]) { Rc(L, X - 2, gy + y, 4, 9, [34, 30, 36]); if (y === -70) reg({ t: 'glow', x: X - 2, y: gy + y, w: 4, h: 9 }) }
    door(L, X - 8, gy, 16, 26, WDD, null);
    reg({ t: 'coll', x: X - 30, y: gy - 182, w: 60, h: 182 });
  } else {
    const sf = lit(M_stone([146, 142, 138]), X, 38);
    Rc(L, X - 19, gy - 100, 38, 100, sf); Rc(L, X - 23, gy - 106, 46, 7, lit(M_stone([130, 126, 122]), X, 46));
    for (let i = 0; i < 46; i += 9) Rc(L, X - 23 + i, gy - 112, 5, 6, sf);
    Rc(L, X - 12, gy - 122, 24, 4, [60, 60, 66]); Rc(L, X - 10, gy - 118, 2, 12, [60, 60, 66]); Rc(L, X + 8, gy - 118, 2, 12, [60, 60, 66]);
    for (let i = 0; i < 5; i++) Ln(L, X - 9 + i * 4, gy - 112, X - 6 + i * 3 - 4, gy - 122, WDD, 2);
    reg({ t: 'fire', x: X, y: gy - 114, s: 2.3, sp: 1 });
    Rc(L, X - 30, gy - 80, 2, 80, WD); Rc(L, X - 24, gy - 80, 2, 80, WD);
    for (let y = gy - 6; y > gy - 80; y -= 8) Rc(L, X - 30, y, 8, 2, WDD);
    Rc(L, X - 8, gy - 66, 5, 10, GLASS); reg({ t: 'glow', x: X - 8, y: gy - 66, w: 5, h: 10 }); Rc(L, X + 3, gy - 34, 5, 10, [34, 30, 36]); door(L, X - 7, gy, 14, 24, WDD, null);
    reg({ t: 'coll', x: X - 32, y: gy - 122, w: 64, h: 122 });
  }
}
export function pGate(L, v, X, gy) {
  if (v === 0) {
    crenWall(L, X - 116, gy - 44, 60, 44, [150, 146, 140]); crenWall(L, X + 56, gy - 44, 60, 44, [150, 146, 140]);
    mtower(L, X - 52, gy - 96, 32, gy, [150, 146, 140], M_tile([150, 52, 52]), [210, 50, 50]);
    mtower(L, X + 52, gy - 96, 32, gy, [150, 146, 140], M_tile([150, 52, 52]), [210, 50, 50]);
    Rc(L, X - 36, gy - 70, 72, 70, lit(M_stone([158, 154, 148]), X, 72));
    for (let i = 0; i < 72; i += 8) Rc(L, X - 36 + i, gy - 76, 5, 6, lit(M_stone([158, 154, 148]), X, 72));
    gateArch(L, X, gy, 34, 46, 1);
    Ci(L, X, gy - 60, 6, STD); Ci(L, X, gy - 60, 4.4, [170, 40, 44]); Rc(L, X - 1, gy - 63, 3, 6, GLD);
    reg({ t: 'coll', x: X - 116, y: gy - 100, w: 60, h: 100 });
    reg({ t: 'coll', x: X + 56, y: gy - 100, w: 60, h: 100 });
    reg({ t: 'coll', x: X - 36, y: gy - 70, w: 30, h: 70 });
    reg({ t: 'coll', x: X + 6, y: gy - 70, w: 30, h: 70 });
  } else if (v === 1) {
    const lg = (x, h, sh) => { Rc(L, x, gy - h, 5, h, M_wood(sh ? [116, 82, 50] : WD)); Pg(L, [[x, gy - h], [x + 2.5, gy - h - 6], [x + 5, gy - h]], M_wood(WD)) };
    for (let i = 0; i < 44; i++) { const x = X - 110 + i * 5; if (x > X - 26 && x < X + 26) continue; lg(x, 52 + Math.floor(hs(i, 2) * 12), i & 1) }
    for (const sx of [-31, 26]) { Rc(L, X + sx, gy - 80, 5, 80, M_wood(WD)); Pg(L, [[X + sx, gy - 80], [X + sx + 2.5, gy - 88], [X + sx + 5, gy - 80]], M_wood(WD)) }
    Rc(L, X - 32, gy - 70, 64, 5, M_wood(WDD)); Rc(L, X - 32, gy - 58, 64, 4, M_wood(WDD));
    Rc(L, X - 26, gy - 66, 52, 66, M_plank([118, 82, 50])); Rc(L, X, gy - 66, 1, 66, [40, 28, 20]);
    Ln(L, X - 26, gy - 8, X - 1, gy - 62, WDD, 3); Ln(L, X + 26, gy - 8, X + 1, gy - 62, WDD, 3);
    Rc(L, X - 40, gy - 70, 2, 70, WD); Ci(L, X + 1, gy - 84, 6, [230, 226, 214]); Rc(L, X - 2, gy - 84, 6, 3, [30, 24, 24]);
    Rc(L, X - 22, gy - 100, 2, 20, [80, 60, 40]); reg({ t: 'flag', x: X - 21, y: gy - 100, w: 14, h: 8, c: [200, 50, 50] });
    reg({ t: 'coll', x: X - 112, y: gy - 64, w: 84, h: 64 });
    reg({ t: 'coll', x: X + 26, y: gy - 88, w: 30, h: 88 });
    reg({ t: 'coll', x: X - 30, y: gy - 66, w: 56, h: 66 });
  } else {
    crenWall(L, X - 110, gy - 50, 64, 50, [150, 146, 140]); crenWall(L, X + 46, gy - 50, 64, 50, [150, 146, 140]);
    mtower(L, X - 46, gy - 100, 30, gy, [146, 142, 138], M_tile([60, 84, 150]), [60, 90, 190]);
    mtower(L, X + 46, gy - 100, 30, gy, [146, 142, 138], M_tile([60, 84, 150]), [60, 90, 190]);
    Rc(L, X - 32, gy - 72, 64, 72, lit(M_stone([156, 152, 146]), X, 64));
    for (let i = 0; i < 64; i += 8) Rc(L, X - 32 + i, gy - 78, 5, 6, lit(M_stone([156, 152, 146]), X, 64));
    gateArch(L, X, gy, 32, 44, 0);
    Rc(L, X - 16, gy - 44, 32, 46, M_plank([112, 78, 48])); Rc(L, X - 16, gy - 36, 32, 3, [60, 60, 66]);
    Rc(L, X - 16, gy - 18, 32, 3, [60, 60, 66]); Rc(L, X - 1, gy - 44, 2, 46, [60, 60, 66]);
    Ln(L, X - 16, gy - 44, X - 26, gy - 84, [80, 80, 88], 2); Ln(L, X + 16, gy - 44, X + 26, gy - 84, [80, 80, 88], 2);
    for (let i = 0; i < 4; i++) Ci(L, X - 10 + i * 6.5, gy - 30, 1.5, [150, 150, 160]);
    reg({ t: 'coll', x: X - 110, y: gy - 58, w: 64, h: 58 });
    reg({ t: 'coll', x: X + 46, y: gy - 58, w: 64, h: 58 });
    reg({ t: 'coll', x: X - 32, y: gy - 72, w: 64, h: 72 });
  }
}
export function pWell(L, v, X, gy) {
  const sf = lit(M_stone(ST), X, 52);
  Rc(L, X - 26, gy - 26, 52, 26, sf); Rc(L, X - 28, gy - 30, 56, 6, lit(M_stone([160, 156, 150]), X, 56));
  El(L, X, gy - 30, 28, 5, [176, 172, 164]); El(L, X, gy - 30, 22, 3.4, [24, 32, 50]);
  if (v === 2) {
    Rc(L, X + 30, gy - 92, 6, 66, M_wood(WD)); Rc(L, X + 24, gy - 26, 18, 3, STD);
    Ln(L, X + 33, gy - 88, X - 14, gy - 102, M_wood(WD), 3); Ln(L, X + 33, gy - 88, X + 54, gy - 80, M_wood(WD), 3);
    Ci(L, X + 54, gy - 72, 8, M_stone(STD)); Rc(L, X - 14, gy - 100, 1, 64, [196, 176, 120]);
    Rc(L, X - 19, gy - 38, 10, 10, M_wood(WDD)); Rc(L, X - 19, gy - 36, 10, 1, [90, 92, 98]); Rc(L, X - 19, gy - 31, 10, 1, [90, 92, 98]);
    reg({ t: 'well', x: X, y: gy - 8 });
    reg({ t: 'coll', x: X - 30, y: gy - 30, w: 60, h: 30 });
    return;
  }
  Rc(L, X - 24, gy - 84, 5, 56, M_wood(WD)); Rc(L, X + 19, gy - 84, 5, 56, M_wood(WD));
  Rc(L, X - 26, gy - 66, 52, 5, M_wood(WDD)); Ln(L, X + 24, gy - 64, X + 34, gy - 52, WDD, 2); Rc(L, X + 32, gy - 54, 6, 3, WD);
  Rc(L, X - 1, gy - 61, 1, 28, [196, 176, 120]);
  Rc(L, X - 5, gy - 36, 10, 9, M_wood(WDD)); Rc(L, X - 5, gy - 34, 10, 1, [90, 92, 98]); Rc(L, X - 5, gy - 29, 10, 1, [90, 92, 98]);
  if (v === 0) {
    Pg(L, [[X - 38, gy - 82], [X, gy - 114], [X + 38, gy - 82]], (x, y) => { const q = M_shing([120, 84, 52])(x, y); return x > X ? dark(q, .2) : q });
    Rc(L, X - 38, gy - 83, 76, 2, WDD);
  } else {
    Rc(L, X - 26, gy - 88, 52, 5, M_wood(WD)); Rc(L, X - 2, gy - 98, 4, 10, WDD);
  }
  reg({ t: 'well', x: X, y: gy - 8 });
  reg({ t: 'coll', x: X - 30, y: gy - 30, w: 60, h: 30 });
}
export function pMill(L, v, X, gy) {
  if (v === 0) {
    const top = gy - 100;
    Pg(L, [[X - 30, gy], [X - 20, top], [X + 20, top], [X + 30, gy]], lit(M_plast([232, 224, 206]), X, 56));
    Rc(L, X - 31, gy - 16, 62, 16, lit(M_stone(ST), X, 62));
    Pg(L, [[X - 25, top], [X, top - 30], [X + 25, top]], (x, y) => { const q = M_shing([104, 76, 50])(x, y); return x > X ? dark(q, .2) : q });
    door(L, X - 7, gy, 14, 24, WDD, null); win(L, X - 4, gy - 62, 8, 10, null); win(L, X - 4, gy - 42, 8, 10, null);
    Ci(L, X, top - 4, 5, WDD); Ci(L, X, top - 4, 2, [150, 152, 160]);
    reg({ t: 'mill', x: X, y: top - 4, r: 58, k: 'sail' });
    reg({ t: 'coll', x: X - 34, y: gy - 132, w: 68, h: 132 });
  } else if (v === 1) {
    Ln(L, X, gy - 34, X - 26, gy, M_wood(WD), 4); Ln(L, X, gy - 34, X + 26, gy, M_wood(WD), 4);
    Rc(L, X - 3, gy - 44, 7, 44, M_wood(WDD)); Rc(L, X - 30, gy - 8, 60, 3, WDD);
    Rc(L, X - 26, gy - 92, 52, 52, M_plank([152, 112, 70]));
    Pg(L, [[X - 30, gy - 92], [X - 12, gy - 116], [X + 12, gy - 116], [X + 30, gy - 92]], (x, y) => { const q = M_shing([112, 78, 52])(x, y); return x > X ? dark(q, .2) : q });
    Rc(L, X + 12, gy - 80, 8, 14, GLASS); reg({ t: 'glow', x: X + 12, y: gy - 80, w: 8, h: 14 }); Rc(L, X + 8, gy - 64, 14, 22, [44, 32, 26]);
    Ln(L, X + 30, gy, X + 16, gy - 42, WDD, 3); Ln(L, X + 36, gy, X + 22, gy - 42, WDD, 3);
    for (let i = 1; i < 6; i++) Rc(L, X + 30 - i * 2.8, gy - i * 7, 8, 2, WD);
    Ci(L, X - 28, gy - 64, 5, WDD); Ci(L, X - 28, gy - 64, 2, [150, 152, 160]);
    reg({ t: 'mill', x: X - 28, y: gy - 64, r: 52, k: 'sail' });
    reg({ t: 'coll', x: X - 30, y: gy - 116, w: 60, h: 116 });
  } else {
    pHouse(L, { wall: M_stone([150, 146, 140]), fl: 2, fh: 32, roof: M_tile([140, 62, 50]), rh: 34, tim: 0, chim: 1, ov: 6 }, X + 22, gy, 70, null);
    Rc(L, X - 96, gy - 6, 70, 24, (x, y) => ((y - gy + 6) > 12 ? [10, 92, 170] : [14, 120, 200]));
    Ln(L, X - 86, gy - 62, X - 44, gy - 54, M_wood(WD), 4);
    Rc(L, X - 84, gy - 60, 3, 56, WDD); Rc(L, X - 64, gy - 56, 3, 52, WDD);
    Rc(L, X - 90, gy - 66, 16, 4, WD);
    Ci(L, X - 50, gy - 34, 4, WDD); Ci(L, X - 50, gy - 34, 1.5, [150, 152, 160]);
    reg({ t: 'mill', x: X - 50, y: gy - 34, r: 28, k: 'wheel' });
    reg({ t: 'coll', x: X - 10, y: gy - 90, w: 70, h: 90 });
  }
}
const STA = [[[196, 52, 48], [240, 230, 210]], [[52, 96, 176], [240, 230, 210]], [[60, 130, 70], [236, 214, 120]]];
export function pStall(L, v, X, gy) {
  const a = STA[v][0], b = STA[v][1];
  Rc(L, X - 50, gy - 84, 4, 84, M_wood(WD)); Rc(L, X + 46, gy - 84, 4, 84, M_wood(WD));
  Rc(L, X - 46, gy - 76, 92, 50, v === 2 ? [58, 46, 42] : dark(b, .42));
  Rc(L, X - 54, gy - 30, 108, 30, M_plank(WD)); Rc(L, X - 56, gy - 33, 112, 4, WDD);
  if (v === 0) {
    for (let i = 0; i < 4; i++) {
      const bx = X - 50 + i * 25; Rc(L, bx, gy - 44, 22, 11, M_plank([150, 108, 64]));
      for (let k = 0; k < 9; k++) { const px_ = bx + 2 + (k % 5) * 4, py_ = gy - 46 - Math.floor(k / 5) * 3; Ci(L, px_, py_, 2.2, [[200, 40, 40], [226, 190, 50], [110, 170, 60]][(i + k) % 3]) }
    }
    Ci(L, X - 30, gy - 62, 4, [226, 170, 50]); Ci(L, X + 30, gy - 62, 4, [200, 50, 50]);
  } else if (v === 1) {
    const cs = [[190, 50, 60], [50, 100, 170], [230, 190, 60], [70, 140, 80], [150, 70, 150], [240, 236, 226]];
    for (let i = 0; i < 6; i++) { const bx = X - 46 + i * 16; Rc(L, bx, gy - 56, 11, 24, (x, y) => (((y >> 1) & 1) ? cs[i] : dark(cs[i], .14))); El(L, bx + 5.5, gy - 56, 5.5, 2, mix(cs[i], [255, 255, 255], .3)) }
    Rc(L, X - 30, gy - 70, 16, 12, [190, 50, 60]); Rc(L, X + 10, gy - 72, 20, 14, [50, 100, 170]);
  } else {
    for (const sx of [-34, -12, 12, 34]) { Ln(L, X + sx - 4, gy - 36, X + sx + 4, gy - 72, [196, 200, 210], 2); Rc(L, X + sx - 8, gy - 50, 10, 2, GLD); Rc(L, X + sx - 4, gy - 36, 2, 5, [110, 70, 44]) }
    Ci(L, X - 44, gy - 52, 10, [150, 60, 50]); Ci(L, X - 44, gy - 52, 3, [190, 190, 200]);
    Ci(L, X + 44, gy - 52, 10, [60, 80, 140]); Ci(L, X + 44, gy - 52, 3, [190, 190, 200]);
    El(L, X - 4, gy - 36, 9, 7, (x, y) => y > gy - 33 ? null : [120, 124, 136]);
    El(L, X + 22, gy - 36, 8, 7, (x, y) => y > gy - 33 ? null : [110, 114, 126]);
  }
  Pg(L, [[X - 48, gy - 96], [X + 48, gy - 96], [X + 60, gy - 72], [X - 60, gy - 72]], (x, y) => { const k = Math.floor((x - X + 60) / 8) & 1; let q = k ? b : a; if (y < gy - 93) q = dark(q, .08); return q });
  for (let i = 0; i < 15; i++) { const sx = X - 60 + i * 8; El(L, sx + 4, gy - 72, 4, 5, (x, y) => y < gy - 72 ? null : ((i & 1) ? b : a)) }
  Rc(L, X - 62, gy - 98, 124, 3, dark(a, .4));
  reg({ t: 'stall', x: X, y: gy, v });
  reg({ t: 'coll', x: X - 56, y: gy - 30, w: 112, h: 30 });
}
export function pTent(L, v, X, gy) {
  if (v === 0) {
    const cA = [196, 48, 52], cB = [240, 232, 214];
    Rc(L, X - 42, gy - 34, 84, 34, (x, y) => { let q = (Math.floor((x - X + 42) / 7) & 1) ? cB : cA; if (x > X + 14) q = dark(q, .18); return q });
    Pg(L, [[X - 48, gy - 34], [X, gy - 92], [X + 48, gy - 34]], (x, y) => { const u = (x - X) / (y - (gy - 92) + 3) * 10; let q = (Math.floor(u / 2.4) & 1) ? cB : cA; if (x > X + 8) q = dark(q, .16); return q });
    for (let i = 0; i < 14; i++) { const sx = X - 48 + i * 7; El(L, sx + 3.5, gy - 34, 3.5, 4, (x, y) => y < gy - 34 ? null : ((i & 1) ? cB : cA)) }
    Pg(L, [[X - 10, gy], [X - 10, gy - 22], [X, gy - 30], [X + 10, gy - 22], [X + 10, gy]], [34, 26, 30]);
    Pg(L, [[X - 10, gy - 22], [X - 16, gy], [X - 10, gy]], cA); Pg(L, [[X + 10, gy - 22], [X + 16, gy], [X + 10, gy]], cA);
    Rc(L, X, gy - 112, 1, 22, [84, 60, 40]); Ci(L, X, gy - 113, 2, GLD);
    reg({ t: 'flag', x: X + 1, y: gy - 110, w: 22, h: 10, c: cA });
    Ln(L, X - 48, gy - 34, X - 60, gy - 1, [150, 130, 98], 1); Ln(L, X + 48, gy - 34, X + 60, gy - 1, [150, 130, 98], 1);
  } else if (v === 1) {
    const cv = [204, 192, 154];
    Pg(L, [[X - 58, gy], [X, gy - 60], [X + 58, gy]], (x, y) => { let q = mix(cv, [255, 255, 255], hs(x >> 1, y >> 1) < .1 ? .1 : 0); if (x > X) q = dark(q, .2); if (((x - X) * .6 + y) % 9 === 0) q = dark(q, .08); return q });
    Rc(L, X - 1, gy - 62, 2, 4, WDD);
    Pg(L, [[X - 16, gy], [X, gy - 38], [X + 16, gy]], [34, 26, 26]);
    Pg(L, [[X - 16, gy], [X, gy - 38], [X - 6, gy]], dark(cv, .12)); Pg(L, [[X + 16, gy], [X, gy - 38], [X + 6, gy]], dark(cv, .28));
    Ln(L, X - 58, gy - 2, X - 72, gy, [150, 130, 98], 1); Ln(L, X + 58, gy - 2, X + 72, gy, [150, 130, 98], 1);
    Rc(L, X - 74, gy - 5, 2, 6, WDD); Rc(L, X + 72, gy - 5, 2, 6, WDD);
    Rc(L, X + 2, gy - 84, 1, 24, [84, 60, 40]);
    reg({ t: 'flag', x: X + 3, y: gy - 84, w: 16, h: 9, c: [60, 90, 190] });
    barrel(L, X + 84, gy, 16, 20, WD);
  } else {
    Pg(L, [[X - 42, gy], [X, gy - 76], [X + 42, gy]], (x, y) => { const u = (x - X) / (y - (gy - 76) + 3) * 10; let q = (Math.floor(u / 2.2) & 1) ? [150, 104, 64] : [236, 222, 190]; if (x > X + 6) q = dark(q, .2); return q });
    Pg(L, [[X - 9, gy], [X - 9, gy - 18], [X, gy - 26], [X + 9, gy - 18], [X + 9, gy]], [36, 28, 26]);
    El(L, X, gy - 3, 48, 4, (x, y) => y < gy - 3 ? null : [130, 92, 56]);
    Rc(L, X - 1, gy - 86, 2, 12, GLD); Ci(L, X, gy - 88, 3, GLD); Ln(L, X, gy - 86, X + 8, gy - 80, GLD, 1);
    reg({ t: 'flag', x: X + 1, y: gy - 100, w: 14, h: 8, c: [150, 60, 50] });
  }
  reg({ t: 'coll', x: X - 60, y: gy - 92, w: 120, h: 92 });
}
export function pSmithy(L, v, X, gy) {
  Rc(L, X - 62, gy - 62, 124, 62, M_stone(dark(ST, .12))); Rc(L, X - 58, gy - 58, 116, 54, [46, 38, 38]);
  Rc(L, X - 54, gy - 48, 42, 48, lit(M_stone(ST), X - 33, 42)); Rc(L, X - 46, gy - 32, 26, 16, [28, 22, 22]); El(L, X - 33, gy - 32, 13, 6, [28, 22, 22]);
  for (let i = 0; i < 4; i++) Rc(L, X - 8 + i * 8, gy - 52, 2, 12, [150, 152, 160]);
  Rc(L, X - 12, gy - 50, 12, 3, [150, 152, 160]);
  Rc(L, X - 64, gy - 62, 4, 62, M_wood(WD)); Rc(L, X + 60, gy - 62, 4, 62, M_wood(WD));
  Pg(L, [[X - 74, gy - 62], [X - 62, gy - 86], [X + 62, gy - 86], [X + 74, gy - 62]], (x, y) => { const q = (v === 1 ? M_thatch(THC) : v === 2 ? M_tile([112, 62, 50]) : M_shing(SLT))(x, y); return x > X + 20 ? dark(q, .18) : q });
  Rc(L, X - 76, gy - 63, 152, 2, WDD);
  Rc(L, X - 42, gy - 120, 18, 60, lit(M_stone(ST), X - 33, 18)); Rc(L, X - 44, gy - 124, 22, 5, STD);
  reg({ t: 'smoke', x: X - 33, y: gy - 125, s: .2, sc: 1.4 });
  Rc(L, X + 16, gy - 18, 14, 18, M_wood(WDD));
  Rc(L, X + 8, gy - 26, 28, 5, [70, 72, 80]); Pg(L, [[X + 36, gy - 26], [X + 46, gy - 23], [X + 36, gy - 21]], [70, 72, 80]);
  Rc(L, X + 17, gy - 21, 10, 4, [60, 62, 70]); Rc(L, X + 13, gy - 17, 18, 3, [60, 62, 70]); Rc(L, X + 8, gy - 26, 28, 1, [160, 164, 176]);
  if (v === 2) {
    Rc(L, X + 38, gy - 56, 2, 40, WD); Rc(L, X + 56, gy - 56, 2, 40, WD); Rc(L, X + 38, gy - 56, 20, 2, WD);
    for (const s of [41, 46, 51]) { Ln(L, s, gy - 52, s + 2, gy - 24, [196, 200, 210], 1); Rc(L, s - 2, gy - 46, 5, 1, GLD) }
  } else {
    Ci(L, X - 2, gy - 14, 10, [170, 166, 160]); Ci(L, X - 2, gy - 14, 3, [90, 86, 84]);
    Rc(L, X - 12, gy - 4, 3, 4, WDD); Rc(L, X + 8, gy - 4, 3, 4, WDD);
    Rc(L, X + 44, gy - 26, 16, 26, M_wood(WD)); Rc(L, X + 42, gy - 28, 20, 3, WDD);
    Rc(L, X + 46, gy - 34, 3, 6, [150, 152, 160]); Rc(L, X + 52, gy - 34, 4, 6, [150, 152, 160]);
  }
  reg({ t: 'fire', x: X - 33, y: gy - 18, s: 1.1, sp: 1 });
  reg({ t: 'job', kind: 'smith', x: X + 4, y: gy - 4 });
  reg({ t: 'coll', x: X - 66, y: gy - 126, w: 132, h: 126 });
}
export function pHay(L, v, X, gy) {
  const straw = (x, y) => { const n = hs(x, y >> 1); return ((x * 2 + y) % 9 === 0) ? [184, 146, 60] : n < .2 ? [196, 158, 68] : n > .8 ? [240, 210, 126] : [220, 188, 100] };
  const sh = (cx, w) => (x, y) => { const q = straw(x, y); return x > cx + w * .3 ? dark(q, .18) : x < cx - w * .4 ? mix(q, [255, 255, 255], .08) : q };
  const bale = (x, by) => { Rc(L, x, by - 18, 34, 18, sh(x + 17, 34)); Rc(L, x + 9, by - 18, 2, 18, [120, 90, 50]); Rc(L, x + 23, by - 18, 2, 18, [120, 90, 50]) };
  if (v === 0) {
    El(L, X, gy, 50, 66, (x, y) => y >= gy ? null : sh(X, 100)(x, y)); Rc(L, X, gy - 78, 2, 14, WDD);
    Ln(L, X + 54, gy, X + 60, gy - 30, WD, 2);
  } else if (v === 1) {
    bale(X - 52, gy); bale(X - 17, gy); bale(X + 18, gy); bale(X - 34, gy - 18); bale(X + 1, gy - 18); bale(X - 16, gy - 36);
  } else {
    El(L, X - 10, gy, 42, 48, (x, y) => y >= gy ? null : sh(X - 10, 84)(x, y));
    Ln(L, X + 40, gy - 2, X + 30, gy - 58, WD, 2); Rc(L, X + 24, gy - 62, 14, 2, [160, 162, 170]);
    for (const dx of [24, 29, 34, 37]) Rc(L, X + dx, gy - 70, 1, 9, [160, 162, 170]);
    bale(X + 34, gy);
  }
  reg({ t: 'coll', x: X - 54, y: gy - 66, w: 108, h: 66 });
}
export function pCamp(L, v, X, gy) {
  if (v === 1) {
    for (const s of [-1, 1]) Ln(L, X, gy - 66, X + s * 28, gy, M_wood(WD), 3);
    Ln(L, X, gy - 66, X + 6, gy - 2, M_wood(WD), 3);
    Rc(L, X, gy - 66, 1, 22, [60, 60, 66]);
    El(L, X, gy - 34, 15, 12, (x, y) => { if (y < gy - 42) return null; return x < X - 5 ? [84, 84, 92] : [40, 40, 46] });
    Rc(L, X - 15, gy - 46, 30, 3, [80, 82, 90]);
    reg({ t: 'smoke', x: X, y: gy - 50, s: .6, sc: .6 });
  }
  if (v === 2) {
    for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.4; Ln(L, X + Math.sin(a) * 34, gy - 4, X + Math.sin(a) * 3, gy - 48 + Math.abs(a) * 4, M_wood(i & 1 ? WD : [104, 72, 44]), 4) }
    for (const sx of [-76, 62]) { Rc(L, X + sx, gy - 14, 26, 14, M_wood([120, 84, 52])); El(L, X + sx + (sx < 0 ? 26 : 0), gy - 7, 3, 7, [170, 130, 86]) }
  }
  for (let i = 0; i < 9; i++) El(L, X - 26 + i * 6.5, gy - 3, 4, 3, hs(i, 2) < .5 ? [134, 130, 126] : [100, 96, 98]);
  const lg = v === 2 ? 5 : 4;
  Ln(L, X - 22, gy - 4, X + 8, gy - 14, [96, 66, 42], lg); Ln(L, X + 22, gy - 4, X - 8, gy - 14, [116, 80, 48], lg);
  reg({ t: 'fire', x: X, y: gy - 10, s: v === 2 ? 2.4 : 1.5, sp: 1 });
}
export function arch(L, cx, wl, rx, ry) {
  for (let y = Math.floor(wl - ry); y <= Math.ceil(wl + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const a = (x + .5 - cx) / rx, b = (y + .5 - wl) / ry;
    if (a * a + b * b <= 1 && y < wl + 1) { y < wl ? lc(L, x, y) : lp(L, x, y, (y - wl > 10) ? pk([10, 92, 170]) : pk([14, 120, 200])) }
  }
}
export function pBridge(L, v, X, gy) {
  const wl = gy - 10;
  Rc(L, X - 96, wl, 192, 26, (x, y) => ((y - wl) > 14 ? [10, 92, 170] : [14, 120, 200]));
  if (v === 1) {
    Rc(L, X - 92, gy - 34, 184, 6, M_plank(WD));
    for (let s = -80; s <= 80; s += 40) Rc(L, X + s - 3, gy - 28, 6, 22, M_wood(WDD));
    for (let s = -60; s <= 60; s += 40) { Ln(L, X + s - 20, gy - 26, X + s + 20, wl + 14, WDD, 2); Ln(L, X + s + 20, gy - 26, X + s - 20, wl + 14, WDD, 2) }
    Rc(L, X - 92, gy - 52, 184, 3, M_wood(WD)); Rc(L, X - 92, gy - 44, 184, 2, M_wood(WD));
    for (let s = -92; s <= 92; s += 23) Rc(L, X + s - 1, gy - 54, 4, 22, M_wood(WD));
    reg({ t: 'lamp', x: X - 90, y: gy - 58 }); reg({ t: 'lamp', x: X + 90, y: gy - 58 });
    return;
  }
  const sf = lit(M_stone(ST), X, 190);
  Rc(L, X - 94, gy - 56, 188, wl + 6 - (gy - 56), sf);
  Rc(L, X - 96, gy - 70, 192, 6, lit(M_stone([166, 162, 156]), X, 192));
  for (let i = 0; i < 192; i += 12) Rc(L, X - 96 + i, gy - 78, 8, 8, sf);
  Rc(L, X - 96, gy - 60, 192, 4, STD);
  if (v === 0) arch(L, X, wl + 2, 40, 44);
  else { arch(L, X - 38, wl + 2, 28, 34); arch(L, X + 38, wl + 2, 28, 34) }
  Rc(L, X - 96, wl - 2, 4, 6, [82, 148, 60]);
}
