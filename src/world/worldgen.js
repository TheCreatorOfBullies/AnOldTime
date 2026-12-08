// world generation: 28000px open world in 4 parallax layers + collision + spawns
import { pk, mix, dark, hs, mulb, pick, clampf } from '../core/util.js';
import { mkLayer, lp, Rc, Pg, Ci, El, Ln, Ol, Cl } from '../core/layer.js';
import { setReg, HCF, pHouse, pHouseP, pTavern, pChurch, pCastle, pTower, pGate, pWell, pMill, pStall, pTent, pSmithy, pHay, pCamp, pBridge, pCart, pBarrels, pWheel, crate, barrel, M_stone, M_wood, M_plank, M_plast, M_shing, M_thatch, M_tile, lit, ST, WD, WDD, PLC, GLD } from '../gfx/buildings.js';
import { tOak, tPine, tDead, rock, shroom, fence, tufts, bushFG, nodeVisual, grassTuft, OAKF, OAKM, OAKN, PINF, PINM, PINN } from '../gfx/props.js';

export const WW = 28000;
export const BY = 166;          // building base line
export const WMIN = 164, WMAX = 196; // walk band (feet y)
export const ROAD0 = 168, ROAD1 = 198;

export const layers = { far: null, mid: null, ground: null, fore: null };
export const world = {
  doors: [], houses: [], colliders: [], buckets: new Map(), dyns: [], glows: [],
  nodes: [], jobs: [], stalls: [], wells: [], settlements: [], fields: [],
  npcSpots: [], animals: [], corpses: [], decals: [], river: null, bird: 'swift', name: ''
};
export const SETTS = [
  { name: 'Липова', x: 1700, w: 2400, kind: 'village' },
  { name: 'Кутна', x: 13800, w: 5200, kind: 'town' },
  { name: 'Гнездо', x: 20600, w: 2000, kind: 'village' },
  { name: 'Градец', x: 26300, w: 2400, kind: 'castle' }
];
const RIVER = { x0: 7150, x1: 7270, bY0: 164, bY1: 182 };

function biomeAt(x) {
  if (x < 3600) return 'fields';
  if (x < 7150) return 'forest';
  if (x < 11500) return 'hills';
  if (x < 17600) return 'townland';
  if (x < 21600) return 'fields';
  if (x < 25200) return 'forest';
  return 'highland';
}
function settAt(x) {
  for (const s of SETTS) if (x > s.x - s.w / 2 - 200 && x < s.x + s.w / 2 + 200) return s;
  return null;
}
export function nearSettlement(x) { return settAt(x) }
function inTown(x) { const s = settAt(x); return s && s.kind === 'town' }

/* ---------------- collision ---------------- */
function addColl(x, y, w, h, tag) {
  const c = { x, y, w, h, tag };
  world.colliders.push(c);
  const b0 = Math.floor(x / 160), b1 = Math.floor((x + w) / 160);
  for (let b = b0; b <= b1; b++) {
    if (!world.buckets.has(b)) world.buckets.set(b, []);
    world.buckets.get(b).push(c);
  }
}
export function blocked(x, y, r) {
  if (x < 30 || x > WW - 30) return true;
  if (y < WMIN - 6 || y > WMAX + 6) return true;
  // river (cross only on bridge)
  if (world.river && x > world.river.x0 - r && x < world.river.x1 + r) {
    if (!(y > world.river.bY0 - 4 && y < world.river.bY1 + 4)) return true;
  }
  const b = Math.floor(x / 160);
  const list = world.buckets.get(b);
  if (list) for (const c of list) {
    if (x + r > c.x && x - r < c.x + c.w && y > c.y && y - r < c.y + c.h) return true;
  }
  return false;
}
export function collRects(x, r0) {
  const out = [];
  const b = Math.floor(x / 160);
  for (let k = b - 1; k <= b + 1; k++) { const l = world.buckets.get(k); if (l) out.push(...l) }
  return out;
}
/* line of sight between two points (blocked by building rects) */
export function los(x0, y0, x1, y1) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14);
  for (let i = 1; i < steps; i++) {
    const t = i / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    const list = world.buckets.get(Math.floor(x / 160));
    if (list) for (const c of list) {
      if (c.tag === 'tree' || c.tag === 'fence' || c.tag === 'low') continue;
      if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) return false;
    }
  }
  return true;
}

