// actor rendering: skeleton, outfits, hair, faces, weapons  (ported & adapted from Pixel Man lib)
import { D, sin, cos, pk, mix, dark, lite, OL, pick, rnd, wpick, clampf, lerpO, SKINS, HAIRC, UNDS, BUILDS, FBUILDS, BW, mulb, hs } from '../core/util.js';
import { W, H, buf, M, CL, TM, HM, px, put, gBegin, gEnd, cap, circle, lshape, sd, dline, tline, sline, ddot } from '../core/fb.js';

/* ---------- skeletal constants ---------- */
export const LAB = 14, LCH = 22, UA = 19, FAL = 16.5, TH = 29, SH = 28;

/* ---------- outfit palettes ---------- */
const TUN = [[205, 190, 150], [168, 130, 84], [124, 142, 86], [150, 72, 56], [86, 112, 150], [190, 150, 70], [120, 96, 80], [158, 158, 142]];
const TRS = [[110, 84, 60], [84, 92, 64], [96, 96, 92], [130, 104, 70], [70, 70, 86], [140, 120, 90]];
const VEST = [[96, 62, 40], [78, 96, 62], [120, 58, 48], [64, 78, 110]];
const DRESS = [[150, 72, 56], [86, 112, 150], [124, 142, 86], [170, 120, 70], [130, 90, 120], [100, 130, 120], [190, 150, 70], [140, 100, 90]];
const APRON = [[232, 226, 208], [210, 196, 160], [190, 170, 140]];
const SHOEC = [[84, 56, 38], [60, 42, 32], [110, 78, 50]];
const BELTC = [[74, 48, 32], [190, 162, 110], [60, 60, 64]];
const CAPC = [[110, 84, 60], [84, 92, 64], [150, 72, 56], [86, 112, 150], [96, 96, 92]];
const KERC = [[232, 226, 206], [150, 72, 56], [86, 112, 150], [190, 150, 70], [124, 142, 86], [130, 90, 120]];
const STEELS = [[186, 194, 206], [170, 180, 196], [196, 198, 204], [158, 168, 180]];
const MAILS = [[132, 140, 152], [120, 128, 142], [146, 150, 156]];
const SURC = [[168, 40, 44], [44, 80, 160], [40, 110, 70], [44, 44, 52], [232, 228, 214], [206, 152, 44], [120, 52, 140]];
const GAMB = [[200, 172, 124], [178, 150, 108], [154, 128, 98], [140, 142, 118]];
const PLUMES = [[200, 40, 44], [240, 240, 236], [44, 80, 160], [230, 180, 40], [40, 40, 46]];
const LEATH = [[84, 56, 38], [60, 42, 32], [110, 78, 50]];
const ARCT = [[96, 120, 72], [120, 100, 70], [84, 104, 84], [130, 112, 86], [104, 88, 70]];
const ARV = [[84, 56, 38], [70, 50, 36], [100, 72, 46]];
const FURS = [[120, 92, 64], [96, 80, 66], [150, 128, 96], [84, 70, 60], [170, 150, 120], [110, 76, 52]];
/* weapons: L length, pk draw-pusher, sh scabbard length */
export const WTS = [{ L: 38.5, pk: 1, sh: 37 }, { L: 15, pk: .38, sh: 14 }, { L: 28, pk: .6, sh: 0 }];

/* ---------- textures ---------- */
function txt(c, x, y, t) {
  if (!t) return c;
  if (t === 1) return ((x + y) & 1) ? c : dark(c, .17);
  if (t === 2) { const q = (((x * 2 - y) % 9) + 9) % 9; return q === 0 ? mix(c, [255, 255, 255], .5) : q === 1 ? mix(c, [255, 255, 255], .2) : c }
  if (t === 4) { const n = (x * 5 + y * 11 + ((x * y) >> 1)) & 7; return n < 2 ? dark(c, .28) : n === 7 ? mix(c, [255, 255, 255], .2) : c }
  if (t === 5) {
    if (y % 6 === 0) return dark(c, .3);
    if ((x & 3) === 2 && y % 6 === 3) return mix(c, [255, 255, 255], .55);
    return ((x + y) % 9 === 0) ? mix(c, [255, 255, 255], .2) : c;
  }
  if ((y & 3) === 0) return dark(c, .22);
  if (((x + (((y >> 2) & 1) * 2)) & 3) === 0) return dark(c, .12);
  return ((y >> 2) & 1) ? mix(c, [255, 255, 255], .07) : c;
}
const tx = (c, x, y, k) => txt(c, x, y, OUT[k]);

/* ---------- current actor globals ---------- */
let A = { sk: 1, hc: 0, hs: 2, un: 0, pt: 0, bd: 1, ch: 0, fem: 0, beard: 0 };
let OUT = {}, BS = BUILDS, PP = null;
let SK = SKINS[1], SKF = SK, HC = HAIRC[0], BAND = [196, 196, 204];
export function getOutfit() { return OUT }
export function setActor(a) {
  A = a.app; OUT = a.outfit; BS = A.fem ? FBUILDS : BUILDS;
  SK = SKINS[A.sk] || SKINS[1]; SKF = dark(SK, .17); HC = HAIRC[A.hc] || HAIRC[0];
  const uc = UNDS[A.un] || UNDS[0];
  BAND = (uc[0] + uc[1] + uc[2] < 210) ? [196, 196, 204] : dark(uc, .4);
}

/* ---------- outfit generation ---------- */
function baseOut(app) {
  return { wt: 0, hat: 0, apron: false, patch: false, cuff: false, kc: true, belt: true, slv: 0, fl: .5, cv: 1, beard: 0 };
}
export function rollOutfit(app, k) {
  const O = baseOut(app);
  const man = !app.fem;
  if (app.ch === 0) { O.beard = app.beard || 0; return O }
  if (app.ch === 3) return rollKnight(O, k | 0);
  if (app.ch === 4) return rollArcher(O, k | 0);
  if (app.ch === 5) return rollMerc(O, k | 0);
  if (man) {
    O.tc = pick(TUN); O.sc = O.tc; O.pc = pick(TRS);
    O.vc = Math.random() < .35 ? pick(VEST) : null;
    O.sl = pick([.5, .75, .95]); O.fl = .5;
    O.cv = pick([1, 1, .6, .6, .02]); O.kc = true; O.cuff = true;
    O.slv = pick([0, 0, 1, 2]);
    O.shoe = pick([0, 0, 1, 2, 3]);
    O.belt = true; O.bc = pick(BELTC);
    O.patch = Math.random() < .45; O.pcol = pick(TUN);
    O.hat = pick([0, 0, 1, 2, 3]);
    O.beard = app.beard || 0;
    O.apron = false;
  } else {
    O.dc = pick(DRESS); O.sc = Math.random() < .5 ? O.dc : [232, 224, 200];
    O.sl = pick([1.5, 1.75, 1.9]); O.fl = 1.1;
    O.cv = Math.max(0, Math.min(1, O.sl - 1)); O.kc = true; O.cuff = false;
    O.slv = pick([0, 0, 1, 1, 2]);
    O.shoe = pick([0, 0, 1, 3]);
    O.belt = Math.random() < .6; O.bc = pick(BELTC);
    O.apron = Math.random() < .55; O.ac = pick(APRON);
    O.trim = Math.random() < .5 ? mix(O.dc, [240, 230, 200], .5) : null;
    O.hat = pick([0, 2, 4, 4]);
    O.beard = 0; O.patch = false;
  }
  O.shc = pick(SHOEC); O.shl = [0, .14, .5, .42][O.shoe]; O.wrapC = [214, 204, 176];
  O.bandC = pick([[120, 50, 40], [70, 50, 36], [60, 80, 60]]);
  O.dots = Math.random() < .4;
  O.hatc = O.hat === 1 ? [214, 184, 100] : O.hat === 2 ? [232, 226, 206] : O.hat === 3 ? pick(CAPC) : pick(KERC);
  return O;
}
function rollKnight(O, k) {
  O.knight = 1; O.arm = k; O.wt = 0;
  O.bc = pick(LEATH); O.steel = pick(STEELS); O.mail = pick(MAILS); O.wrapC = [214, 204, 176];
  O.beard = 0; O.dots = false; O.bandC = [120, 50, 40];
  O.shc = pick(LEATH); O.tb = 0; O.tl = 0; O.ta = 0; O.tn = 1; O.cv = 1; O.glove = null; O.closed = false; O.nohair = false; O.visor = false;
  O.plume = Math.random() < .5 ? pick(PLUMES) : null;
  O.hatc = O.plume || [200, 40, 44];
  O.emb = 0;
  if (k === 0) {
    O.tc = O.mail; O.sc = O.mail; O.pc = O.mail; O.tb = O.tl = O.ta = 1; O.sl = .52; O.shoe = pick([1, 2]); O.nkc = O.mail; O.nohair = true; O.plume = null;
  } else if (k === 1) {
    O.tc = pick(SURC); O.sc = O.mail; O.pc = O.mail; O.tl = 1; O.ta = 1; O.sl = .95; O.shoe = 2; O.nkc = O.mail; O.closed = true; O.nohair = true;
    O.emb = pick([0, 1, 1, 2]); O.embc = Math.random() < .5 ? [236, 200, 90] : mix(O.tc, [255, 255, 255], .8);
  } else if (k === 2) {
    const s = O.steel; O.tc = s; O.sc = s; O.pc = s; O.tb = O.tl = O.ta = 2; O.tn = 2; O.sl = .3; O.fl = .7; O.slv = 3; O.glove = s; O.shoe = 1; O.shc = s; O.nkc = s;
    O.visor = Math.random() < .4; O.closed = !O.visor; O.nohair = true;
  } else {
    O.tc = pick(GAMB); O.sc = O.tc; O.pc = pick(TRS); O.tb = 3; O.ta = 3; O.tn = 3; O.sl = .62; O.shoe = 2; O.nkc = O.tc; O.glove = pick(LEATH); O.plume = null;
  }
  O.shl = [0, .14, .5, .42][O.shoe];
  return O;
}
function rollArcher(O, k) {
  const tc = pick(ARCT);
  O.knight = 1; O.archer = 1; O.arm = 9; O.wt = 1;
  O.bc = pick(LEATH); O.steel = pick(STEELS); O.mail = O.steel; O.wrapC = [214, 204, 176];
  O.beard = 0; O.dots = false; O.bandC = pick([[120, 50, 40], [70, 50, 36], [60, 80, 60]]);
  O.shc = pick(LEATH); O.tb = 0; O.tl = 0; O.ta = 0; O.tn = 0; O.glove = null; O.closed = false; O.nohair = false; O.visor = false; O.plume = null; O.emb = 0;
  O.pc = pick(TRS); O.shoe = 2; O.shl = .5; O.brac = true; O.bracC = pick(LEATH);
  O.tc = tc; O.sc = tc; O.vc = null; O.nkc = tc;
  if (k === 0) { O.vc = pick(ARV); O.hat = 1; O.hatc = pick([[214, 184, 100], [170, 140, 90]]) }
  else if (k === 1) { O.tc = pick(GAMB); O.sc = O.tc; O.tb = 3; O.ta = 3; O.hat = 3; O.hatc = pick(CAPC) }
  else { O.vc = pick(ARV); O.hat = 4; O.hatc = pick([[70, 96, 60], [84, 92, 64], [96, 96, 92]]); O.dots = Math.random() < .4 }
  return O;
}
function rollMerc(O, k) {
  const fur = pick(FURS), st = pick(STEELS);
  O.knight = 1; O.merc = 1; O.arm = 3; O.wt = [1, 2, 0][k] ?? 0;
  O.fur = fur; O.tc = fur; O.sc = fur; O.pc = pick([[84, 70, 56], [70, 66, 60], [96, 82, 62]]); O.tb = 4; O.ta = 4; O.tl = 0; O.tn = 4; O.nkc = fur;
  O.steel = st; O.mail = st; O.brig = true; O.brigC = dark(st, .12); O.paul = true; O.kneeP = true; O.brac = true; O.bracC = st;
  O.shoe = 4; O.shc = pick(LEATH); O.shl = .55; O.bc = pick(LEATH); O.glove = pick(LEATH); O.wrapC = [214, 204, 176];
  O.beard = 0; O.dots = false; O.bandC = [120, 50, 40];
  O.closed = false; O.nohair = false; O.visor = false; O.plume = null; O.emb = 0;
  O.nohelm = Math.random() < .45; O.hat = O.nohelm ? 3 : 0; O.hatc = O.nohelm ? fur : [200, 40, 44];
  return O;
}
/* wearable presets for the shop / inventory */
export function outfitPreset(kind) {
  const app = { fem: 0, ch: 1, beard: 0 };
  const O = baseOut(app);
  if (kind === 'rags') { O.tc = [158, 158, 142]; O.sc = O.tc; O.pc = [110, 84, 60]; O.sl = .5; O.shoe = 0; O.shl = 0; O.hat = 0; O.slv = 0; O.patch = true; O.pcol = [120, 96, 80]; O.belt = false; }
  else if (kind === 'tunic') { O.tc = pick(TUN); O.sc = O.tc; O.pc = pick(TRS); O.sl = .75; O.shoe = 1; O.shl = .14; O.hat = pick([0, 3]); O.hatc = pick(CAPC); O.slv = 1; O.belt = true; O.bc = pick(BELTC); }
  else if (kind === 'fine') { O.tc = pick([86, 112, 150, 150, 72, 56, 124, 142, 86]); O.sc = mix(O.tc, [255, 255, 255], .3); O.pc = [70, 70, 86]; O.sl = .95; O.shoe = 2; O.shl = .5; O.hat = 1; O.hatc = [214, 184, 100]; O.slv = 2; O.cuff = true; O.belt = true; O.bc = [190, 162, 110]; }
  else if (kind === 'gambeson') { O.arm = 3; O.tc = pick(GAMB); O.sc = O.tc; O.pc = pick(TRS); O.tb = 3; O.ta = 3; O.tn = 3; O.sl = .62; O.shoe = 2; O.shl = .5; O.nkc = O.tc; O.hat = 0; }
  else if (kind === 'mail') { O.knight = 1; O.arm = 0; O.tc = pick(MAILS); O.sc = O.tc; O.pc = O.tc; O.tb = O.tl = O.ta = 1; O.sl = .52; O.shoe = 1; O.shl = .14; O.nkc = O.tc; O.nohair = true; O.hat = 0; O.wt = 0; }
  else if (kind === 'armor') { O.knight = 1; O.arm = 2; const s = pick(STEELS); O.tc = s; O.sc = s; O.pc = s; O.tb = O.tl = O.ta = 2; O.tn = 2; O.sl = .3; O.fl = .7; O.slv = 3; O.glove = s; O.shoe = 1; O.shc = s; O.nkc = s; O.nohair = true; O.closed = true; O.hat = 0; O.wt = 0; }
  O.shc = O.shc || pick(SHOEC);
  O.wrapC = [214, 204, 176]; O.bandC = [120, 50, 40]; O.dots = false;
  O.hatc = O.hatc || pick(CAPC);
  return O;
}

