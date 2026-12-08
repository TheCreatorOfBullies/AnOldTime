// house interiors: big rooms you can sneak into (and rob)
import { pk, mix, dark, hs, mulb } from '../core/util.js';
import { mkLayer, lp, Rc, Pg, Ci, El, Ln, Ol } from '../core/layer.js';
import { M_wood, M_plank, M_plast, M_stone, M_tile, lit, WD, WDD, GLD } from '../gfx/buildings.js';
import { barrel, crate } from '../gfx/buildings.js';

export const IWALK0 = 142, IWALK1 = 164, FLOOR = 152;
const cache = new Map();

export function buildInterior(house) {
  if (cache.has(house.id)) return cache.get(house.id);
  const r = mulb(hashStr(house.id));
  const iw = Math.max(280, Math.min(460, house.w * 3));
  const L = mkLayer(0, 0, iw, 200);
  const plaster = house.kind === 'tavern'
    ? (x, y) => (((x >> 3) + (y >> 3)) & 1) ? [120, 92, 62] : [134, 104, 70]
    : (x, y) => hs(x >> 2, y >> 2) < .1 ? [172, 156, 128] : [196, 180, 150];

  // back wall
  Rc(L, 0, 44, iw, FLOOR - 44, plaster);
  // ceiling beams
  Rc(L, 0, 44, iw, 6, M_wood([96, 68, 42]));
  for (let x = 10; x < iw; x += 46) Rc(L, x, 44, 5, FLOOR - 44, (x, y) => (((x + y) & 7) === 0) ? [90, 64, 40] : [110, 80, 50]);
  // wainscot
  Rc(L, 0, FLOOR - 16, iw, 16, (x, y) => (y === FLOOR - 16 || ((x >> 3) & 1) === 0 && y > FLOOR - 15) ? [96, 70, 46] : [124, 92, 58]);
  // floor
  Rc(L, 0, FLOOR, iw, 200 - FLOOR, (x, y) => {
    const plank = (y - FLOOR) % 7 === 0;
    const grain = hs(x >> 1, y >> 2) < .1;
    return plank ? [74, 52, 34] : grain ? [96, 70, 44] : (((x >> 4) & 1) ? [140, 104, 64] : [132, 98, 60]);
  });
  Rc(L, 0, 196, iw, 4, [50, 36, 26]);

  // window(s) with daylight
  const winXs = iw > 340 ? [Math.floor(iw * .3), Math.floor(iw * .62)] : [Math.floor(iw * .45)];
  for (const wx of winXs) {
    Rc(L, wx - 2, 64, 40, 34, WDD);
    Rc(L, wx, 66, 36, 30, (x, y) => {
      // outside view: sky + field
      if (y > 84) return ((x + y) & 3) ? [96, 150, 70] : [84, 136, 62];
      return ((x * 3 + y) & 7) ? [150, 200, 240] : [170, 212, 246];
    });
    Rc(L, wx + 17, 66, 2, 30, WDD); Rc(L, wx, 80, 36, 2, WDD);
    Rc(L, wx - 3, 96, 42, 4, [86, 62, 40]);
    // shutters
    Rc(L, wx - 8, 64, 6, 34, (x, y) => ((y >> 2) & 1) ? [70, 100, 72] : [82, 116, 84]);
    Rc(L, wx + 38, 64, 6, 34, (x, y) => ((y >> 2) & 1) ? [70, 100, 72] : [82, 116, 84]);
  }
  // rug
  Rc(L, Math.floor(iw * .3), FLOOR + 6, Math.floor(iw * .34), 26, (x, y) => {
    const edge = x === Math.floor(iw * .3) || x === Math.floor(iw * .3) + Math.floor(iw * .34) - 1 || y === FLOOR + 6 || y === FLOOR + 31;
    if (edge) return [130, 50, 46];
    return ((x + y) & 3) === 0 ? [176, 150, 96] : [156, 128, 84];
  });
  // table + stools
  const tx = Math.floor(iw * .42);
  Rc(L, tx, FLOOR - 22, 74, 6, M_plank([150, 112, 70]));
  Rc(L, tx, FLOOR - 16, 74, 3, [96, 70, 44]);
  Rc(L, tx + 6, FLOOR - 13, 5, 21, M_wood(WDD)); Rc(L, tx + 63, FLOOR - 13, 5, 21, M_wood(WDD));
  // food on table
  Ci(L, tx + 20, FLOOR - 24, 6, (x, y) => ((x + y) & 3) ? [226, 200, 140] : [196, 170, 116]); // bread
  Ci(L, tx + 44, FLOOR - 24, 5, [180, 176, 170]); // bowl
  Rc(L, tx + 56, FLOOR - 29, 6, 8, [140, 100, 60]); // jug
  for (const sx of [tx - 16, tx + 80]) {
    Rc(L, sx, FLOOR - 14, 14, 4, M_plank([140, 104, 66]));
    Rc(L, sx + 2, FLOOR - 10, 3, 10, WDD); Rc(L, sx + 9, FLOOR - 10, 3, 10, WDD);
  }
  // shelf with jars
  const sx0 = Math.floor(iw * .72);
  Rc(L, sx0, 84, 74, 4, [104, 76, 48]);
  Rc(L, sx0, 110, 74, 4, [104, 76, 48]);
  for (let i = 0; i < 5; i++) {
    const jx = sx0 + 6 + i * 14;
    Rc(L, jx, 74, 8, 10, [[150, 90, 60], [110, 130, 90], [180, 160, 110], [130, 100, 140], [160, 120, 80]][i]);
    Rc(L, jx + 2, 72, 4, 3, [90, 70, 50]);
  }
  for (let i = 0; i < 3; i++) {
    const jx = sx0 + 10 + i * 20;
    Rc(L, jx, 100, 10, 10, [[170, 140, 90], [120, 140, 100], [150, 110, 90]][i]);
  }
  // bed (right end)
  const bx = iw - 96;
  Rc(L, bx, FLOOR - 30, 86, 8, M_wood(WDD));
  Rc(L, bx + 4, FLOOR - 24, 78, 20, (x, y) => ((x >> 3) & 1) ? [150, 70, 66] : [134, 60, 58]);
  Rc(L, bx + 4, FLOOR - 24, 78, 7, [222, 214, 196]);
  Rc(L, bx, FLOOR - 46, 6, 46, M_wood(WDD)); Rc(L, bx + 80, FLOOR - 34, 6, 34, M_wood(WDD));
  // chest (container) — left area
  const cx0 = 64;
  Rc(L, cx0, FLOOR - 20, 34, 20, (x, y) => {
    if (y === FLOOR - 20 || y === FLOOR - 1) return [74, 52, 34];
    if (y < FLOOR - 12) return ((x >> 2) & 1) ? [124, 90, 54] : [112, 82, 50];
    return ((x >> 2) & 1) ? [104, 74, 46] : [96, 68, 42];
  });
  Rc(L, cx0 + 14, FLOOR - 14, 6, 6, GLD);
  Rc(L, cx0, FLOOR - 13, 34, 3, [70, 48, 30]);
  // barrel + crate
  barrel(L, 16, FLOOR + 18, 26, 30, [128, 90, 54]);
  crate(L, iw - 40, FLOOR + 20, 24);
  // fireplace for bigger houses
  let fire = null;
  if (iw >= 340 || house.kind === 'tavern') {
    const fx = Math.floor(iw * .16);
    Rc(L, fx - 30, FLOOR - 54, 60, 54, M_stone([140, 134, 128]));
    Rc(L, fx - 22, FLOOR - 40, 44, 40, [30, 24, 22]);
    Rc(L, fx - 34, FLOOR - 58, 68, 6, M_stone([154, 148, 142]));
    Rc(L, fx - 16, FLOOR - 12, 32, 12, [40, 34, 30]);
    fire = { x: fx, y: FLOOR - 10, s: 1.4, sp: 1 };
  }
  // candles
  const candles = [];
  for (const wx of winXs) { Rc(L, wx + 44, 70, 3, 9, [220, 210, 180]); candles.push({ x: wx + 45, y: 68 }) }
  Rc(L, tx + 34, FLOOR - 34, 3, 10, [224, 216, 190]); candles.push({ x: tx + 35, y: FLOOR - 36 });
  // doorway (exit) on the left
  Rc(L, 0, 96, 34, FLOOR - 96 + 4, (x, y) => x < 6 ? [26, 20, 18] : [58, 42, 30]);
  Rc(L, 4, 100, 4, FLOOR - 100, M_wood(WDD));
  Rc(L, 6, FLOOR - 3, 26, 3, [80, 58, 38]);
  // outside light spill at doorway
  Rc(L, 6, FLOOR - 46, 24, 44, (x, y) => ((x + y) & 7) ? [170, 205, 235] : [190, 220, 245]);

  Ol(L, [40, 30, 24]);
  const containers = [
    { x: cx0 + 17, y: FLOOR - 6, id: house.id + ':chest', looted: false, name: 'сундук' },
    { x: sx0 + 36, y: 120, id: house.id + ':shelf', looted: false, name: 'полка' }
  ];
  if (house.kind === 'tavern') containers.push({ x: iw - 28, y: FLOOR + 8, id: house.id + ':barrel', looted: false, name: 'бочка' });
  const ownerPos = { x: tx + 20, y: FLOOR + 4 }; // where owner sits by day
  const bedPos = { x: bx + 40, y: FLOOR + 6 };
  const out = { L, iw, containers, fire, candles, ownerPos, bedPos, exitX: 20, id: house.id, r };
  cache.set(house.id, out);
  return out;
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
export function lootFor(kind, r) {
  const tables = {
    chest: [['bread', 1, 2], ['ale', 1, 2], ['cheese', 0, 1], ['ring', 0, 1], ['coin', 5, 30]],
    shelf: [['herb', 1, 3], ['berries', 1, 2], ['mushroom', 0, 2], ['icon', 0, 1]],
    barrel: [['ale', 1, 3], ['bread', 0, 1]],
    table: [['bread', 1, 1], ['cheese', 0, 1]]
  };
  const t = tables[kind] || tables.shelf;
  const n = 1 + Math.floor(r() * 2);
  const out = [];
  for (let i = 0; i < n; i++) {
    const e = t[Math.floor(r() * t.length)];
    const q = e[1] + Math.floor(r() * (e[2] - e[1] + 1));
    if (q > 0) out.push([e[0], q]);
  }
  return out;
}
export function blitScreen(L, offX) {
  // draw layer (screen-space coords) into fb buf
  const { buf, W, H } = require_fb();
  for (let y = Math.max(0, L.oy); y < Math.min(H, L.oy + L.h); y++) {
    for (let x = 0; x < L.w; x++) {
      const v = L.b[(y - L.oy) * L.w + x];
      if (!v) continue;
      const sx = x + offX;
      if (sx < 0 || sx >= W) continue;
      buf[y * W + sx] = v;
    }
  }
}
import * as FB from '../core/fb.js';
function require_fb() { return FB }