/* ---------------- ground ---------------- */
const GRASS = {
  fields: [[124, 194, 84], [96, 158, 68], [72, 118, 58]],
  forest: [[64, 122, 62], [46, 98, 50], [34, 76, 42]],
  hills: [[120, 168, 92], [94, 140, 72], [74, 110, 56]],
  townland: [[116, 186, 80], [92, 154, 66], [74, 122, 56]],
  highland: [[110, 150, 90], [88, 128, 72], [70, 104, 58]]
};
function fillGround(L) {
  const r = mulb(9137);
  for (let x = 0; x < WW; x++) {
    const bio = biomeAt(x), pal = GRASS[bio];
    const s = settAt(x);
    // base grass rows 164..200 (transparent above)
    for (let y = 164; y < 200; y++) {
      const d = y - 164;
      let c;
      if (d < 4) c = mix([58, 110, 50], pal[2], hs(x >> 1, 7) * .6);
      else {
        const band = hs(x >> 2, y >> 2);
        c = band < .12 ? pal[2] : band > .88 ? mix(pal[1], [255, 255, 255], .12) : pal[1];
        if (((x + y) & 7) === 0) c = dark(c, .1);
      }
      // field crop rows (outside road, in field biomes near farms)
      lp(L, x, y, pk(c));
    }
    // road 170..198
    const wig = Math.round(Math.sin(x * .004) * 2);
    const rr0 = ROAD0 + wig, rr1 = ROAD1;
    for (let y = rr0; y < rr1; y++) {
      const t = (y - rr0) / (rr1 - rr0);
      let c;
      if (t < .06) c = [146, 122, 84];                 // verge edge
      else {
        const n = hs(x >> 1, y >> 1);
        c = n < .1 ? [172, 146, 104] : n > .9 ? [196, 172, 126] : [186, 160, 114];
        // wheel ruts
        if (Math.abs(t - .35) < .07 || Math.abs(t - .68) < .06) c = dark(c, .14);
        if (((x * 7 + y * 3) % 29) === 0) c = [150, 148, 144]; // pebbles
      }
      lp(L, x, y, pk(c));
    }
    // river
    if (world.river && x >= world.river.x0 && x <= world.river.x1) {
      for (let y = 150; y < 200; y++) {
        const w = y > 174 ? [10, 92, 170] : [14, 120, 200];
        let c = w;
        if (((x * 5 + y * 11) % 17) === 0) c = [205, 234, 255];
        lp(L, x, y, pk(c));
      }
    }
    // bridge deck
    if (world.river && x >= world.river.x0 - 14 && x <= world.river.x1 + 14) {
      for (let y = world.river.bY0; y <= world.river.bY1; y++) {
        const edge = y === world.river.bY0 || y === world.river.bY1;
        let c = edge ? WDD : (((x >> 2) & 1) ? [128, 90, 54] : [112, 78, 46]);
        if ((x & 7) === 0) c = dark(c, .18);
        lp(L, x, y, pk(c));
      }
    }
  }
  // road pebbles & tufts scattered
  for (let i = 0; i < 3000; i++) {
    const x = Math.floor(r() * WW);
    if (world.river && x > world.river.x0 - 20 && x < world.river.x1 + 20) continue;
    const y = 165 + Math.floor(r() * 5);
    grassTuft(L, x, y, [70, 150, 56]);
  }
  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(r() * WW);
    if (world.river && x > world.river.x0 - 20 && x < world.river.x1 + 20) continue;
    const y = 166 + Math.floor(r() * 4);
    const k = Math.floor(r() * 3);
    lp(L, x, y - 3, pk(k === 0 ? [250, 240, 120] : k === 1 ? [240, 110, 140] : [250, 250, 250]));
    lp(L, x, y - 2, pk([70, 150, 56]));
  }
}