/* ================= POSE SYSTEM ================= */
export const KEYS = ['px', 'lift', 'ab', 'ch', 'hd', 'nsa', 'nel', 'nwr', 'nfc', 'fsa', 'fel', 'fwr', 'ffc', 'nhp', 'nkn', 'nfa', 'fhp', 'fkn', 'ffa', 'mo', 'br', 'ey', 'cs', 'fsp', 'tr', 'sd', 'gr', 'sw', 'pl', 'bw', 'bp', 'ar', 'af', 'gt'];
export const DEF = { px: 0, lift: 0, ab: 2, ch: 2, hd: 0, nsa: 6, nel: 10, nwr: 0, nfc: .3, fsa: -3, fel: 12, fwr: 0, ffc: .3, nhp: 6, nkn: 6, nfa: 0, fhp: -6, fkn: 6, ffa: 0, mo: 0, br: 0, ey: 0, cs: 1, fsp: .12, tr: 0, sd: 0, gr: 0, sw: 50, pl: 0, bw: 0, bp: 0, ar: 0, af: 0, gt: 0 };
function sole(fa) { const r = fa * D; return Math.max(2 * sin(r) + 2.5 * cos(r) + 3, -10 * sin(r) + 2.5 * cos(r) + 2) }
function kneeFor(hp, fa, hh) {
  const Y = hh - sole(fa);
  const c = Math.max(-1, Math.min(1, (Y - TH * cos(hp * D)) / SH));
  return hp + Math.acos(c) / D;
}
export function pose(o) {
  const p = Object.assign({}, DEF, o);
  if (o && o.hh != null) {
    if (o.nkn == null) p.nkn = kneeFor(p.nhp, p.nfa, o.hh);
    if (o.fkn == null) p.fkn = kneeFor(p.fhp, p.ffa, o.hh);
  }
  return p;
}
export function lerpP(a, b, u) { const r = {}; for (const k of KEYS) r[k] = a[k] + (b[k] - a[k]) * u; return r }
const EZ = { s: u => u * u * (3 - 2 * u), o: u => 1 - (1 - u) * (1 - u), i: u => u * u, l: u => u };
export function kf(frames) {
  const T = frames[frames.length - 1][0];
  return t => {
    t %= T; let i = 0;
    while (i < frames.length - 2 && t >= frames[i + 1][0]) i++;
    const a = frames[i], b = frames[i + 1];
    let u = (t - a[0]) / (b[0] - a[0]); u = Math.min(1, Math.max(0, u));
    return lerpP(a[1], b[1], EZ[b[2] || 's'](u));
  };
}
const FS = { hh: 58, fhp: 30, ffa: 0, nhp: -18, nfa: -22, ab: 8, ch: 5, hd: -8, nsa: 55, nel: 125, nwr: 10, nfc: 1, fsa: 62, fel: 118, fwr: 10, ffc: 1, br: -.5, cs: -1, px: 6 };
const F = o => pose(Object.assign({}, FS, o));
const G = F({});
export const idle = t => { const b = sin(t * 2.2); return pose({ hh: 62, nhp: 7, fhp: -5, ab: 2 + .6 * b, ch: 2 + .8 * b, hd: -1, nsa: 5 + 1.2 * b, nel: 10 + 2 * b, fsa: -3 - b, fel: 12, nfc: .3, ffc: .3 }) };
export const walk = t => {
  const f = t * Math.PI * 2 / 1.1, s = sin(f), c = cos(f), pc = Math.max(0, c), nc = Math.max(0, -c);
  return pose({ ab: 3 + sin(2 * f), ch: 2, hd: -2,
    nhp: 26 * s, nkn: 8 + 38 * Math.pow(pc, 1.2), nfa: 14 * s - 10 * pc,
    fhp: -26 * s, fkn: 8 + 38 * Math.pow(nc, 1.2), ffa: -14 * s - 10 * nc,
    nsa: -24 * s + 5, nel: 14 + 16 * nc, fsa: 24 * s + 5, fel: 14 + 16 * pc, nfc: .4, ffc: .4 });
};
export const run = t => {
  const f = t * Math.PI * 2 / .58, s = sin(f), c = cos(f), pc = Math.max(0, c), nc = Math.max(0, -c);
  return pose({ px: 2, lift: 5 * c * c, ab: 16, ch: 5 + 2 * s, hd: -12,
    nhp: 6 + 40 * s, nkn: 20 + 85 * Math.pow(pc, 1.1), nfa: 14 * s - 25 * pc,
    fhp: 6 - 40 * s, fkn: 20 + 85 * Math.pow(nc, 1.1), ffa: -14 * s - 25 * nc,
    nsa: -50 * s + 8, nel: 85 + 8 * s, nwr: 0, nfc: .85, fsa: 50 * s + 8, fel: 85 - 8 * s, ffc: .85, mo: .3, br: -.3, cs: 1 });
};
export const talkPose = t => { const b = sin(t * 5.5); return pose({ hh: 62, nhp: 6, fhp: -5, ab: 2, ch: 2, hd: -1 + b * 2, nsa: 18 + b * 8, nel: 52 + b * 10, fsa: -3, fel: 12, mo: .25 + .2 * Math.abs(sin(t * 9)), nfc: .3, ffc: .3 }) };
export const workPose = t => { const b = sin(t * 4.4); return pose({ hh: 58, nhp: 10, fhp: -8, ab: 8 + b * 4, ch: 4, hd: -6, nsa: 40 + b * 26, nel: 70 + b * 18, fsa: 10 + b * 14, fel: 40 + b * 10, nfc: .5, ffc: .4, mo: 0 }) };
export const sleepPose = t => pose({ hh: 30, nhp: 78, fhp: 66, nfa: -30, ffa: -30, ab: 40, ch: 10, hd: -30, nsa: 60, nel: 30, fsa: 66, fel: 24, nfc: .4, ffc: .4, br: .3, ey: -1, mo: .1, px: -4 });
export const deadPose = () => pose({ hh: 10, nhp: 86, fhp: 80, nfa: -60, ffa: -60, ab: 78, ch: 6, hd: -46, nsa: 30, nel: 40, fsa: 84, fel: 16, nfc: .3, ffc: .3, br: .4, ey: -1, mo: .5, px: -6, tr: 0 });
const JS = F({ fsa: 98, fel: 2, fwr: 0, ab: 14, ch: 10, hd: -14, px: 10, mo: .25, br: -1, nsa: 60, nel: 120, fhp: 32, nhp: -17 });
export const jab = kf([[0, G], [.3, F({ ab: 6, ch: 3, fsa: 56, fel: 122 })], [.42, JS, 'o'], [.6, JS], [.95, G], [1.1, G]]);
const CS = F({ nsa: 98, nel: 2, nwr: 0, ab: 12, ch: 13, hd: -16, px: 11, mo: .3, br: -1, nhp: -15, nfa: -35, fhp: 30, fsa: 55, fel: 135 });
export const cross = kf([[0, G], [.28, F({ nsa: 25, nel: 130, ab: 4, ch: 0, px: 4 }), 's'], [.38, CS, 'o'], [.55, CS], [.9, G], [1.1, G]]);
const UW = F({ hh: 50, ab: 4, ch: 2, hd: -4, nsa: 5, nel: 70, nhp: -18, fhp: 22, px: 2, br: -.6 });
const US = F({ hh: 60, ab: 6, ch: -2, hd: -2, nsa: 70, nel: 105, nhp: -8, nfa: -30, fhp: 18, px: 9, mo: .5, br: -1, fsa: 55, fel: 125 });
export const upper = kf([[0, G], [.4, UW], [.55, US, 'o'], [.75, US], [1.1, G], [1.3, G]]);
const BL = F({ hh: 55, fhp: 22, nhp: -16, nfa: -10, ab: 12, ch: 10, hd: -4, nsa: 80, nel: 100, nwr: 18, fsa: 70, fel: 110, fwr: 15, br: -.6, px: 5 });
const HITP = F({ hh: 55, fhp: 22, nhp: -16, nfa: -10, ab: 5, ch: 12, hd: 6, nsa: 86, nel: 96, nwr: 18, fsa: 76, fel: 104, fwr: 15, mo: .2, br: -.1, px: 0 });
export const block = kf([[0, BL], [.5, BL], [.58, HITP, 'o'], [.85, BL], [1.2, BL]]);
const F1 = pose({ hh: 56, nhp: 14, fhp: -12, ab: -7, ch: -3, hd: -5, nsa: 70, nel: 90, nwr: -15, nfc: 0, fsa: 60, fel: 125, fwr: -10, ffc: 0, fsp: .38, mo: 1, br: 1, ey: 1, tr: 1, px: -2 });
const F2 = pose({ hh: 56, nhp: 14, fhp: -12, ab: -4, ch: -3, hd: -3, nsa: 76, nel: 86, nwr: -15, nfc: 0, fsa: 64, fel: 122, fwr: -10, ffc: 0, fsp: .38, mo: .55, br: 1, ey: 1, tr: 1, px: -2 });
export const fear = kf([[0, F1], [.4, F2], [.8, F1]]);
const SQ = pose({ hh: 40, nhp: 72, fhp: 60, ab: 32, ch: 8, hd: -34, nsa: 62, nel: 18, fsa: 56, fel: 22, nfc: .4, ffc: .4, px: -6 });
const SQ2 = pose({ hh: 37, nhp: 74, fhp: 62, ab: 34, ch: 8, hd: -36, nsa: 64, nel: 18, fsa: 58, fel: 22, nfc: .4, ffc: .4, px: -6 });
export const crouch = kf([[0, SQ], [.9, SQ2], [1.8, SQ]]);
const S0 = pose({ hh: 62, nhp: 6, fhp: -6 });
const PREP = pose({ hh: 42, nhp: 68, fhp: 58, ab: 30, ch: 8, hd: -34, nsa: -45, nel: 10, fsa: -52, fel: 8, px: -6, br: -.3 });
const TAKE = pose({ hh: 70, nhp: -2, fhp: -8, nfa: -38, ffa: -38, ab: -3, ch: -3, hd: 2, nsa: 155, nel: 10, fsa: 160, fel: 8, mo: .5, px: -2 });
const APEX = pose({ lift: 40, nhp: 55, nkn: 95, nfa: -25, fhp: 38, fkn: 80, ffa: -30, ab: 4, ch: 2, hd: -3, nsa: 125, nel: 35, fsa: 135, fel: 30, mo: .3, px: -2 });
const LAND = pose({ hh: 44, nhp: 55, fhp: 45, ab: 26, ch: 8, hd: -28, nsa: 55, nel: 18, fsa: 50, fel: 20, mo: .15, px: -4 });
export const jump = kf([[0, S0], [.35, PREP], [.5, TAKE, 'o'], [.95, APEX, 'o'], [1.45, LAND, 'i'], [1.8, S0], [2.1, S0]]);

