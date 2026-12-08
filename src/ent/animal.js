// animals: hares, deer, wolves — simple ecosystem
import { pick, rnd, hs } from '../core/util.js';
import { blocked, WMIN, WMAX } from '../world/worldgen.js';
import { isNight } from '../sys/time.js';

const STATS = {
  hare: { spd: 95, hp: 8, w: 14, h: 10, col: [[146, 122, 92], [120, 100, 76], [170, 150, 120]], meat: 1, hide: 1 },
  deer: { spd: 78, hp: 30, w: 30, h: 24, col: [[132, 96, 62], [110, 80, 54]], meat: 3, hide: 2 },
  wolf: { spd: 88, hp: 26, w: 28, h: 16, col: [[96, 96, 104], [78, 76, 84]], meat: 2, hide: 1 }
};
export function makeAnimal(a) {
  const st = STATS[a.kind];
  return Object.assign({ dir: a.dir || 1, t: a.t || 0, state: 'wander', tx: a.x, panic: 0, atkCd: 0, dead: false, seed: a.seed }, a, { hp: st.hp, maxHp: st.hp });
}
export function updateAnimal(a, dt, G) {
  if (a.dead) return;
  const st = STATS[a.kind];
  a.t += dt; a.atkCd = Math.max(0, a.atkCd - dt);
  const p = G.player;
  const dp = Math.hypot(p.x - a.x, p.y - a.y);

  if (a.kind === 'wolf') {
    const night = isNight();
    if (!a.dead && night && dp < 220 && !p.hidden) {
      a.state = 'hunt';
    } else if (dp < 90) a.state = 'hunt';
    else if (a.state === 'hunt' && dp > 300) a.state = 'wander';
    if (a.state === 'hunt') {
      if (dp > 20) {
        const nx = a.x + Math.sign(p.x - a.x) * st.spd * dt;
        if (!blocked(nx, a.y, 6)) a.x = nx;
        a.y += Math.sign(p.y - a.y) * 30 * dt;
        a.y = Math.max(WMIN, Math.min(WMAX, a.y));
        a.dir = p.x > a.x ? 1 : -1;
      } else if (a.atkCd <= 0) {
        a.atkCd = 1.6;
        G.bitePlayer(a, 7);
      }
      return;
    }
  } else {
    // flee from player / guards
    if (dp < (a.kind === 'deer' ? 130 : 90) && !p.hidden) a.panic = 2.2;
    if (a.panic > 0) {
      a.panic -= dt;
      const nx = a.x + Math.sign(a.x - p.x || a.dir) * st.spd * dt;
      if (!blocked(nx, a.y, 5)) a.x = nx; else a.dir *= -1;
      const ny = a.y + (a.y > 180 ? -1 : 1) * 24 * dt;
      if (!blocked(a.x, ny, 5)) a.y = Math.max(WMIN + 4, Math.min(WMAX, ny));
      a.dir = a.x > p.x ? 1 : -1;
      return;
    }
  }
  // wander
  if (a.t > 3) { a.t = 0; a.dir = rnd(2) ? 1 : -1; a.moving = hs(Math.floor(performance.now() / 1000), a.seed) < .7 }
  if (a.moving !== false) {
    const nx = a.x + a.dir * st.spd * .35 * dt;
    if (!blocked(nx, a.y, 5)) a.x = nx; else a.dir *= -1;
    const ny = a.y + Math.sin(a.t * 2 + a.seed) * 8 * dt;
    if (!blocked(a.x, ny, 5)) a.y = Math.max(WMIN + 4, Math.min(WMAX, ny));
  }
}
export function drawAnimal(a, ctxDraw) {
  const st = STATS[a.kind];
  const c = st.col[a.seed % st.col.length];
  const dark = [c[0] * .7 | 0, c[1] * .7 | 0, c[2] * .7 | 0];
  ctxDraw(a, st, c, dark);
}
export const ANIMAL_STATS = STATS;