/* ---------------- far layer ---------------- */
function fillFar(L, seed) {
  const r = mulb(seed * 7 + 3);
  // rolling hills profile per biome
  for (let x = 0; x < WW; x++) {
    const bio = biomeAt(x);
    const base = bio === 'highland' ? 96 : bio === 'forest' ? 118 : bio === 'hills' ? 104 : 116;
    const amp = bio === 'highland' ? 46 : bio === 'hills' ? 34 : 22;
    let h = base
      + Math.sin(x * .0016 + 1) * amp * .5
      + Math.sin(x * .0007 + 4) * amp * .4
      + Math.sin(x * .005 + 2) * amp * .16;
    h = Math.floor(h);
    const col = bio === 'forest' ? [44, 84, 74] : bio === 'highland' ? [96, 104, 124] : [78, 116, 96];
    for (let y = h; y < 172; y++) {
      const d = y - h;
      let c = d < 2 ? mix(col, [255, 255, 255], .18) : d < 14 ? col : dark(col, .18);
      if (((x * 3 + y * 5) % 23) === 0) c = dark(c, .12);
      lp(L, x, y, pk(c));
    }
    // snow caps on highland
    if (bio === 'highland' && h < 120) for (let y = h; y < h + 8; y++) lp(L, x, y, pk(y > h + 5 ? [226, 232, 244] : [244, 248, 254]));
  }
  // far tree line on hills
  for (let i = 0; i < 700; i++) {
    const x = Math.floor(r() * WW);
    const bio = biomeAt(x);
    const y = Math.floor(110 + Math.sin(x * .0016 + 1) * 12 + hs(x, 5) * 20);
    if (bio === 'forest' || bio === 'highland') tPine(L, x, y + 8, .8 + r() * .7, PINF);
    else if (r() < .5) tOak(L, x, y + 6, .5 + r() * .4, OAKF);
  }
  // distant landmarks
  for (const s of SETTS) {
    const x = s.x;
    if (s.kind === 'town') { miniChurchFar(L, x - 400, 118, 1.4); miniHousesFar(L, x + 300, 124, r, 5); }
    else if (s.kind === 'castle') { farCastle(L, x, 116, 1.6, [158, 158, 178], [132, 78, 88]) }
    else { miniHousesFar(L, x, 126, r, 4); if (r() < .6) miniChurchFar(L, x + 340, 124, 1) }
  }
}
function miniHouseFar(L, x, by, w, h, wall, roof) {
  Rc(L, x - w / 2, by - h, w, h, (px_) => px_ > x + w * .2 ? dark(wall, .15) : wall);
  Pg(L, [[x - w / 2 - 1.5, by - h], [x, by - h - h * .85], [x + w / 2 + 1.5, by - h]], (px_) => px_ > x ? dark(roof, .15) : roof);
}
function miniHousesFar(L, x, by, r, n) {
  for (let i = 0; i < n; i++) miniHouseFar(L, x + (r() - .5) * 400, by + Math.floor(r() * 8), 16 + r() * 12, 10 + r() * 6, [216, 204, 180], r() < .5 ? [160, 70, 54] : [176, 146, 84]);
}
function miniChurchFar(L, x, by, s) {
  Rc(L, x - 14 * s, by - 16 * s, 26 * s, 16 * s, (px_) => px_ > x + 4 * s ? dark([210, 200, 180], .15) : [210, 200, 180]);
  Pg(L, [[x - 16 * s, by - 16 * s], [x - 2 * s, by - 27 * s], [x + 12 * s, by - 16 * s]], [140, 60, 48]);
  Rc(L, x + 10 * s, by - 38 * s, 9 * s, 38 * s, (px_) => px_ > x + 14 * s ? dark([210, 200, 180], .15) : [210, 200, 180]);
  Pg(L, [[x + 8 * s, by - 38 * s], [x + 14.5 * s, by - 56 * s], [x + 21 * s, by - 38 * s]], dark([140, 60, 48], .1));
}
function farCastle(L, x, by, s, col, roofc) {
  const wc = (px_) => px_ > x + 4 * s ? dark(col, .12) : col;
  Rc(L, x - 24 * s, by - 12 * s, 48 * s, 12 * s, wc);
  for (let i = 0; i < 48; i += 6) Rc(L, x + (-24 + i) * s, by - 15 * s, 3 * s, 3 * s, wc);
  for (const t of [[0, 12, 34], [-17, 8, 24], [17, 8, 24], [-29, 6, 18], [29, 6, 18]]) {
    const dx = t[0], w = t[1], h = t[2];
    Rc(L, x + (dx - w / 2) * s, by - h * s, w * s, h * s, wc);
    Pg(L, [[x + (dx - w / 2 - 1) * s, by - h * s], [x + dx * s, by - (h + w * 1.1) * s], [x + (dx + w / 2 + 1) * s, by - h * s]], (px_) => px_ > x + dx * s ? dark(roofc, .18) : roofc);
  }
}