/* ---------- melee weapon actions ---------- */
const I0 = pose({ hh: 62, nhp: 7, fhp: -5, ab: 2, ch: 2, hd: -1, nsa: 5, nel: 10, fsa: -3, fel: 12, nfc: .3, ffc: .3 });
const SW = o => F(Object.assign({ sd: 1, pl: 40, nfc: 1, ffc: 1 }, o));
const SGd = SW({ ab: 7, ch: 4, hd: -7, nsa: 42, nel: 68, sw: 35, fsa: 22, fel: 92 });
const SGd2 = Object.assign({}, SGd, { ab: 8, ch: 5, nsa: 45, nel: 66, fsa: 25 });
const RCH = pose({ hh: 60, nhp: 9, fhp: -7, ab: 6, ch: 3, hd: -3, nsa: 25, nel: 70, fsa: -8, fel: 14, nfc: 1, ffc: .3, gr: 1, px: 1 });
const PUL = pose({ hh: 60, nhp: 11, fhp: -9, ab: 1, ch: 7, hd: -6, nsa: 25, nel: 70, fsa: -14, fel: 14, nfc: 1, ffc: .3, gr: 1, pl: 40, br: -.4, ey: -.3 });
const PUL2 = Object.assign({}, PUL, { sd: 1 });
const DRF = [[0, I0], [.35, RCH, 's'], [.6, PUL, 'o'], [.66, PUL2], [1.05, SGd, 's']];
const SHA = Object.assign({}, SGd, { gr: 1 });
const SHB = Object.assign({}, SHA, { sd: 0 });
const SHC = Object.assign({}, SHB, { pl: 0 });
const SHF = [[0, SGd], [.42, SHA, 's'], [.52, SHB], [1.0, SHC, 's'], [1.3, I0, 's']];
function swAct(mid) {
  const fr = DRF.slice(), t0 = DRF[DRF.length - 1][0];
  for (const f of mid.slice(1)) fr.push([f[0] + t0, f[1], f[2]]);
  const t1 = t0 + mid[mid.length - 1][0];
  for (const f of SHF.slice(1)) fr.push([f[0] + t1, f[1], f[2]]);
  fr.push([fr[fr.length - 1][0] + .5, I0, 'l']);
  return kf(fr);
}
export const swDraw = swAct([[0, SGd], [.7, SGd2], [1.4, SGd]]);
const TH1 = SW({ hh: 56, fhp: 34, nhp: -22, nfa: -24, ab: 12, ch: 6, hd: -12, px: 10, nsa: 84, nel: 6, nwr: -4, sw: 6, fsa: -32, fel: 30, mo: .35, br: -1, ey: -.6, tr: .35 });
const TH2 = Object.assign({}, TH1, { nsa: 94, nel: 16, sw: 26, mo: .5 });
export const swThreat = swAct([[0, SGd], [.45, TH1, 's'], [.85, TH2, 's'], [1.15, TH1, 's'], [1.55, TH2, 's'], [1.85, TH1, 's'], [2.4, SGd, 's']]);
const CWU = SW({ hh: 62, nhp: -14, fhp: 22, nfa: -18, ab: -5, ch: -4, hd: 2, px: -1, nsa: 168, nel: 22, sw: 30, fsa: 120, fel: 60, mo: .4, br: -.6 });
const CST = SW({ hh: 50, fhp: 46, nhp: -25, nfa: -30, ab: 20, ch: 10, hd: -14, px: 10, nsa: 38, nel: 22, sw: 10, fsa: -20, fel: 30, mo: .5, br: -.8 });
export const swChop = swAct([[0, SGd], [.45, CWU, 's'], [.6, CWU], [.78, CST, 'i'], [1.25, CST], [1.7, SGd, 's'], [2.15, CWU, 's'], [2.3, CWU], [2.48, CST, 'i'], [2.95, CST], [3.4, SGd, 's']]);
const DW = SW({ hh: 60, nhp: -16, fhp: 26, ab: -3, ch: -2, hd: 0, px: 0, nsa: 200, nel: 30, sw: 20, fsa: 90, fel: 50, mo: .3, br: -.5 });
const D1 = SW({ hh: 54, fhp: 42, nhp: -22, nfa: -26, ab: 16, ch: 8, hd: -12, px: 8, nsa: 20, nel: 30, sw: -10, fsa: -25, fel: 25, mo: .4, br: -.8 });
const D1b = SW({ hh: 56, fhp: 30, nhp: -20, nfa: -24, ab: 8, ch: 4, hd: -8, px: 5, nsa: -25, nel: 35, sw: -20, fsa: 40, fel: 60 });
const D2 = SW({ hh: 56, fhp: 34, nhp: -20, nfa: -24, ab: 2, ch: -2, hd: -4, px: 6, nsa: 105, nel: 50, sw: 20, fsa: 70, fel: 50, mo: .4 });
export const swDiag = swAct([[0, SGd], [.45, DW, 's'], [.55, DW], [.72, D1, 'i'], [1.0, D1], [1.3, D1b, 's'], [1.5, D2, 'i'], [1.9, D2], [2.4, SGd, 's']]);
const TW = SW({ hh: 56, fhp: 26, nhp: -22, nfa: -26, ab: 6, ch: 4, hd: -6, px: -3, nsa: -30, nel: 118, sw: 0, fsa: 75, fel: 40 });
const TT = SW({ hh: 46, fhp: 56, nhp: -24, nfa: -30, ab: 18, ch: 6, hd: -12, px: 10, nsa: 84, nel: 8, nwr: -3, sw: 3, fsa: -35, fel: 25, mo: .5, br: -.8 });
export const swThrust = swAct([[0, SGd], [.4, TW, 's'], [.7, TW], [.8, TT, 'o'], [1.2, TT], [1.65, TW, 's'], [1.9, TW], [2.0, TT, 'o'], [2.4, TT], [2.9, SGd, 's']]);
/* dagger */
const DG = SW({ hh: 56, fhp: 28, nhp: -20, nfa: -24, ab: 9, ch: 5, hd: -9, px: 6, nsa: 38, nel: 72, nwr: 0, sw: -18, fsa: 46, fel: 100, fwr: 0, mo: .2, br: -.5, ey: -.3 });
const DC = Object.assign({}, DG, { nsa: 8, nel: 112, sw: -22, ab: 4, ch: 3, px: 2, fsa: 72, fel: 92 });
const DT = SW({ hh: 50, fhp: 42, nhp: -24, nfa: -28, ab: 18, ch: 7, hd: -14, px: 11, nsa: 84, nel: 4, nwr: 0, sw: -4, fsa: -20, fel: 30, mo: .45, br: -.8 });
export const dagStab = swAct([[0, SGd], [.4, DG, 's'], [.7, DC, 's'], [.8, DT, 'o'], [1.0, DT], [1.18, DC, 's'], [1.26, DT, 'o'], [1.45, DT], [1.62, DC, 's'], [1.7, DT, 'o'], [1.95, DT], [2.4, DG, 's'], [2.9, SGd, 's']]);
const SA1 = SW({ hh: 58, fhp: 30, nhp: -18, nfa: -22, ab: 2, ch: 0, hd: -4, px: 2, nsa: 128, nel: 22, nwr: 0, sw: -5, fsa: 70, fel: 80, mo: .3 });
const SB1 = SW({ hh: 50, fhp: 46, nhp: -26, nfa: -30, ab: 18, ch: 8, hd: -14, px: 10, nsa: 22, nel: 56, nwr: 0, sw: -30, fsa: -10, fel: 40, mo: .5, br: -.7 });
const SA2 = SW({ hh: 54, fhp: 34, nhp: -22, nfa: -26, ab: 10, ch: 4, hd: -8, px: 5, nsa: -30, nel: 60, nwr: 0, sw: -35, fsa: 50, fel: 90 });
const SA3 = SW({ hh: 56, fhp: 40, nhp: -22, nfa: -26, ab: 6, ch: 0, hd: -6, px: 8, nsa: 105, nel: 30, nwr: 0, sw: 15, fsa: 20, fel: 60, mo: .4 });
export const dagSlash = swAct([[0, SGd], [.35, SA1, 's'], [.45, SB1, 'i'], [.7, SB1], [.9, SA2, 's'], [1.0, SA3, 'i'], [1.3, SA3], [1.8, SGd, 's']]);
const RW = SW({ hh: 60, nhp: -14, fhp: 22, nfa: -18, ab: -4, ch: -3, hd: 2, px: -1, nsa: 170, nel: 15, nwr: 0, sw: 175, fsa: 100, fel: 60, mo: .35 });
const RS = SW({ hh: 50, fhp: 46, nhp: -25, nfa: -30, ab: 22, ch: 10, hd: -16, px: 10, nsa: 62, nel: 30, nwr: 0, sw: 285, fsa: -20, fel: 30, mo: .5, br: -.8 });
export const dagRev = swAct([[0, SGd], [.45, RW, 's'], [.6, RW], [.74, RS, 'i'], [1.2, RS], [1.7, SGd, 's'], [2.1, RW, 's'], [2.22, RW], [2.34, RS, 'i'], [2.8, RS], [3.3, SGd, 's']]);
/* club */
const CW = SW({ hh: 64, nhp: -12, fhp: 20, nfa: -16, ab: -8, ch: -6, hd: 3, px: -3, nsa: 175, nel: 25, nwr: 0, sw: 60, fsa: 130, fel: 50, mo: .4, br: -.6 });
const SM = SW({ hh: 46, fhp: 50, nhp: -26, nfa: -30, ab: 24, ch: 12, hd: -18, px: 12, nsa: 52, nel: 40, nwr: 0, sw: -45, fsa: 30, fel: 50, mo: .6, br: -.9 });
export const clubSmash = swAct([[0, SGd], [.6, CW, 's'], [.8, CW], [.98, SM, 'i'], [1.6, SM], [2.2, SGd, 's']]);
const CL1 = SW({ hh: 52, nhp: -18, fhp: 30, nfa: -22, ab: 14, ch: 8, hd: -10, px: -6, nsa: -25, nel: 30, nwr: 0, sw: -65, fsa: 45, fel: 60, mo: .3 });
const CL2 = SW({ hh: 48, fhp: 44, nhp: -24, nfa: -28, ab: 20, ch: 10, hd: -14, px: 10, nsa: 75, nel: 35, nwr: 0, sw: -20, fsa: 20, fel: 40, mo: .5, br: -.7 });
export const clubUp = swAct([[0, SGd], [.5, CL1, 's'], [.7, CL1], [.88, CL2, 'i'], [1.4, CL2], [2.0, SGd, 's']]);
const TC1 = SW({ hh: 58, fhp: 30, nhp: -20, nfa: -22, ab: 10, ch: 5, hd: -10, px: 6, nsa: 50, nel: 70, nwr: 0, sw: 60, fsa: 70, fel: 80, ey: -.4, br: -.5 });
const TC2 = Object.assign({}, TC1, { nsa: 56, nel: 60, sw: 88, ab: 12, mo: .2 });
export const clubTap = swAct([[0, SGd], [.4, TC1], [.7, TC2, 'o'], [.9, TC1, 's'], [1.2, TC2, 'o'], [1.4, TC1, 's'], [1.7, TC2, 'o'], [1.9, TC1, 's'], [2.5, SGd, 's']]);
export const swordUp = swAct([[0, SGd], [.45, CL1, 's'], [.6, CL1], [.78, CL2, 'i'], [1.05, CL2], [1.35, CWU, 's'], [1.5, CWU], [1.68, CST, 'i'], [2.2, CST], [2.7, SGd, 's']]);
/* attack sets by weapon: 0 sword, 1 dagger, 2 club, -1 fists */
export const ATK_SETS = {
  '-1': [['Кулак: джеб', jab, .95], ['Кулак: кросс', cross, .95], ['Кулак: апперкот', upper, 1.05]],
  '0': [['Меч: рубящий сверху', swChop, 1.9], ['Меч: косые удары', swDiag, 1.7], ['Меч: выпад', swThrust, 1.7]],
  '1': [['Кинжал: быстрые уколы', dagStab, 1.5], ['Кинжал: режущие', dagSlash, 1.3], ['Кинжал: сверху вниз', dagRev, 1.8]],
  '2': [['Дубина: удар сверху', clubSmash, 1.5], ['Дубина: размах снизу', clubUp, 1.4], ['Дубина: угроза', clubTap, 1.5]]
};

