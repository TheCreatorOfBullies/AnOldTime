// NPCs: villagers, guards, merchants — schedules, vision, witness & law AI
import { pick, rnd, clampf, hs, mix, dark } from '../core/util.js';
import { newActor, setAnim, rollOutfit, tickPose } from '../gfx/actor.js';
import { blocked, los, world, WMIN, WMAX, BY } from '../world/worldgen.js';
import { hour, isNight } from '../sys/time.js';
import { CR, commitCrime, reportCrime, addSuspicion } from '../sys/crime.js';

const M_NAMES = ['Ян', 'Вацлав', 'Мартин', 'Стейпан', 'Карел', 'Богдан', 'Иржи', 'Войтех', 'Любош', 'Пётр', 'Микулаш', 'Ондржей', 'Томаш', 'Завиш', 'Кунеш', 'Бенеш', 'Ростислав', 'Добромир'];
const F_NAMES = ['Марженка', 'Анежка', 'Гана', 'Божена', 'Маруся', 'Ева', 'Клара', 'Дорота', 'Влада', 'Славка', 'Ружена', 'Милада', 'Весна', 'Зденька'];
const SUR = ['Ковал', 'Млынек', 'Коприва', 'Гора', 'Веселый', 'Чёрный', 'Длинный', 'Малый', 'Сильный', 'Коса', 'Гнездо', 'Брадвич', 'Стоянович', 'Загорский'];
const usedNames = new Set();
function makeName(fem) {
  let n;
  do { n = (fem ? pick(F_NAMES) : pick(M_NAMES)) + ' ' + pick(SUR) } while (usedNames.has(n) && usedNames.size < 60);
  usedNames.add(n); return n;
}
function randApp(fem) {
  return {
    sk: rnd(4), hc: rnd(6), hs: rnd(fem ? 5 : 6), un: rnd(7), pt: rnd(3),
    bd: fem ? rnd(4) : pick([1, 1, 1, 2, 0, 3, 4]),
    ch: fem ? 2 : 1, fem: fem ? 1 : 0, beard: fem ? 0 : pick([0, 1, 2, 3, 3, 4])
  };
}
export function makeNPC(spot, idx) {
  const role = spot.role;
  const fem = role === 'villager' ? !!spot.fem : false;
  const app = randApp(fem);
  let variant = 0, ch = fem ? 2 : 1;
  if (role === 'guard') { ch = 3; variant = pick([0, 0, 1, 3]) }
  app.ch = ch;
  const outfit = rollOutfit(app, variant);
  const act = newActor(app, outfit);
  if (role === 'guard') { act.hasW = true; outfit.wt = 0; act.wtDrawn = true; act.outfit.gr = 1; }
  const n = {
    id: idx, role, name: spot.name || makeName(fem), fem, app, outfit, actor: act,
    x: spot.home ? spot.home.x + rnd(120) - 60 : spot.x0, y: 176 + rnd(14),
    dir: rnd(2) ? 1 : -1, laneY: 174 + rnd(14),
    state: 'idle', t: rnd(6), target: null, tx: 0, ty: 0,
    home: spot.home || null, jobKind: spot.jobKind || 'idle', jobX: spot.jobX || spot.home?.x || spot.x0,
    patrolX0: spot.x0, patrolX1: spot.x1, sett: spot.sett || '',
    hp: role === 'guard' ? 80 : 42, maxHp: role === 'guard' ? 80 : 42,
    inHouse: false, hidden: false, alerted: null, searchT: 0, talkT: 0,
    atkCd: 0, hitBy: null, fleeT: 0, workAnim: 0, dead: false, panic: 0,
    lastSeen: null, seed: spot.seed || idx * 77
  };
  setAnim(act, 'idle');
  return n;
}
/* vision: does n see point (px,py)? */
export function canSee(n, px, py, range = 150, cone = true) {
  if (n.hidden || n.inHouse || n.dead) return false;
  const dx = px - n.x, dy = py - n.y;
  const d = Math.hypot(dx, dy);
  if (d > range) return false;
  if (cone && d > 30) {
    const f = (dx * n.dir + 1) / (Math.abs(dx) + 1); // rough facing check
    if (dx * n.dir < -25) return false;
  }
  if (Math.abs(dy) > 46 && d > 60) return false;
  return los(n.x, n.y - 20, px, py - 20);
}
/* who currently sees the player */
export function witnesses(G) {
  const out = [];
  const p = G.player;
  for (const n of G.npcs) {
    if (n.dead || n.hidden || n.inHouse) continue;
    if (canSee(n, p.x, p.y, n.role === 'guard' ? 190 : 140)) out.push(n);
  }
  return out;
}
/* crime event: roll witnesses */
export function crimeEvent(G, type, x, y) {
  let seen = false;
  for (const n of G.npcs) {
    if (n.dead || n.hidden || n.inHouse) continue;
    const range = type === 'murder' ? 220 : type === 'theft' || type === 'trespass' ? 120 : 160;
    if (!canSee(n, x, y, range)) continue;
    if (type === 'theft' && n.role !== 'guard' && Math.hypot(n.x - x, n.y - y) > 90) continue;
    seen = true;
    if (n.role === 'guard') {
      alertGuard(G, n, x, y, type);
    } else {
      // villagers panic / report
      if (type === 'murder' || type === 'assault' || type === 'theft' || type === 'trespass') {
        n.state = 'report'; n.reportT = 0; n.panic = type === 'murder' ? 6 : 3;
        setAnim(n.actor, 'fear');
        n.fleeFrom = { x, y };
      }
    }
  }
  if (seen) reportCrime(type);
  return seen;
}
export function alertGuard(G, g, x, y, type) {
  for (const n of G.npcs) {
    if (n.role !== 'guard' || n.dead) continue;
    n.alerted = { x, y, type, t: 8 };
    n.state = 'alert';
    if (!n.lastSeen || Math.random() < .5) n.lastSeen = { x, y };
  }
  addSuspicion(type === 'murder' ? 40 : 20);
}
function moveToward(n, tx, ty, spd, dt) {
  const dx = tx - n.x, dy = ty - n.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) return true;
  const vx = dx / d * spd, vy = dy / d * Math.min(spd, Math.abs(dy) * 3);
  const nx = n.x + vx * dt;
  if (!blocked(nx, n.y, 5)) n.x = nx; else {
    // slide: step toward road (down) or up
    const alt = n.y + (n.y < 180 ? 6 : -6) * dt * 8;
    if (!blocked(n.x, alt, 5)) n.y = clampf(alt, WMIN, WMAX);
    else n.x += (tx > n.x ? 1 : -1) * spd * dt * .6;
  }
  const ny = n.y + vy * dt;
  if (!blocked(n.x, ny, 5)) n.y = clampf(ny, WMIN, WMAX);
  n.dir = tx > n.x ? 1 : -1;
  return d < 6;
}
function animFor(n, moving, running) {
  if (n.talkT > 0) { setAnim(n.actor, 'talk'); return }
  if (moving) setAnim(n.actor, running ? 'run' : 'walk');
  else if (n.state === 'work') setAnim(n.actor, 'work');
  else if (n.state === 'sleep') setAnim(n.actor, 'sleep');
  else setAnim(n.actor, 'idle');
}
export function updateNPC(n, dt, G) {
  if (n.dead) return;
  const h = hour();
  n.t += dt; n.atkCd = Math.max(0, n.atkCd - dt);
  if (n.talkT > 0) n.talkT -= dt;
  if (n.panic > 0) n.panic -= dt;

  /* ---- guard law AI ---- */
  if (n.role === 'guard') { guardAI(n, dt, G); return }

  /* ---- villager schedule ---- */
  if (n.state === 'report') { reporterAI(n, dt, G); return }
  if (n.state === 'flee') {
    const away = n.fleeFrom || G.player;
    const reached = moveToward(n, n.x + (n.x - away.x), n.laneY, 78, dt);
    animFor(n, true, true);
    if (reached || n.panic <= 0) { n.state = 'idle'; n.t = 0 }
    return;
  }
  if (n.state === 'talk') { animFor(n, false); n.dir = G.player.x > n.x ? 1 : -1; return }

  let target = null, spd = 34;
  if (h >= 20 || h < 6) {
    // sleeping: vanish into home
    if (n.home) {
      if (!n.inHouse) {
        if (moveToward(n, n.home.x, 176, 40, dt)) { n.inHouse = true; n.hidden = true }
        animFor(n, true);
      } else animFor(n, false);
    } else animFor(n, false);
    return;
  }
  if (n.inHouse) { n.inHouse = false; n.hidden = false } // wake at 6..20 if outside schedule
  if (h >= 6 && h < 7) target = { x: n.jobX, kind: 'walk' };
  else if (h >= 7 && h < 12) target = { x: n.jobX, kind: 'work' };
  else if (h >= 12 && h < 13) target = { x: n.jobX + (n.seed % 2 ? 160 : -160), kind: 'work' };
  else if (h >= 13 && h < 18) target = { x: n.jobX, kind: 'work' };
  else if (h >= 18 && h < 20) {
    const tv = n.sett === 'Кутна' ? 1900 : 0;
    target = { x: n.home ? n.home.x + tv * ((n.seed % 3) - 1) : n.jobX, kind: 'work' };
  }
  if (!target) { animFor(n, false); return }

  const d = Math.abs(target.x - n.x);
  if (d > 8) {
    moveToward(n, target.x, n.laneY, spd, dt);
    animFor(n, true);
  } else {
    // arrived
    if (target.kind === 'work') { n.state = 'work'; animFor(n, false) }
    else { n.state = 'idle'; animFor(n, false) }
    // small idle drift
    if (n.t > 4 && n.t < 4.1) n.dir = -n.dir;
  }
  // ambient glance
  if (n.state === 'work' && n.t > 10) { n.t = 0; if (hs(Math.floor(G.time * 3), n.id) < .3) n.dir = -n.dir }
}
function reporterAI(n, dt, G) {
  // run to nearest guard
  let guard = null, bd = 1e9;
  for (const g of G.npcs) {
    if (g.role !== 'guard' || g.dead) continue;
    const d = Math.abs(g.x - n.x);
    if (d < bd) { bd = d; guard = g }
  }
  if (!guard) { n.state = 'idle'; return }
  animFor(n, true, true);
  const reached = moveToward(n, guard.x, guard.laneY, 82, dt);
  if (reached || bd < 30) {
    const f = n.fleeFrom || G.player;
    alertGuard(G, guard, f.x, f.y, 'crime');
    n.state = 'flee'; n.panic = 4; n.fleeFrom = f;
  }
}
function guardAI(n, dt, G) {
  const p = G.player;
  const seesPlayer = !p.hidden && canSee(n, p.x, p.y, 210);
  const suspicious = seesPlayer && (
    (CR.known || CR.suspicion > 35) ||
    (p.sneaking && Math.hypot(p.x - n.x, p.y - n.y) < 90) ||
    (p.wtDrawn && Math.abs(p.x - n.x) < 260 && !p.inField) ||
    (p.inHouse)
  );

  if (seesPlayer && (CR.known || CR.suspicion > 35) && Math.hypot(p.x - n.x, p.y - n.y) < 300) {
    n.alerted = { x: p.x, y: p.y, type: 'suspect', t: 6 };
    n.lastSeen = { x: p.x, y: p.y };
    if (p.inHouse || CR.suspicion > 60) addSuspicion(dt * 8);
  } else if (seesPlayer && p.sneaking && Math.hypot(p.x - n.x, p.y - n.y) < 90) {
    addSuspicion(dt * 6);
  }

  if (n.alerted) {
    n.alerted.t -= dt;
    const tgt = n.lastSeen || n.alerted;
    const d = Math.hypot(tgt.x - n.x, tgt.y - n.y);
    if (seesPlayer && (CR.known || suspicious)) {
      n.lastSeen = { x: p.x, y: p.y };
      n.state = 'chase';
    }
    if (n.state === 'chase') {
      const dp = Math.hypot(p.x - n.x, p.y - n.y);
      moveToward(n, p.x, p.y, 88, dt);
      animFor(n, true, true);
      if (dp < 26) {
        // arrest / strike
        if (n.atkCd <= 0 && (CR.known || CR.suspicion > 55)) {
          n.atkCd = 1.4;
          setAnim(n.actor, 'attack', attackFn(), 1.0);
          G.pendingHits.push({ from: n, t: .35, dmg: 10, kind: 'guard' });
        } else if (dp < 18 && n.atkCd <= 0) {
          G.arrestPlayer(n);
        }
      }
      if (n.alerted.t <= 0) { n.alerted = null; n.state = 'search'; n.searchT = 5 }
      return;
    }
    if (d > 8) { moveToward(n, tgt.x, tgt.y, 74, dt); animFor(n, true, true) }
    else { n.state = 'search'; n.searchT = 4; n.alerted = null }
    return;
  }
  if (n.state === 'search') {
    n.searchT -= dt;
    animFor(n, false);
    if (hs(Math.floor(n.t * 4), n.id) < .4) n.dir = -n.dir;
    if (n.searchT <= 0) { n.state = 'idle'; n.t = 0 }
    return;
  }
  // patrol
  if (n.state === 'talk') { animFor(n, false); n.dir = p.x > n.x ? 1 : -1; return }
  const h = hour();
  const spd = h >= 22 || h < 5 ? 26 : 40;
  const a = n.patrolX0 ?? (n.home ? n.home.x - 300 : n.x - 200);
  const b = n.patrolX1 ?? (n.home ? n.home.x + 300 : n.x + 200);
  if (n.t > 3 && n.t < 3.05) n.dir = -n.dir;
  const tx = n.dir > 0 ? b : a;
  if (Math.abs(tx - n.x) > 10) { moveToward(n, tx, n.laneY, spd, dt); animFor(n, true, h < 6 || h >= 20) }
  else { n.dir = -n.dir; animFor(n, false) }
}
import { jab, cross, swChop, swThrust, dagStab } from '../gfx/actor.js';
function attackFn() { return Math.random() < .5 ? swChop : swThrust }
export function talkTargets(G) {
  // npc the player can talk to (nearest in range facing)
  const p = G.player;
  let best = null, bd = 46;
  for (const n of G.npcs) {
    if (n.dead || n.hidden || n.inHouse) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bd && Math.abs(n.y - p.y) < 34) { bd = d; best = n }
  }
  return best;
}