/* ---------------- mid layer: settlements & landmarks ---------------- */
function genSettlement(L, s, seed) {
  const r = mulb(seed * 31 + s.x);
  const x0 = s.x - s.w / 2, x1 = s.x + s.w / 2;
  if (s.kind === 'village') {
    // houses along road
    let x = x0 + 120;
    let hid = 0;
    while (x < x1 - 120) {
      const v = Math.floor(r() * 4);
      const w = v === 0 ? 92 : v === 1 ? 86 : v === 2 ? 80 : 76;
      const id = s.name + '#' + (hid++);
      const info = pHouseP(L, v, x, BY, id);
      world.houses.push({ id, x, y: BY, w, kind: 'house', cf: v, sett: s.name });
      // garden fence
      if (r() < .6) { fence(L, x + w / 2 + 30, BY + 4, 3 + Math.floor(r() * 3)); addColl(x + w / 2 + 28, BY - 12, 60, 14, 'fence') }
      x += w / 2 + 90 + Math.floor(r() * 90);
    }
    if (r() < .8) { pWell(L, Math.floor(r() * 2), s.x + (r() - .5) * 300, BY); }
    pCart(L, Math.floor(r() * 3), x0 + 300 + r() * 200, BY);
    pHay(L, Math.floor(r() * 3), x1 - 260, BY);
    pBarrels(L, Math.floor(r() * 3), x0 + 500, BY);
    // big trees
    for (let i = 0; i < 7; i++) {
      const tx = x0 + r() * s.w;
      if (settGapOk(tx, s)) { tOak(L, tx, BY + 2, 1.6 + r() * .8, OAKN); addColl(tx - 6, BY - 14, 12, 16, 'tree') }
    }
    // field job nearby
    const fx = x0 - 500;
    addField(L, fx, s, r);
  } else if (s.kind === 'town') {
    // gates at both ends
    pGate(L, 0, x0 + 60, BY);
    pGate(L, 2, x1 - 60, BY);
    // main street buildings
    let x = x0 + 260;
    let hid = 0;
    const slots = [];
    while (x < x1 - 260) {
      slots.push(x);
      x += 150 + Math.floor(r() * 70);
    }
    // special buildings first
    const tX = s.x - 900;
    pTavern(L, 0, tX, BY, s.name + '#tav');
    world.houses.push({ id: s.name + '#tav', x: tX, y: BY, w: 118, kind: 'tavern', cf: 4, sett: s.name });
    const sX = s.x + 250;
    pSmithy(L, 0, sX, BY);
    world.jobs.push({ kind: 'smith', x: sX + 4, y: BY - 4, name: 'Кузнец' });
    const cX = s.x + 950;
    pChurch(L, 1, cX, BY);
    // market square stalls
    for (let i = 0; i < 3; i++) {
      const mx = s.x - 250 + i * 260;
      pStall(L, i, mx, BY);
      addColl(mx - 56, BY - 30, 112, 30, 'stall');
    }
    pWell(L, 2, s.x - 640, BY);
    pCart(L, 1, s.x + 560, BY);
    pBarrels(L, 0, s.x - 460, BY);
    pTent(L, 0, s.x + 700, BY);
    pHay(L, 1, s.x - 1150, BY);
    // houses on free slots
    for (const sx of slots) {
      if (Math.abs(sx - tX) < 200 || Math.abs(sx - sX) < 240 || Math.abs(sx - cX) < 240 || Math.abs(sx - (s.x - 640)) < 120) continue;
      if (sx > s.x - 450 && sx < s.x + 450) continue; // market square clear
      const v = Math.floor(r() * 7);
      const w = 76 + Math.floor(r() * 30);
      const id = s.name + '#' + (hid++);
      pHouse(L, HCF[v], sx, BY, w, id);
      world.houses.push({ id, x: sx, y: BY, w, kind: 'house', cf: v, sett: s.name });
    }
    // towers near gates
    pTower(L, 2, x0 + 260, BY);
    pTower(L, 1, x1 - 260, BY);
    // guards patrol spots
    world.npcSpots.push({ role: 'guard', sett: s.name, x0: x0 + 140, x1: x1 - 140, home: s.x });
    world.npcSpots.push({ role: 'guard', sett: s.name, x0: x0 + 300, x1: x1 - 300, home: s.x });
    world.npcSpots.push({ role: 'guard', sett: s.name, x0: s.x - 700, x1: s.x + 700, home: s.x });
    // town field outside
    addField(L, x1 + 420, s, r);
  } else if (s.kind === 'castle') {
    pCastle(L, 0, s.x, BY);
    pTent(L, 1, s.x - 700, BY);
    pCamp(L, 0, s.x + 620, BY);
    world.npcSpots.push({ role: 'guard', sett: s.name, x0: s.x - 500, x1: s.x + 500, home: s.x });
    world.npcSpots.push({ role: 'guard', sett: s.name, x0: s.x - 400, x1: s.x + 400, home: s.x });
    // village houses before castle
    let x = s.x - 1100, hid = 0;
    while (x < s.x - 500) {
      const v = Math.floor(r() * 4);
      const w = 76 + Math.floor(r() * 16);
      const id = s.name + '#' + (hid++);
      pHouseP(L, v, x, BY, id);
      world.houses.push({ id, x, y: BY, w, kind: 'house', cf: v, sett: s.name });
      x += w / 2 + 80 + Math.floor(r() * 60);
    }
    pWell(L, 0, s.x - 800, BY);
  }
}
function myBridge(L) {
  const r0 = world.river.x0 - 16, r1 = world.river.x1 + 16;
  // side rails
  for (const ry of [162, 158]) {
    for (let x = r0; x <= r1; x++) {
      let c = (x & 7) === 0 ? [84, 58, 38] : [120, 86, 52];
      if (ry === 158 && (x & 15) < 3) c = [70, 48, 30];
      lp(L, x, ry, pk(c));
    }
  }
  for (let x = r0; x <= r1; x += 16) { Rc(L, x, 156, 3, 12, [74, 50, 32]); Rc(L, x, 155, 5, 2, [96, 68, 44]) }
  // under-deck piles
  for (let x = r0 + 8; x <= r1 - 8; x += 34) Rc(L, x, 182, 4, 18, [66, 46, 30]);
}
function settGapOk(x, s) {
  return !settAt(x) || true
}
function addField(L, fx, s, r) {
  // fenced crop field behind the road
  const fw = 460;
  for (let x = fx; x < fx + fw; x++) {
    for (let y = 146; y < 164; y++) {
      const row = ((y - 146) % 4) === 0;
      const crop = row ? [92, 130, 54] : [116, 158, 66];
      const c = hs(x >> 1, y) < .12 ? dark(crop, .14) : crop;
      lp(L, x, y, pk(c));
    }
  }
  fence(L, fx - 6, 166, Math.floor(fw / 9), [120, 88, 56]);
  addColl(fx - 6, 152, fw + 14, 14, 'fence');
  world.fields.push({ x: fx + fw / 2, y: 166, w: fw, sett: s.name });
  world.jobs.push({ kind: 'farm', x: fx + fw / 2, y: 170, name: 'Поле', field: { x: fx, w: fw } });
}
function genWild(L, seed) {
  const r = mulb(seed * 17 + 5);
  for (let i = 0; i < 900; i++) {
    const x = Math.floor(r() * WW);
    const bio = biomeAt(x);
    const s = settAt(x);
    if (s) continue;
    if (world.river && x > world.river.x0 - 60 && x < world.river.x1 + 60) continue;
    if (Math.abs(x - 1700) < 1500 || Math.abs(x - 13800) < 2900 || Math.abs(x - 20600) < 1300 || Math.abs(x - 26300) < 1500) continue;
    const y = BY + 2;
    const k = r();
    if (bio === 'forest') {
      if (k < .55) { tPine(L, x, y, 1.6 + r() * 1.6, r() < .5 ? PINM : PINN); addColl(x - 6, y - 16, 12, 18, 'tree') }
      else if (k < .8) { tOak(L, x, y, 1.4 + r() * 1.2, OAKM); addColl(x - 6, y - 16, 12, 18, 'tree') }
      else if (k < .86) { tDead(L, x, y, 1.2 + r(), [60, 50, 46], x); addColl(x - 4, y - 12, 8, 14, 'tree') }
      else if (k < .93) rock(L, x, y + 2, 6 + r() * 6, [110, 108, 104]) && addColl(x - 8, y - 8, 16, 10, 'low');
      else shroom(L, x, y + 2, 1.6);
    } else if (bio === 'fields') {
      if (k < .3) { tOak(L, x, y, 1.6 + r() * 1.4, OAKN); addColl(x - 6, y - 16, 12, 18, 'tree') }
      else if (k < .4) rock(L, x, y + 2, 5 + r() * 4, [124, 120, 116]);
    } else if (bio === 'hills' || bio === 'highland') {
      if (k < .3) { tPine(L, x, y, 1.4 + r() * 1.4, PINM); addColl(x - 6, y - 16, 12, 18, 'tree') }
      else if (k < .55) { rock(L, x, y + 2, 7 + r() * 8, [124, 120, 116]); addColl(x - 10, y - 10, 20, 12, 'low') }
      else if (k < .62) tDead(L, x, y, 1 + r(), [58, 52, 50], x);
    } else {
      if (k < .35) { tOak(L, x, y, 1.2 + r(), OAKM); addColl(x - 6, y - 16, 12, 18, 'tree') }
    }
  }
  // roadside landmarks
  pMill(L, 1, 9600, BY);
  pCamp(L, 1, 5400, BY);
  pCamp(L, 0, 18700, BY);
  pTent(L, 2, 23200, BY);
  pTower(L, 0, 11200, BY);
  myBridge(L);
  world.river = { x0: RIVER.x0, x1: RIVER.x1, bY0: RIVER.bY0, bY1: RIVER.bY1 };
  // woodcutter job in forest
  world.jobs.push({ kind: 'wood', x: 5800, y: 172, name: 'Дровяной участок' });
  world.jobs.push({ kind: 'wood', x: 23000, y: 172, name: 'Дровяной участок' });
  // herbarium job
  world.jobs.push({ kind: 'herb', x: 10400, y: 172, name: 'Сбор трав' });
  world.jobs.push({ kind: 'herb', x: 19200, y: 172, name: 'Сбор трав' });
}
function genFore(L, seed) {
  const r = mulb(seed * 23 + 9);
  for (let x = -20; x < WW + 20; x += 7) {
    const bio = biomeAt(x);
    const density = bio === 'forest' ? .9 : bio === 'fields' ? .35 : .5;
    if (r() < density) {
      const y = 186 + Math.floor(r() * 14);
      const col = bio === 'forest' ? [22, 56, 36] : bio === 'highland' ? [40, 70, 56] : [26, 66, 42];
      bushFG(L, x, y, 7 + r() * 9, x * 7 + 13, col);
    }
    if (r() < .5) {
      const y = 178 + Math.floor(r() * 6);
      for (let k = 0; k < 3; k++) {
        const h = 3 + Math.floor(hs(x + k, 9) * 5);
        for (let j = 0; j < h; j++) lp(L, x + k - 1, y - j, pk((k === 1) ? [46, 108, 50] : [32, 84, 42]));
      }
    }
  }
}
function genNodes(seed) {
  const r = mulb(seed * 41 + 11);
  let id = 0;
  const place = (type, x, n, span) => {
    for (let i = 0; i < n; i++) {
      const nx = Math.floor(x + (r() - .5) * span);
      if (nx < 60 || nx > WW - 60) continue;
      if (world.river && nx > world.river.x0 - 30 && nx < world.river.x1 + 30) continue;
      const ny = 172 + Math.floor(r() * 20); world.nodes.push({ id: id++, type, x: nx, y: ny, gy: ny, taken: 0, seed: Math.floor(r() * 1e9) });
    }
  };
  place('berry', 2000, 26, 3000);
  place('berry', 19800, 22, 2400);
  place('herb', 10200, 30, 2600);
  place('herb', 18800, 24, 2400);
  place('herb', 4800, 18, 2200);
  place('mushroom', 5400, 30, 3000);
  place('mushroom', 23200, 28, 3000);
  place('log', 5000, 22, 3600);
  place('log', 22600, 20, 3400);
  place('log', 9800, 14, 2200);
  place('flower', 1500, 20, 2400);
  place('flower', 20400, 18, 2200);
  place('ore', 10600, 10, 1800);
  place('ore', 26600, 10, 1600);
}
function genAnimals(seed) {
  const r = mulb(seed * 59 + 3);
  const add = (kind, x0, x1, n) => {
    for (let i = 0; i < n; i++) world.animals.push({
      kind, x: x0 + r() * (x1 - x0), y: WMIN + 4 + r() * (WMAX - WMIN - 8),
      dir: r() < .5 ? -1 : 1, t: r() * 10, state: 'wander', hp: kind === 'deer' ? 30 : kind === 'wolf' ? 26 : 8, seed: Math.floor(r() * 1e9)
    });
  };
  add('hare', 400, 3400, 14);
  add('hare', 17800, 21400, 12);
  add('deer', 3800, 7000, 8);
  add('deer', 21800, 25000, 8);
  add('wolf', 4200, 6900, 5);
  add('wolf', 22000, 24800, 5);
}