/* ---------- skeleton ---------- */
export function fk(p, ox, oy) {
  const S = {};
  const a1 = p.ab * D, a2 = (p.ab + p.ch) * D, a3 = (p.ab + p.ch + p.hd) * D;
  const up1 = [sin(a1), -cos(a1)], up2 = [sin(a2), -cos(a2)];
  S.up1 = up1; S.fw1 = [cos(a1), sin(a1)]; S.up2 = up2; S.fw2 = [cos(a2), sin(a2)];
  S.hu = [sin(a3), -cos(a3)]; S.hf = [cos(a3), sin(a3)];
  S.P = [ox, oy];
  S.Wst = [ox + up1[0] * LAB, oy + up1[1] * LAB];
  S.Cm = [S.Wst[0] + up2[0] * 11, S.Wst[1] + up2[1] * 11];
  S.N = [S.Wst[0] + up2[0] * LCH, S.Wst[1] + up2[1] * LCH];
  S.Sh = [S.Wst[0] + up2[0] * LCH * .82, S.Wst[1] + up2[1] * LCH * .82];
  const na = a2 + (a3 - a2) * .4 + .22;
  S.nu = [sin(na), -cos(na)];
  S.Nt = [S.N[0] + S.nu[0] * 9.5, S.N[1] + S.nu[1] * 9.5];
  S.C = [S.Nt[0] + S.hu[0] * 8.5 + S.hf[0] * 1.5, S.Nt[1] + S.hu[1] * 8.5 + S.hf[1] * 1.5];
  for (const k of ['n', 'f']) {
    const sa = p[k + 'sa'], el = p[k + 'el'], wr = p[k + 'wr'];
    const A1 = sa * D, A2 = (sa + el) * D;
    const E = [S.Sh[0] + sin(A1) * UA, S.Sh[1] + cos(A1) * UA];
    const Wr = [E[0] + sin(A2) * FAL, E[1] + cos(A2) * FAL];
    S[k + 'a'] = { S: S.Sh, E, Wr, ang: (sa + el + wr) * D, fc: p[k + 'fc'] };
    const hp = p[k + 'hp'], kn = p[k + 'kn'], fa = p[k + 'fa'] * D;
    const Hh = [ox + .5, oy + 1.5];
    const K = [Hh[0] + sin(hp * D) * TH, Hh[1] + cos(hp * D) * TH];
    const s_ = (hp - kn) * D;
    const An = [K[0] + sin(s_) * SH, K[1] + cos(s_) * SH];
    const fd = [cos(fa), -sin(fa)], n = [sin(fa), cos(fa)];
    const heel = [An[0] - fd[0] * 2 + n[0] * 2.5, An[1] - fd[1] * 2 + n[1] * 2.5];
    const ball = [An[0] + fd[0] * 10 + n[0] * 2.5, An[1] + fd[1] * 10 + n[1] * 2.5];
    S[k + 'l'] = { H: Hh, K, A: An, fd, n, heel, ball, sd: [sin(s_), cos(s_)], bot: Math.max(heel[1] + 3, ball[1] + 2) };
  }
  S.low = Math.max(S.nl.bot, S.fl.bot) - oy;
  return S;
}
/* ---------- weapon position ---------- */
export function armed(p, ox, oy) {
  let S = fk(p, ox, oy);
  const P = S.P, up = S.up1, fw = S.fw1, WT = WTS[OUT.wt || 0], isA = A.ch === 4, B = BS[A.bd];
  const thS = (-32 + .4 * Math.max(-30, Math.min(40, p.nhp)) - .3 * p.ab) * D;
  const dS = [sin(thS), cos(thS)];
  const Bp = [P[0] + up[0] * 11 + fw[0] * 1.6, P[1] + up[1] * 11 + fw[1] * 1.6];
  const pl = p.pl * WT.pk;
  const Qs = [Bp[0] - dS[0] * pl, Bp[1] - dS[1] * pl];
  let gB = null;
  if (isA) { const o = 8 + 4.4 * B.ch; gB = [S.Wst[0] + S.up2[0] * 11 - S.fw2[0] * o, S.Wst[1] + S.up2[1] * 11 - S.fw2[1] * o] }
  if (p.gr > .001) {
    let tg = [Qs[0] - dS[0] * 4, Qs[1] - dS[1] * 4];
    if (isA && p.gt > .001) tg = [tg[0] + (gB[0] - tg[0]) * p.gt, tg[1] + (gB[1] - tg[1]) * p.gt];
    const Sh = S.Sh;
    let d = [tg[0] - Sh[0], tg[1] - Sh[1]]; const m = Math.hypot(d[0], d[1]) || 1; d = [d[0] / m, d[1] / m];
    let sa = p.nsa, el = p.nel;
    for (let it = 0; it < 3; it++) {
      const wx = tg[0] - d[0] * 3.4 - Sh[0], wy = tg[1] - d[1] * 3.4 - Sh[1];
      const r = Math.max(Math.abs(UA - FAL) + .5, Math.min(UA + FAL - .3, Math.hypot(wx, wy)));
      const ce = Math.max(-1, Math.min(1, (r * r - UA * UA - FAL * FAL) / (2 * UA * FAL)));
      const e = Math.acos(ce);
      const a1 = Math.atan2(wx, wy) - Math.atan2(FAL * sin(e), UA + FAL * ce);
      sa = a1 / D; el = e / D;
      const a2 = a1 + e + p.nwr * D; d = [sin(a2), cos(a2)];
    }
    p.nsa += (sa - p.nsa) * p.gr; p.nel += (el - p.nel) * p.gr;
    S = fk(p, ox, oy);
  }
  const a = S.na, ang = a.ang;
  const Hc = [a.Wr[0] + sin(ang) * 3.4, a.Wr[1] + cos(ang) * 3.4];
  const wrp = x => Math.atan2(sin(x), cos(x));
  const swA = p.sw + wrp((thS - ang) - p.sw * D) / D;
  const swE = p.sw + (swA - p.sw) * p.gr;
  const thH = ang + swE * D;
  const Qh = [Hc[0] + sin(thH) * 4, Hc[1] + cos(thH) * 4];
  const sdv = Math.max(0, Math.min(1, p.sd));
  const th = thS + wrp(thH - thS) * sdv;
  return { S, w: { Q: [Qs[0] + (Qh[0] - Qs[0]) * sdv, Qs[1] + (Qh[1] - Qs[1]) * sdv], th, Bp, dS, sd: sdv, pl }, bow: isA ? { gB, bm: Math.max(0, Math.min(1, p.bw)) } : null };
}

/* ---------- body parts ---------- */
function undC(x, y, dim) {
  let c = UNDS[A.un];
  if (A.pt === 1 && ((y >> 1) & 1)) c = mix(c, [255, 255, 255], .7);
  else if (A.pt === 2 && ((((x >> 1) + (y >> 1)) & 1))) c = mix(c, [255, 255, 255], .6);
  return dim ? dark(c, .2) : c;
}
function torsoFn(S) {
  const O = OUT, P = S.P, Wst = S.Wst, up = S.up1, u2 = S.up2, f2 = S.fw2;
  if (A.ch === 0) {
    const B = BS[A.bd], th = 4.2 - B.belly * .35;
    return (x, y) => {
      const sp = (x + .5 - P[0]) * up[0] + (y + .5 - P[1]) * up[1];
      return sp < th ? undC(x, y, 0) : sp < th + 1.6 ? BAND : SK;
    };
  }
  const man = !A.fem;
  const tc = man ? O.tc : O.dc, vest = man ? O.vc : null;
  const bl0 = man ? 9.2 : 11.6, edge = dark(tc, .25);
  return (x, y) => {
    const X = x + .5, Y = y + .5;
    const q = (X - Wst[0]) * u2[0] + (Y - Wst[1]) * u2[1];
    const h = q > 0 ? LAB + q : (X - P[0]) * up[0] + (Y - P[1]) * up[1];
    const fz = (X - Wst[0]) * f2[0] + (Y - Wst[1]) * f2[1];
    const nk = (man ? 35.4 : 34.6) - .85 * Math.max(0, fz);
    if (h > nk) return SK;
    if (h > nk - 1.1) return edge;
    if (O.belt && h >= bl0 && h < bl0 + 2) return O.bc;
    if (O.brig && h >= bl0 + 2 && h < nk - 6) return txt(O.brigC, x, y, 5);
    if (vest && h >= bl0 + 2) return vest;
    if (O.emb && h >= 20.5 && h < (O.emb === 1 ? 24 : 22.2)) return O.embc;
    if (O.emb === 2 && h >= 23.2 && h < 24.6) return O.embc;
    if (O.arm === 2 && h < bl0 - 1 && Math.floor(h) % 5 === 2) return dark(tc, .22);
    if (O.patch && man && h > 17 && h < 21.5 && fz > -1 && fz < 3.5) return O.pcol;
    return tx(tc, x, y, 'tb');
  };
}
export function drawTorso(S) {
  const B = BS[A.bd], up = S.up1, fw = S.fw1, P = S.P, bl = B.belly;
  gBegin();
  const uf = torsoFn(S);
  const rh = 8.2 * B.hp, rw = 6.4 * B.wa, rc = 8.7 * B.ch;
  cap(P[0], P[1], S.Wst[0], S.Wst[1], rh, rw, uf);
  circle(P[0] - fw[0] * 3.6 - up[0] * 1, P[1] - fw[1] * 3.6 - up[1] * 1, 6.4 * B.hp, uf);
  if (bl > 0) circle(P[0] + up[0] * 8.5 + fw[0] * bl * .9, P[1] + up[1] * 8.5 + fw[1] * bl * .9, 6 * B.wa, uf);
  cap(S.Wst[0], S.Wst[1], S.Cm[0], S.Cm[1], rw, rc, uf);
  cap(S.Cm[0], S.Cm[1], S.N[0] - S.up2[0] * 2.2, S.N[1] - S.up2[1] * 2.2, rc, 4.2 * (.6 + .4 * B.ch), uf);
  if (B.bust > 0) circle(S.Wst[0] + S.up2[0] * 14.5 + S.fw2[0] * rc * .68, S.Wst[1] + S.up2[1] * 14.5 + S.fw2[1] * rc * .68, B.bust, uf);
  gEnd(OL);
  TM.set(M);
  if (A.ch !== 0) return;
  const sh = dark(SK, .3), f2 = S.fw2, u2 = S.up2;
  dline(S.Cm[0] + f2[0] * 1.5 - u2[0] * 3, S.Cm[1] + f2[1] * 1.5 - u2[1] * 3, S.Cm[0] + f2[0] * (rc * .76) - u2[0] * 2.4, S.Cm[1] + f2[1] * (rc * .76) - u2[1] * 2.4, sh);
  if (bl > 0) {
    ddot(P[0] + up[0] * 8.5 + fw[0] * (bl * .9 + 6 * B.wa - .6), P[1] + up[1] * 8.5 + fw[1] * (bl * .9 + 6 * B.wa - .6), .7, sh);
  } else {
    ddot(P[0] + up[0] * 9.5 + fw[0] * 6.2 * B.wa, P[1] + up[1] * 9.5 + fw[1] * 6.2 * B.wa, .6, sh);
    dline(P[0] + up[0] * 12.5 + fw[0] * 2, P[1] + up[1] * 12.5 + fw[1] * 2, P[0] + up[0] * 12.3 + fw[0] * 5.4 * B.wa, P[1] + up[1] * 12.3 + fw[1] * 5.4 * B.wa, dark(SK, .18));
  }
}
export function drawLeg(S, k, sk, dim) {
  const L = S[k + 'l'], lg = BS[A.bd].lg, O = OUT, cl = A.ch > 0;
  gBegin();
  const dm = c => dim ? dark(c, .17) : c;
  const band = dim ? dark(BAND, .2) : BAND;
  let thF, kn = sk, shF = () => sk, ftC = () => sk, shoe = false;
  if (!cl) {
    thF = (x, y, t) => TM[y * W + x] ? null : (t < .27 ? undC(x, y, dim) : t < .32 ? band : sk);
  } else {
    const trs = dm(A.ch === 2 ? O.dc : O.pc);
    thF = (x, y, t) => TM[y * W + x] ? null : tx(trs, x, y, 'tl');
    if (O.kc) kn = (O.arm === 2 || O.kneeP) ? dm(mix(O.steel, [255, 255, 255], .18)) : ((x, y) => tx(trs, x, y, 'tl'));
    const cuffC = dark(trs, .22);
    const sc = dm(O.shc), sl = O.shl, wr = dm(O.wrapC), rim = mix(sc, [200, 170, 120], .3), fr = dm(O.fur || [120, 92, 64]);
    shoe = sl > 0;
    const wrap = (x, y) => (((x + y) >> 1) & 1) ? wr : dark(wr, .25);
    shF = (x, y, t) => {
      if (sl > 0 && t > 1 - sl) {
        if (O.shoe === 3) return wrap(x, y);
        if (O.shoe === 2 && t < 1 - sl + .06) return rim;
        if (O.shoe === 4 && t < 1 - sl + .2) return txt(fr, x, y, 4);
        return sc;
      }
      if (t < O.cv) return (O.cuff && O.cv > .2 && t > O.cv - .09) ? cuffC : tx(trs, x, y, 'tl');
      return sk;
    };
    ftC = (x, y) => sl > 0 ? (O.shoe === 3 ? wrap(x, y) : sc) : sk;
  }
  cap(L.H[0], L.H[1], L.K[0], L.K[1], 6.4 * lg, 4.7 * lg, thF);
  circle(L.K[0], L.K[1], 4.7 * lg, kn);
  cap(L.K[0], L.K[1], L.A[0], L.A[1], 4.6 * lg, 2.9 * (.75 + .25 * lg), shF);
  const sdv = L.sd;
  circle(L.K[0] + sdv[0] * 8 - sdv[1] * 1.6, L.K[1] + sdv[1] * 8 + sdv[0] * 1.6, 3.8 * lg, (x, y) => shF(x, y, .29));
  circle(L.A[0], L.A[1], 3.1, (x, y) => shF(x, y, .99));
  cap(L.heel[0], L.heel[1], L.ball[0], L.ball[1], 3, 2, (x, y) => ftC(x, y));
  if (shoe) {
    cap(L.ball[0], L.ball[1], L.ball[0] + L.fd[0] * 3, L.ball[1] + L.fd[1] * 3, 2.4, 1.7, (x, y) => ftC(x, y));
  } else {
    const T = [3.6, 3.2, 2.8, 2.4, 2.0];
    for (let i = 0; i < 5; i++) {
      const off = -1.4 + .75 * i;
      const sx = L.ball[0] + L.n[0] * off * .8, sy = L.ball[1] + L.n[1] * off * .8;
      cap(sx, sy, sx + L.fd[0] * T[i], sy + L.fd[1] * T[i], 1.05 - .04 * i, .85, dark(sk, .06 * i));
    }
  }
  gEnd(OL, TM);
}
function legPt(L, s) {
  if (s <= 1) return [L.H[0] + (L.K[0] - L.H[0]) * s, L.H[1] + (L.K[1] - L.H[1]) * s, L.K[0] - L.H[0], L.K[1] - L.H[1]];
  const u = s - 1;
  return [L.K[0] + (L.A[0] - L.K[0]) * u, L.K[1] + (L.A[1] - L.K[1]) * u, L.A[0] - L.K[0], L.A[1] - L.K[1]];
}
function hull(P) {
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p) }
  const hi = [];
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p) }
  hi.pop(); lo.pop();
  return lo.concat(hi);
}
export function drawSkirt(S) {
  if (A.ch === 0) return;
  const O = OUT, man = !A.fem, B = BS[A.bd], lg = B.lg;
  const col = man ? O.tc : O.dc, sl = O.sl;
  const P = S.P, Wst = S.Wst, fw = S.fw1, up = S.up1;
  const pts = [];
  const rw = 6.4 * B.wa, rh = 8.2 * B.hp * .92;
  pts.push([Wst[0] - fw[0] * rw - up[0] * 2, Wst[1] - fw[1] * rw - up[1] * 2]);
  pts.push([Wst[0] + fw[0] * (rw + B.belly * .5) - up[0] * 2, Wst[1] + fw[1] * (rw + B.belly * .5) - up[1] * 2]);
  pts.push([P[0] - fw[0] * rh, P[1] - fw[1] * rh]);
  pts.push([P[0] + fw[0] * (rh + B.belly * .4), P[1] + fw[1] * (rh + B.belly * .4)]);
  const rr = s => (6.2 - 1.6 * Math.min(s, 1) - .6 * Math.max(0, s - 1)) * lg * .88 + .8 + O.fl * s;
  const sm = [0, .5, 1, 1.5, 2].filter(s => s < sl - .05); sm.push(sl);
  for (const k of ['n', 'f']) {
    const L = S[k + 'l'];
    for (const s of sm) {
      const q = legPt(L, s), m = Math.hypot(q[2], q[3]) || 1, nx = -q[3] / m, ny = q[2] / m, r = rr(s);
      pts.push([q[0] + nx * r, q[1] + ny * r], [q[0] - nx * r, q[1] - ny * r]);
    }
  }
  const hl = hull(pts), n = hl.length;
  const inside = (X, Y) => {
    for (let i = 0; i < n; i++) { const a = hl[i], b = hl[(i + 1) % n]; if ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0]) < 0) return false }
    return true;
  };
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of hl) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]) }
  x0 = Math.max(0, Math.floor(x0)); x1 = Math.min(W - 1, Math.ceil(x1)); y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(H - 1, Math.ceil(y1));
  gBegin();
  const hemC = (!man && O.trim) ? O.trim : dark(col, .28);
  const apr = !man && O.apron;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const X = x + .5, Y = y + .5;
    if (TM[y * W + x] || !inside(X, Y)) continue;
    let c = tx(col, x, y, 'tb');
    const lat = (X - P[0]) * fw[0] + (Y - P[1]) * fw[1];
    const inAp = apr && lat > -1.2 && lat < 7.4;
    if (inAp) c = O.ac;
    if (!inside(X, Y + 2.3)) c = inAp ? dark(O.ac, .25) : hemC;
    px(x, y, c);
  }
  gEnd(OL, TM);
  const s1 = .4, s2 = sl - .12;
  if (s2 > s1 + .2) {
    for (const k of ['n', 'f']) {
      const L = S[k + 'l'], a = legPt(L, s1), b = legPt(L, s2);
      dline(a[0], a[1], b[0], b[1], dark(col, .14));
    }
  }
}
function hand(a, sk) {
  const w = a.Wr, ang = a.ang, fc = a.fc, cs = PP.cs, sp = PP.fsp;
  const d = [sin(ang), cos(ang)], pp = [cos(ang), -sin(ang)];
  const pe = [w[0] + d[0] * 5, w[1] + d[1] * 5];
  cap(w[0], w[1], pe[0], pe[1], 2.6, 2.5, sk);
  if (fc > .4) cap(w[0] + d[0] * 2.2, w[1] + d[1] * 2.2, w[0] + d[0] * 5.6, w[1] + d[1] * 5.6, 2.6 + .5 * fc, 2.8 + .5 * fc, sk);
  const fcol = dark(sk, .12 + .2 * fc);
  const L = [3.1, 3.7, 3.4, 2.7], PH = [.45, .33, .22], CJ = [1.5, 1.6, 1];
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * 1.7;
    let x = pe[0] + pp[0] * off, y = pe[1] + pp[1] * off;
    let an = ang + (i - 1.5) * sp * (1 - fc * .8);
    for (let j = 0; j < 3; j++) {
      an += cs * fc * CJ[j];
      const l = L[i] * PH[j] * 2.2;
      const nx = x + sin(an) * l, ny = y + cos(an) * l;
      cap(x, y, nx, ny, .7, .6, fcol);
      x = nx; y = ny;
    }
  }
  let tx_ = w[0] + d[0] * 1.8 + pp[0] * 2.3, ty = w[1] + d[1] * 1.8 + pp[1] * 2.3;
  const ta = ang + .55 - .3 * fc;
  const tx2 = tx_ + sin(ta) * 2.6, ty2 = ty + cos(ta) * 2.6;
  cap(tx_, ty, tx2, ty2, .9, .8, sk);
  cap(tx2, ty2, tx2 + sin(ta + .2) * 2.2, ty2 + cos(ta + .2) * 2.2, .8, .7, sk);
}
export function drawArm(S, k, sk) {
  const a = S[k + 'a'], ar = BS[A.bd].ar, cl = A.ch > 0, O = OUT;
  gBegin();
  let shF = sk, upF = sk, foF = sk;
  if (cl) {
    const sc = k === 'f' ? dark(O.sc, .17) : O.sc, cu = dark(sc, .22), sv = O.slv;
    const T = (x, y) => tx(sc, x, y, 'ta');
    shF = (x, y) => T(x, y);
    upF = sv === 2 ? ((x, y, t) => t < .6 ? T(x, y) : t < .7 ? cu : sk) : ((x, y) => T(x, y));
    foF = sv === 3 ? ((x, y) => T(x, y)) : sv === 0 ? ((x, y, t) => t < .78 ? T(x, y) : t < .88 ? cu : sk) : sv === 1 ? ((x, y, t) => t < .14 ? cu : sk) : sk;
    if (O.brac) {
      const b0 = foF, bc = k === 'f' ? dark(O.bracC, .17) : O.bracC;
      foF = (x, y, t) => t > .45 ? (O.merc ? txt(bc, x, y, 2) : ((y & 3) ? bc : dark(bc, .22))) : (typeof b0 === 'function' ? b0(x, y, t) : b0);
    }
  }
  const plate = cl && O.arm === 2;
  circle(a.S[0], a.S[1], (plate ? 6.4 : 4.8) * ar, shF);
  cap(a.S[0], a.S[1], a.E[0], a.E[1], 4.4 * ar, 3.5 * ar, upF);
  cap(a.E[0], a.E[1], a.Wr[0], a.Wr[1], 3.5 * ar, 2.3 * (.7 + .3 * ar), foF);
  if (plate) {
    const cc = k === 'f' ? dark(O.steel, .17) : O.steel;
    circle(a.E[0], a.E[1], 3.9 * ar, (x, y) => tx(mix(cc, [255, 255, 255], .15), x, y, 'ta'));
  }
  if (cl && O.paul) {
    const pc = k === 'f' ? dark(O.steel, .17) : O.steel;
    circle(a.S[0], a.S[1], 5.6 * ar, (x, y) => txt(pc, x, y, 2));
  }
  hand(a, (cl && O.glove) ? (k === 'f' ? dark(O.glove, .17) : O.glove) : sk);
  gEnd(OL);
}
function inHead(U, V, B) {
  const jr = 3.4 + B.jw * .7;
  return U * U / 49 + V * V / 73.96 <= 1 || sd(U, V, 2, -3.6, 4, -6) <= jr || Math.hypot(U - 7.2, V + 1.7) <= 1.7 || (B.jw > .8 && Math.hypot(U - 1.8, V + 7.4) <= 2.6 + B.jw * .7);
}
export function drawHead(S) {
  const C = S.C, f = S.hf, u = S.hu, N = S.N, u2 = S.up2, f2 = S.fw2, Sh = S.Sh;
  const B = BS[A.bd], nk = B.nk;
  const nf = .72 + .28 * nk, tz = .7 + .3 * B.trap;
  const kn = A.ch === 3 || A.ch === 5;
  gBegin();
  cap(Sh[0] + u2[0] * 1.5 - f2[0] * 1.2, Sh[1] + u2[1] * 1.5 - f2[1] * 1.2, N[0] + u2[0] * 3.2 - f2[0] * 1.8, N[1] + u2[1] * 3.2 - f2[1] * 1.8, 3.4 * tz, 3 * nf, kn ? ((x, y) => tx(OUT.nkc, x, y, 'tn')) : SK);
  const nb = [N[0] - u2[0] * 2 - f2[0] * 1.2, N[1] - u2[1] * 2 - f2[1] * 1.2];
  const nt = [C[0] - f[0] * 1.6 - u[0] * 6.4, C[1] - f[1] * 1.6 - u[1] * 6.4];
  cap(nb[0], nb[1], nt[0], nt[1], 3.2 * nf, 2.75 * nf, (x, y, t) => { const c = kn ? tx(OUT.nkc, x, y, 'tn') : SK; return t > .64 ? dark(c, .16) : c });
  lshape(C, f, u, 15, (U, V) => inHead(U, V, B) ? SK : null, false);
  gEnd(OL, TM);
  HM.set(M);
  if (!kn) dline(C[0] - f[0] * .8 - u[0] * 9.1, C[1] - f[1] * .8 - u[1] * 9.1, N[0] + f2[0] * .6 - u2[0] * 1, N[1] + f2[1] * .6 - u2[1] * 1, dark(SK, .14));
}
export function drawBeard(S) {
  if (A.fem || A.ch === 2) return;
  const bt = A.beard || OUT.beard; if (!bt) return;
  const B = BS[A.bd], C = S.C, f = S.hf, u = S.hu;
  const upper = (U, V) => V < -.6 - .28 * Math.max(0, U - 1);
  if (bt === 1) {
    const c = mix(SK, HC, .4);
    lshape(C, f, u, 15, (U, V) => {
      if (U > -1 && upper(U, V) && inHead(U, V, B) && Math.hypot(U - 7.2, V + 1.7) > 1.9 && (((Math.floor(U) + Math.floor(V)) & 1) === 0)) return c;
      return null;
    }, true);
    return;
  }
  const hl = mix(HC, [255, 255, 255], .2);
  gBegin();
  lshape(C, f, u, 22, (U, V) => {
    let ok = false;
    const low = U > -1.4 && upper(U, V) && inHead(U, V, B) && Math.hypot(U - 7.2, V + 1.7) > 1.9;
    if (bt === 2) {
      ok = sd(U, V, 3.4, -3.5, 7, -3.6) <= 1.05 || sd(U, V, 3, -7.2, 2.6, -9.8) <= 2.3 && V < -5.4;
    } else {
      ok = low || sd(U, V, 2.8, -8.2, 2.4, -10.2) <= 3.1 && V < -5;
      if (bt === 4 && sd(U, V, 2.6, -8.8, 1.8, -16.3) <= 3) ok = true;
    }
    if (!ok) return null;
    return ((((Math.floor(U * 1.4 + V * 1.1 + 60)) % 3) + 3) % 3 === 0) ? hl : HC;
  }, false);
  gEnd(dark(HC, .55), HM);
}
export function features(S, eo) {
  const C = S.C, f = S.hf, u = S.hu, p = PP, fem = !!A.fem;
  const skS = dark(SK, .12);
  lshape(C, f, u, 14, (U, V) => {
    const d = Math.hypot(U + 1.5, V + .6);
    if (d > 2.3) return null;
    return d > 1.7 ? OL : d < .8 ? dark(SK, .35) : skS;
  }, true);
  const ew = 1.7 + .4 * p.ey, eh = (1.25 + .9 * p.ey) * eo;
  lshape(C, f, u, 14, (U, V) => {
    if (eo < .5) return (Math.abs(V - 1.8) < .55 && Math.abs(U - 4.5) < 2) ? OL : null;
    const a = (U - 4.5) / (ew + .7), b = (V - 1.8) / (eh + .7);
    if (a * a + b * b > 1) return null;
    const a2 = (U - 4.5) / ew, b2 = (V - 1.8) / eh;
    if (a2 * a2 + b2 * b2 <= 1) return Math.hypot(U - 5.1, V - 1.8) <= (1 - .3 * p.ey) ? [36, 28, 24] : [250, 250, 250];
    return OL;
  }, true);
  if (fem && eo > .5) lshape(C, f, u, 14, (U, V) => sd(U, V, 3.1, 1.8 + eh * .8, 2.1, 2.9 + eh) <= .5 ? OL : null, true);
  const y0 = 3.9 + 1.2 * p.ey + (fem ? .3 : 0), y1 = y0 + 1.5 * p.br, bc = dark(HC, .2), bw = fem ? .55 : .75;
  lshape(C, f, u, 14, (U, V) => sd(U, V, 2.6, y0, 6.4, y1) <= bw ? bc : null, true);
  const mo = p.mo, lip = fem ? [204, 84, 96] : [188, 96, 100], cvv = -4.9 - mo * .5;
  lshape(C, f, u, 14, (U, V) => {
    if (mo < .08) {
      if (sd(U, V, 4, -4.5, 6.6, -4.5) <= .5) return [110, 36, 38];
      if (sd(U, V, 4.2, -5.2, 6.6, -5.1) <= (fem ? .8 : .7)) return lip;
      return null;
    }
    const rx = 1.8 + .5 * mo, ry = .5 + 2.3 * mo;
    const a = (U - 5) / (rx + 1), b = (V - cvv) / (ry + .9);
    if (a * a + b * b > 1) return null;
    const a2 = (U - 5) / rx, b2 = (V - cvv) / ry;
    if (a2 * a2 + b2 * b2 <= 1) {
      if (mo > .3 && V > cvv + ry * .35) return [250, 250, 250];
      if (mo > .6 && V < cvv - ry * .35) return [200, 80, 90];
      return [90, 20, 30];
    }
    return lip;
  }, true);
}