/* ---------------- NPC schedules ---------------- */
const M_NAMES = ['Ян', 'Вацлав', 'Мартин', 'Стейпан', 'Карел', 'Богдан', 'Иржи', 'Войтех', 'Любош', 'Пётр', 'Микулаш', 'Ондржей', 'Томаш', 'Завиш', 'Кунеш', 'Бенеш'];
const F_NAMES = ['Марженка', 'Анежка', 'Гана', 'Божена', 'Маруся', 'Ева', 'Клара', 'Дорота', 'Влада', 'Славка', 'Ружена', 'Милада'];
const SUR = ['Ковал', 'Млынек', 'Коприва', 'Гора', 'Веселый', 'Чёрный', 'Длинный', 'Малый', 'Сильный', 'Коса', 'Гнездо', 'Брадвич'];
function genNPCs(seed) {
  const r = mulb(seed * 67 + 7);
  const names = new Set();
  const nm = (fem) => {
    let n;
    do { n = (fem ? pick(F_NAMES) : pick(M_NAMES)) + ' ' + pick(SUR) } while (names.has(n));
    names.add(n); return n;
  };
  // villagers per settlement
  for (const s of SETTS) {
    const homes = world.houses.filter(h => h.sett === s.name && h.kind === 'house');
    const count = s.kind === 'town' ? 22 : s.kind === 'castle' ? 8 : 12;
    for (let i = 0; i < count; i++) {
      const fem = r() < .45;
      const home = homes.length ? homes[Math.floor(r() * homes.length)] : null;
      const jobKinds = s.kind === 'town' ? ['market', 'market', 'smith', 'tavern', 'field', 'idle'] : ['field', 'field', 'wood', 'idle', 'garden'];
      world.npcSpots.push({
        role: 'villager', fem, name: nm(fem), sett: s.name,
        home: home ? { x: home.x, y: BY, id: home.id } : { x: s.x + (r() - .5) * s.w, y: BY },
        jobKind: jobKinds[Math.floor(r() * jobKinds.length)],
        jobX: s.x + (r() - .5) * s.w * .8,
        wage: 0, seed: Math.floor(r() * 1e9)
      });
    }
  }
  // forest woodcutters / lone folk
  world.npcSpots.push({ role: 'villager', fem: false, name: 'Стейпан Лесной', sett: '', home: { x: 5600, y: BY }, jobKind: 'wood', jobX: 5800, seed: 1 });
  world.npcSpots.push({ role: 'villager', fem: true, name: 'Гана Травница', sett: '', home: { x: 10500, y: BY }, jobKind: 'herb', jobX: 10400, seed: 2 });
}