/* ---------- hair ---------- */
const STY0 = [
  { cap: { hf: 5, c: 0, k: .85 }, g: [{ n: 8, segs: 2, L: 2.0, st: .55, mode: 'rad', a0: 30, a1: 205, r0: 1.7, r1: .8 }] },
  { cap: { hf: 5, c: 0, k: .85 }, g: [{ n: 9, segs: 3, L: 2.4, st: .5, mode: 'spike', a0: 35, a1: 190, r0: 1.7, r1: .5 }] },
  { cap: { hf: 5, c: 0, k: .85 }, g: [{ n: 9, segs: 4, L: 2.6, st: .18, mode: 'rad', a0: 65, a1: 210, r0: 1.8, r1: 1.0 }] },
  { cap: { hf: 5, c: 0, k: .85 }, g: [{ n: 13, segs: 8, L: 3.4, st: .025, mode: 'long', a0: 95, a1: 215, r0: 2.0, r1: 1.3 }] },
  { cap: null, g: [{ n: 7, segs: 4, L: 3.0, st: .35, mode: 'up', a0: 60, a1: 130, r0: 1.9, r1: .7 }] },
  { cap: null, g: [] }
];
const STY1 = [
  { cap: { hf: 5, c: 1.5, k: 1.8 }, g: [{ n: 6, segs: 2, L: 1.8, st: .5, mode: 'down', a0: 150, a1: 208, r0: 1.8, r1: 1.2 }] },
  { cap: { hf: 5.2, c: 0, k: .8 }, g: [{ n: 12, segs: 5, L: 2.4, st: .07, mode: 'long', a0: 85, a1: 215, r0: 2.0, r1: 1.4 }] },
  { cap: { hf: 5.4, c: -.5, k: .6 }, g: [{ n: 8, segs: 2, L: 1.5, st: .5, mode: 'rad', a0: 35, a1: 205, r0: 1.5, r1: .8 }] },
  { cap: { hf: 3.6, c: 1, k: .9, top: U => U > 2.5 ? -99 : 3.4 }, g: [{ n: 6, segs: 3, L: 2.2, st: .15, mode: 'down', a0: 158, a1: 212, r0: 1.8, r1: 1.2 }] },
  { cap: { hf: 5, c: -.5, k: .9 }, g: [{ n: 8, segs: 3, L: 2.2, st: .3, mode: 'down', a0: 105, a1: 205, r0: 1.9, r1: 1.4 }] }
];
const STY2 = [
  { cap: { hf: 5.2, c: 0, k: .8 }, g: [{ n: 14, segs: 9, L: 2.7, st: .035, mode: 'long', a0: 90, a1: 218, r0: 2.0, r1: 1.4 }] },
  { cap: { hf: 5, c: 0, k: .25 }, g: [{ n: 1, segs: 9, L: 2.3, st: .14, mode: 'braid', a0: 170, a1: 170, r0: 2.3, r1: 1.5, alt: 1 }] },
  { cap: { hf: 5, c: 0, k: .25 }, g: [{ n: 2, segs: 8, L: 2.2, st: .14, mode: 'braid', a0: 160, a1: 196, r0: 2.1, r1: 1.4, alt: 1 }] },
  { cap: { hf: 5, c: 0, k: .25 }, g: [{ n: 1, segs: 1, L: 2.4, st: .7, mode: 'back', a0: 165, a1: 165, r0: 3.7, r1: 3.3 }] },
  { cap: { hf: 5, c: 0, k: .4 }, g: [{ n: 4, segs: 7, L: 2.4, st: .08, mode: 'long', a0: 176, a1: 200, r0: 2.0, r1: 1.3 }] }
];
export function STY() {
  if (A.ch === 0) return A.fem ? STY2 : STY0;
  if (A.ch === 2) return STY2;
  return A.fem ? STY2 : STY1;
}
export function hairStyleCount(fem, ch) { return (ch === 0 ? (fem ? STY2 : STY0) : ch === 2 ? STY2 : STY1).length }
function buildHair(S, act) {
  act.strands = [];
  const st = STY()[A.hs] || STY()[0];
  const groups = st.g.slice();
  if (A.ch > 0 && OUT.hat === 4) groups.push({ n: 2, segs: 3, L: 2.5, st: .22, mode: 'braid', a0: 178, a1: 198, r0: 2.2, r1: 1.5, cloth: 1 });
  if (A.ch === 3 && OUT.plume) groups.push({ n: 3, segs: 6, L: 2.7, st: .1, mode: 'up', a0: 80, a1: 104, r0: 2.3, r1: 1.2, cloth: 1 });
  for (const g of groups) for (let i = 0; i < g.n; i++) {
    const a = (g.a0 + (g.a1 - g.a0) * (g.n === 1 ? .5 : i / (g.n - 1))) * D;
    const ru = 7.2 * cos(a), rv = 8.8 * sin(a);
    let nx = cos(a) / 7, ny = sin(a) / 8.6; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
    let du = nx, dv = ny;
    if (g.mode === 'spike') { du = nx * .55; dv = ny * .55 + .85 }
    else if (g.mode === 'up') { du = -.12; dv = 1 }
    else if (g.mode === 'long') { du = -.4; dv = -.9 }
    else if (g.mode === 'down') { du = -.05; dv = -1 }
    else if (g.mode === 'back') { du = -1; dv = -.15 }
    else if (g.mode === 'braid') { du = -.35; dv = -1 }
    const m = Math.hypot(du, dv); du /= m; dv /= m;
    const pts = [];
    const rx = S.C[0] + S.hf[0] * ru + S.hu[0] * rv, ry = S.C[1] + S.hf[1] * ru + S.hu[1] * rv;
    const wx = S.hf[0] * du + S.hu[0] * dv, wy = S.hf[1] * du + S.hu[1] * dv;
    for (let j = 0; j <= g.segs; j++) {
      const x = rx + wx * g.L * j, y = ry + wy * g.L * j;
      pts.push({ x, y, px: x, py: y });
    }
    act.strands.push({ ru, rv, du, dv, p: pts, g });
  }
}
function stepHair(act, S, steps, wind) {
  for (const s of act.strands) {
    const g = s.g;
    const rx = S.C[0] + S.hf[0] * s.ru + S.hu[0] * s.rv, ry = S.C[1] + S.hf[1] * s.ru + S.hu[1] * s.rv;
    const rdx = S.hf[0] * s.du + S.hu[0] * s.dv, rdy = S.hf[1] * s.du + S.hu[1] * s.dv;
    const p = s.p;
    p[0].x = p[0].px = rx; p[0].y = p[0].py = ry;
    for (let n = 0; n < steps; n++) {
      for (let j = 1; j < p.length; j++) {
        const q = p[j], vx = (q.x - q.px) * .9, vy = (q.y - q.py) * .9;
        q.px = q.x; q.py = q.y; q.x += vx + wind; q.y += vy + .18;
      }
      for (let it = 0; it < 2; it++) for (let j = 1; j < p.length; j++) {
        const pr = p[j - 1], q = p[j], k = g.st * (1 - .35 * (j - 1) / g.segs);
        q.x += (pr.x + rdx * g.L - q.x) * k; q.y += (pr.y + rdy * g.L - q.y) * k;
        let dx = q.x - pr.x, dy = q.y - pr.y; const d = Math.hypot(dx, dy) || 1;
        q.x = pr.x + dx / d * g.L; q.y = pr.y + dy / d * g.L;
      }
    }
  }
}
function strandDraw(s, i, cA, cB) {
  const g = s.g;
  for (let j = 0; j < s.p.length - 1; j++) {
    const a = s.p[j], b = s.p[j + 1];
    const c = g.alt ? ((j & 1) ? cB : cA) : ((i % 2) ? cB : cA);
    cap(a.x, a.y, b.x, b.y, g.r0 + (g.r1 - g.r0) * j / g.segs, g.r0 + (g.r1 - g.r0) * (j + 1) / g.segs, c);
  }
}
function drawHair(S, act) {
  const st = STY()[A.hs] || STY()[0];
  const hl = mix(HC, [255, 255, 255], .25);
  gBegin();
  const cp = st.cap;
  if (cp) {
    lshape(S.C, S.hf, S.hu, 15, (U, V) => {
      const hlv = U > cp.c ? cp.hf : cp.hf + cp.k * (U - cp.c);
      if (cp.top && V > cp.top(U)) return null;
      if (V > hlv && (U / 8.1) * (U / 8.1) + (V / 9.7) * (V / 9.7) <= 1) return (((Math.floor(U * 1.3 + V * .7 + 50)) % 4) === 0) ? hl : HC;
      return null;
    }, false);
  }
  act.strands.forEach((s, i) => { if (!s.g.cloth) strandDraw(s, i, HC, hl) });
  gEnd(dark(HC, .55));
}