/* ---------------- main ---------------- */
export function generate(seed) {
  // reset
  for (const k in layers) layers[k] = null;
  Object.assign(world, { doors: [], houses: [], colliders: [], buckets: new Map(), dyns: [], glows: [], nodes: [], jobs: [], stalls: [], wells: [], settlements: SETTS.slice(), fields: [], npcSpots: [], animals: [], corpses: [], decals: [], river: null, bird: 'swift' });

  layers.far = mkLayer(0, 40, WW, 132);
  layers.mid = mkLayer(0, -24, WW, 198);
  layers.ground = mkLayer(0, 164, WW, 36);
  layers.fore = mkLayer(0, 158, WW, 42);

  // river must exist before ground fill
  world.river = { x0: RIVER.x0, x1: RIVER.x1, bY0: RIVER.bY0, bY1: RIVER.bY1 };

  fillGround(layers.ground);
  fillFar(layers.far, seed);

  // mid: REG-driven drawing
  const regBuf = [];
  setReg(regBuf);
  genSettlement(layers.mid, SETTS[0], seed);
  genSettlement(layers.mid, SETTS[1], seed);
  genSettlement(layers.mid, SETTS[2], seed);
  genSettlement(layers.mid, SETTS[3], seed);
  genWild(layers.mid, seed);
  setReg(null);
  // split reg buffer
  for (const e of regBuf) {
    if (e.t === 'coll') addColl(e.x, e.y, e.w, e.h, 'building');
    else if (e.t === 'door' && e.id) world.doors.push(e);
    else if (e.t === 'glow') world.glows.push(e);
    else if (e.t === 'well') world.wells.push(e);
    else if (e.t === 'job') world.jobs.push(e);
    else if (e.t === 'stall') world.stalls.push(e);
    else world.dyns.push(e);
  }
  genFore(layers.fore, seed);
  genNodes(seed);
  genAnimals(seed);
  genNPCs(seed);
  world.bird = 'swift';
  world.name = 'Богемия, год 1403';
}