/* ---------- helmets / hats ---------- */
function drawHelm(S) {
  const O = OUT, C = S.C, f = S.hf, u = S.hu, st = O.steel, k = O.arm;
  const sh = mix(st, [255, 255, 255], .35), dk = dark(st, .22), gold = [200, 164, 76], ml = O.mail, mlD = dark(ml, .17);
  const hc = O.hatc, hl = mix(hc, [255, 255, 255], .22), BK = [22, 18, 22];
  gBegin();
  if (act_ref && act_ref.strands) act_ref.strands.forEach((s, i) => { if (s.g.cloth) strandDraw(s, i, hc, hl) });
  const sheen = (U, V, c) => ((((Math.floor(U * 1.2 + V * .9 + 60)) % 6) + 6) % 6 === 0) ? sh : c;
  const GH = [[6.6, -5], [5, -6.4], [6.8, -7.6], [5.2, -8.4]];
  const BH = [[6.3, -3.4], [5, -5], [6.6, -6.4], [5.2, -7.6]];
  lshape(C, f, u, 26, (U, V) => {
    if (k === 0) {
      const hw = 7.8 * (15.8 - V) / 11.2;
      if (V >= 4.5 && V <= 15.8 && Math.abs(U - .4) <= hw) {
        if (V < 5.8) return dk;
        return sheen(U, V, st);
      }
      if (sd(U, V, 7.6, 5, 7.8, -.5) <= .8) return st;
      if ((U / 8.5) * (U / 8.5) + (V / 10.1) * (V / 10.1) <= 1 && !(U > 1.5 && V < 6.3)) return ((Math.floor(U) + Math.floor(V)) & 1) ? ml : mlD;
      return null;
    }
    if (k === 1) {
      const a = Math.abs(U - .3) / 9.2, b = Math.abs(V - .2) / 10.9;
      if (Math.pow(a, 4) + Math.pow(b, 4) > 1) return null;
      if (V > 1.2 && V < 2.7 && U > 2.2) return BK;
      if (U > 5.6 && U < 7.1 && V > -4.2 && V < 4.4) return BK;
      for (const h of GH) if (Math.hypot(U - h[0], V - h[1]) <= .7) return BK;
      if (V > 8.8 || V < -9.4) return dk;
      return sheen(U, V, U < -5 ? dk : st);
    }
    if (k === 2) {
      const up = O.visor;
      if (!up) {
        const um = 7.5 + 3.6 * Math.max(0, 1 - Math.abs(V + 1.8) / 7.4);
        if (V >= -9.6 && V <= 6.2 && U >= .2 && U <= um) {
          if (Math.abs(V - 2.2) < .55 && U > 3.4 && U < um - .6) return BK;
          for (const h of BH) if (Math.hypot(U - h[0], V - h[1]) <= .6) return BK;
          if (Math.hypot(U - .9, V - 3.6) <= 1.1) return gold;
          return sheen(U, V, st);
        }
      } else {
        if (sd(U, V, 2.2, 7.2, 10.2, 12.6) <= 2.4) return sheen(U, V, st);
        if (Math.hypot(U - 1.6, V - 5.8) <= 1) return gold;
      }
      if ((U / 8.3) * (U / 8.3) + ((V - .5) / 10.2) * ((V - .5) / 10.2) <= 1 && !(up && U > 1.5 && V < 5.9)) {
        if (V < -3 && U < 2.6) return ((Math.floor(U) + Math.floor(V)) & 1) ? ml : mlD;
        return sheen(U, V, U < -4.5 ? dk : st);
      }
      return null;
    }
    if (sd(U, V, -9.8, 4.3, 11.2, 4.3) <= 1.15) return V < 4.2 ? dk : sheen(U, V, st);
    if (V > 4.2 && ((U - .4) / 7.2) * ((U - .4) / 7.2) + ((V - 4.2) / 6.4) * ((V - 4.2) / 6.4) <= 1) {
      if (V < 5.3) return dk;
      return sheen(U, V, U < -3.5 ? dk : st);
    }
    return null;
  }, false);
  gEnd(dark(st, .55));
}
let act_ref = null;
function drawHat(S) {
  if (A.ch === 0) return;
  if (A.ch === 3 || (A.ch === 5 && !OUT.nohelm)) { drawHelm(S); return }
  const O = OUT, h = O.hat;
  const tails = act_ref && act_ref.strands && act_ref.strands.some(s => s.g.cloth);
  if (!h && !tails) return;
  const hc = O.hatc, hl = mix(hc, [255, 255, 255], .22), hd = dark(hc, .2);
  gBegin();
  if (act_ref.strands) act_ref.strands.forEach((s, i) => { if (s.g.cloth) strandDraw(s, i, hc, hl) });
  if (h) lshape(S.C, S.hf, S.hu, 22, (U, V) => {
    if (h === 1) {
      if (sd(U, V, -8.8, 7.4, 10.4, 6.3) <= 1.35) return (Math.floor(U * 1.1) & 1) ? hc : hl;
      const e = (V - 8.6) / 4.6;
      if (V >= 6.6 && (U / 6.3) * (U / 6.3) + e * e <= 1) {
        if (V < 8.1) return O.bandC;
        return (Math.floor(V * 1.5) & 1) ? hc : hl;
      }
      return null;
    }
    if (h === 3) {
      const a = (U + 1) / 8.5, b = (V - 6.9) / 4.7;
      if (a * a + b * b <= 1 && V > 5.1) {
        if (V < 6.3) return hd;
        return V > 9.6 ? hl : hc;
      }
      const c = (U + 7.3) / 3.6, d = (V - 4.2) / 3.4;
      if (c * c + d * d <= 1) return hc;
      return null;
    }
    const hlv = U > 1.8 ? 5 : 5 + 1.7 * (U - 1.8);
    const el = (U / 8.7) * (U / 8.7) + (V / 9.9) * (V / 9.9) <= 1;
    if (el && V > hlv && V > -4.2) {
      if (V < hlv + 1.1) return hd;
      if (h === 4 && O.dots && ((((Math.floor(U) + 2 * Math.floor(V)) % 5) + 5) % 5) === 0) return hl;
      return hc;
    }
    if (h === 2 && sd(U, V, -.6, -3.2, 2.6, -9.2) <= .65) return hd;
    return null;
  }, false);
  gEnd(dark(hc, .5));
}

/* ---------- weapons on screen ---------- */
function clubC(U, V) {
  const wood = [142, 100, 62], wl = [176, 130, 84], wk = [100, 68, 42], iron = [128, 132, 144];
  if (V < -8) return Math.hypot(U, V + 9.2) <= 1.8 ? wk : null;
  if (V < 5.5) return Math.abs(U) <= 1.35 ? ((Math.floor(-V * .9) & 1) ? [92, 58, 40] : [70, 44, 32]) : null;
  if (V > 28) return null;
  const t = (V - 5.5) / 22.5;
  const hw = t < .8 ? 1.5 + 3.2 * t / .8 : 4.7 * Math.sqrt(Math.max(0, 1 - Math.pow((t - .8) / .2, 2)));
  if (Math.abs(U) > hw) return null;
  const fv = Math.floor(V);
  if (fv === 9) return iron;
  if ((fv === 13 || fv === 17 || fv === 21) && Math.abs(U) < hw - .9 && (Math.floor(U) & 1)) return iron;
  return U > hw * .35 ? wl : (U < -hw * .45 ? wk : wood);
}
export function drawArmed(S) {
  const w = act_ref.swd; if (!w) return;
  const Bp = w.Bp, dS = w.dS, wt = OUT.wt || 0, WT = WTS[wt];
  const lea = [96, 64, 44], lh = [128, 92, 64], met = [200, 164, 76];
  if (wt < 2) {
    gBegin();
    const E = [Bp[0] + dS[0] * WT.sh, Bp[1] + dS[1] * WT.sh];
    cap(Bp[0] + dS[0], Bp[1] + dS[1], E[0], E[1], wt ? 2.8 : 2.6, wt ? 2.0 : 1.7, (x, y, t) => t < .1 ? met : t > .94 ? met : (((x - Bp[0]) * dS[1] - (y - Bp[1]) * dS[0]) > .6 ? lh : lea));
    gEnd(OL);
  } else {
    ddot(Bp[0] + dS[0] * .5, Bp[1] + dS[1] * .5, 1.6, [60, 40, 28]);
  }
  const th = w.th, u = [sin(th), cos(th)], f = [cos(th), -sin(th)];
  const clip = wt === 2 ? 99 : (w.sd < .5 ? w.pl : 99);
  const st = [206, 214, 224], hi = [240, 244, 250], lo = [148, 158, 176], gold = [200, 164, 76];
  gBegin();
  lshape(w.Q, f, u, 52, (U, V) => {
    if (wt === 2) return clubC(U, V);
    if (V >= 0) {
      if (V > WT.L || V >= clip) return null;
      const hw = wt === 1 ? (V < 10 ? 1.5 - .35 * V / 10 : (15 - V) / 5 * 1.15) : (V < 27 ? 1.9 - .4 * V / 27 : (38.5 - V) / 11.5 * 1.5);
      const au = Math.abs(U);
      if (au > hw) return null;
      return au < .55 ? lo : U > 0 ? hi : st;
    }
    if (V > -1.3) return Math.abs(U) <= (wt ? 3.2 : 4.6) ? gold : null;
    const hl = wt ? 5 : 8;
    if (V > -hl) return Math.abs(U) <= (wt ? 1.1 : 1.3) ? ((Math.floor(-V * .9) & 1) ? [92, 58, 40] : [70, 44, 32]) : null;
    return Math.hypot(U, V + hl + 1.2) <= (wt ? 1.5 : 1.9) ? gold : null;
  }, false);
  gEnd(OL);
}
export function drawTrail() {
  const trl = act_ref.trl;
  const n = trl.length; if (n < 2) return;
  const L = WTS[OUT.wt || 0].L;
  for (let i = 1; i < n; i++) {
    const a = trl[i - 1], b = trl[i];
    const dth = Math.atan2(sin(b.th - a.th), cos(b.th - a.th));
    if (Math.abs(dth) < .05) continue;
    const c = mix([255, 255, 255], [100, 135, 200], .2 + .5 * i / (n - 1));
    const st = Math.max(2, Math.ceil(Math.abs(dth) / .04));
    for (let s = 0; s <= st; s++) {
      const q = s / st, th = a.th + dth * q, qx = a.Q[0] + (b.Q[0] - a.Q[0]) * q, qy = a.Q[1] + (b.Q[1] - a.Q[1]) * q;
      const ux = sin(th), uy = cos(th);
      tline(qx + ux * L * .37, qy + uy * L * .37, qx + ux * L * .98, qy + uy * L * .98, c);
    }
  }
}
/* bow (kept for archers) */
const BHL = 26;
function bowParts(S) {
  const b = act_ref.bow, p = PP, a = S.fa, n = S.na;
  const baH = D * 90 + (a.ang - D * 90) * .35, baB = Math.atan2(-S.fw2[0], -S.fw2[1]), m = b.bm;
  const ba = baB + Math.atan2(sin(baH - baB), cos(baH - baB)) * m;
  const gH = [a.Wr[0] + sin(a.ang) * 3.2, a.Wr[1] + cos(a.ang) * 3.2];
  const g = [b.gB[0] + (gH[0] - b.gB[0]) * m, b.gB[1] + (gH[1] - b.gB[1]) * m];
  const F = [sin(ba), cos(ba)], V = [cos(ba), -sin(ba)], tb = 3 + 4 * p.bp;
  const R = [g[0] - F[0] * tb, g[1] - F[1] * tb];
  const hn = [n.Wr[0] + sin(n.ang) * 3, n.Wr[1] + cos(n.ang) * 3], q = Math.min(1, p.bp * 3);
  const N = [R[0] + (hn[0] - R[0]) * q, R[1] + (hn[1] - R[1]) * q];
  return { g, F, V, tb, R, N };
}
function drawBow(Q) {
  const wood = [150, 104, 62], wd = [104, 70, 42];
  gBegin();
  let prev = null;
  for (let i = -10; i <= 10; i++) {
    const s = i / 10, f = 1.5 - (Q.tb + 1.5) * s * s, v = s * BHL;
    const pt = [Q.g[0] + Q.F[0] * f + Q.V[0] * v, Q.g[1] + Q.F[1] * f + Q.V[1] * v];
    if (prev) {
      const r = 1.1 + .7 * (1 - Math.abs(s));
      cap(prev[0], prev[1], pt[0], pt[1], r, r, Math.abs(s) < .14 ? wd : wood);
    }
    prev = pt;
  }
  gEnd(OL);
  const t1 = [Q.g[0] - Q.F[0] * Q.tb - Q.V[0] * BHL, Q.g[1] - Q.F[1] * Q.tb - Q.V[1] * BHL];
  const t2 = [Q.g[0] - Q.F[0] * Q.tb + Q.V[0] * BHL, Q.g[1] - Q.F[1] * Q.tb + Q.V[1] * BHL];
  dline(t1[0], t1[1], Q.N[0], Q.N[1], [236, 232, 216]);
  dline(Q.N[0], Q.N[1], t2[0], t2[1], [236, 232, 216]);
}
function drawBackGear(S) {
  const B = BS[A.bd], P = S.P, Wst = S.Wst, u2 = S.up2, f2 = S.fw2, f1 = S.fw1, rc = 8.7 * B.ch;
  if (act_ref.bow && act_ref.bow.bm <= .5) drawBow(bowParts(S));
  const lo = [P[0] - f1[0] * (7 * B.hp + 2), P[1] - f1[1] * (7 * B.hp + 2)];
  const hi = [Wst[0] + u2[0] * 16 - f2[0] * (rc + 2), Wst[1] + u2[1] * 16 - f2[1] * (rc + 2)];
  let dx = hi[0] - lo[0], dy = hi[1] - lo[1]; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
  const nx = -dy, ny = dx;
  gBegin();
  const cf = [[-1.7, 9], [-.6, 11.5], [.6, 8.5], [1.7, 10.5]];
  cf.forEach((c, i) => {
    const sx = hi[0] - dx * 3 + nx * c[0], sy = hi[1] - dy * 3 + ny * c[0], ex = hi[0] + dx * c[1] + nx * c[0] * 1.5, ey = hi[1] + dy * c[1] + ny * c[0] * 1.5;
    cap(sx, sy, ex, ey, .6, .6, [176, 134, 84]);
    cap(ex - dx * 5, ey - dy * 5, ex, ey, 1.2, 1.2, i & 1 ? [236, 236, 230] : [200, 60, 56]);
  });
  cap(lo[0], lo[1], hi[0], hi[1], 3, 3.7, (x, y, t) => t > .9 ? [60, 40, 28] : t < .1 ? [150, 150, 156] : (((x + y) >> 2) & 1) ? [116, 78, 48] : [100, 66, 42]);
  gEnd(OL);
}
function strap(S) {
  const f1 = S.fw1, u1 = S.up1, f2 = S.fw2, B = BS[A.bd];
  const a = [S.Sh[0] - f2[0] * 3, S.Sh[1] - f2[1] * 3];
  const b = [S.Wst[0] + f1[0] * (6.4 * B.wa + 1) - u1[0] * 3, S.Wst[1] + f1[1] * (6.4 * B.wa + 1) - u1[1] * 3];
  sline(a[0], a[1], b[0], b[1], [70, 46, 30]);
}

/* ================= actor factory & renderer ================= */
export function newActor(app, outfit) {
  return {
    app, outfit: outfit || {}, strands: null, trl: [],
    swd: null, bow: null,
    anim: 'idle', animT: 0, atk: null, atkEnd: 0,
    snap: pose({}), cur: pose({}),
    z: 0, vz: 0, facing: 1, workT: 0
  };
}
export function setAnim(act, name, atkFn, atkDur) {
  if (act.anim === name && !atkFn) return;
  act.snap = Object.assign({}, act.cur);
  act.anim = name; act.animT = 0;
  act.atk = atkFn || null; act.atkEnd = atkDur || 0;
}
export function tickPose(act, dt, wind) {
  act.animT += dt;
  let tgt;
  const t = act.animT;
  if ((act.anim === 'attack' || act.anim === 'use') && act.atk) tgt = act.atk(t);
  else if (act.anim === 'walk') tgt = walk(t);
  else if (act.anim === 'run') tgt = run(t);
  else if (act.anim === 'talk') tgt = talkPose(t);
  else if (act.anim === 'work') tgt = workPose(t);
  else if (act.anim === 'sleep') tgt = sleepPose(t);
  else if (act.anim === 'dead') tgt = deadPose();
  else if (act.anim === 'block') tgt = block(t);
  else if (act.anim === 'fear') tgt = fear(t);
  else if (act.anim === 'crouch') tgt = crouch(t);
  else if (act.anim === 'jump') tgt = jump(t);
  else tgt = idle(t);
  const u = EZ.s(Math.min(1, act.animT / .18));
  act.cur = lerpP(act.snap, tgt, u);
  return act.cur;
}

/* draw an actor: feet at (ox, oy) screen coords, pose already ticked */
export function drawActor(act, ox, oy, eyeBlink) {
  setActor(act);
  act_ref = act;
  let p = act.cur;
  if (p.tr) {
    const now = performance.now() / 1000;
    const j = k => sin(now * 47 + k * 1.7) * 1.6 * p.tr;
    p = Object.assign({}, p);
    p.nsa += j(1); p.nel += j(2); p.fsa += j(3); p.fel += j(4); p.ab += j(5) * .4; p.nkn += j(6) * .8; p.fkn += j(7) * .8; p.hd += j(8) * .5;
    p.px += sin(now * 61) * .5 * p.tr;
  }
  PP = p;
  let S;
  if (act.hasW || A.ch >= 3) {
    const r = armed(p, ox, oy); S = r.S; act.swd = r.w; act.bow = r.bow;
  } else { S = fk(p, ox, oy); act.swd = null; act.bow = null; }
  if (act.swd && act.swd.sd > .5) { act.trl.push({ Q: act.swd.Q, th: act.swd.th }); if (act.trl.length > 6) act.trl.shift() } else act.trl.length = 0;
  // shadow
  const sx = (S.nl.A[0] + S.fl.A[0]) / 2 + 4, rx = Math.max(8, 20 - (p.lift || 0) * .3), sc = [20, 16, 14];
  for (let y = Math.floor(oy - 3); y <= Math.ceil(oy + 4); y++) for (let x = Math.floor(sx - rx); x <= Math.ceil(sx + rx); x++) {
    const a = (x + .5 - sx) / rx, b = (y + .5 - (oy + 1.5)) / 2.4;
    if (a * a + b * b <= 1) put(x, y, sc);
  }
  if (!act.strands) buildHair(S, act);
  stepHair(act, S, 2, 0);
  const eo = eyeBlink ? .2 : 1;
  if (act.trl.length) drawTrail();
  if (act.bow) drawBackGear(S);
  drawArm(S, 'f', SKF);
  drawTorso(S);
  if (act.bow) strap(S);
  drawLeg(S, 'f', SKF, true);
  drawLeg(S, 'n', SK, false);
  drawSkirt(S);
  drawHead(S);
  drawBeard(S);
  features(S, eo);
  if (!(A.ch >= 3 && OUT.nohair)) drawHair(S, act);
  drawHat(S);
  if (act.swd) drawArmed(S);
  if (act.bow) {
    const Q = bowParts(S);
    if (act.bow.bm > .5) drawBow(Q);
  }
  drawArm(S, 'n', SK);
  act_ref = null;
}
/* simple corpse sprite (lying body + blood) */
export function drawCorpse(ox, oy, app, outfit, blood) {
  const sk = SKINS[app.sk] || SKINS[1];
  const shirt = outfit && outfit.tc ? outfit.tc : (app.fem && outfit && outfit.dc ? outfit.dc : [158, 158, 142]);
  gBegin();
  // blood pool
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + app.sk, r = 3 + hs(i, 7) * 7;
    circle(ox + 6 + cos(a) * r, oy - 1 + sin(a) * r * .4, 2.2 + hs(i, 3) * 2, (x, y) => (x + y) % 3 ? [110, 18, 18] : [78, 10, 14]);
  }
  // body
  cap(ox - 8, oy - 3, ox + 8, oy - 4, 5.2, 4.4, (x, y) => ((x * 3 + y * 5) & 7) === 0 ? dark(shirt, .2) : shirt);
  circle(ox - 11, oy - 4, 4.4, sk);
  circle(ox - 12, oy - 5, 3.6, (x, y) => HAIRC[app.hc] || HAIRC[0]);
  // legs
  cap(ox + 7, oy - 3, ox + 15, oy - 1, 3, 2, dark(shirt, .3));
  cap(ox + 7, oy - 5, ox + 14, oy - 6, 3, 2, dark(shirt, .42));
  // arm
  cap(ox - 4, oy - 6, ox + 2, oy - 9, 2.2, 2, sk);
  gEnd(OL);
}
