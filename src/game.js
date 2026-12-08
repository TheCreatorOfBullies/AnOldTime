// An Old Time — main game orchestrator
import { W, H, buf, initCanvas, setCanvas, present, px, put, gBegin, gEnd, cap, circle, dline, ddot, frect, ctx } from './core/fb.js';
import { pk, mix, dark, hs, mulb, pick, rnd, clampf, SKINS, HAIRC, UNDS } from './core/util.js';
import { isDown, wasPressed, endFrame } from './core/input.js';
import { mkLayer, blitLayer, lp } from './core/layer.js';
import { newActor, setAnim, tickPose, drawActor, drawCorpse, rollOutfit, ATK_SETS, swDraw, swChop, outfitPreset } from './gfx/actor.js';
import { makeSky, drawSky, drawStars, drawSun, drawMoon, drawClouds, drawWeather, drawBirds, lightingPass, glow, nightAmount } from './gfx/sky.js';
import { setDynTime, setWind, drawDynPre, drawDynPost, drawWindowGlows, fireAt } from './gfx/dyn.js';
import { generate, layers, world, WW, WMIN, WMAX, BY, SETTS, blocked, los, nearSettlement } from './world/worldgen.js';
import { buildInterior, blitScreen, IWALK0, IWALK1, FLOOR, lootFor } from './world/interior.js';
import { T, tickTime, hour, isNight, clockStr, skipHours, setTime, phaseName } from './sys/time.js';
import { inv, ITEMS, gold, addGold, removeItem, addItem, countItem, stolen, stolenCount, worn, RANKS, jobRank, jobPay, addJobExp, jobProgress, jobs, setRep, addRep, rep, SHOPS, buyPrice, sellPrice, clearStolen } from './sys/inventory.js';
import { CR, commitCrime, reportCrime, addSuspicion, clearAll, verdict, bribeCost, payBribe, describeWanted, decay, SEV } from './sys/crime.js';
import { makeNPC, updateNPC, canSee, crimeEvent, alertGuard, talkTargets } from './ent/npc.js';
import { makeAnimal, updateAnimal, ANIMAL_STATS } from './ent/animal.js';
import { toast, setHint, updateHUD, renderHotbar, drawMinimap, showHud } from './ui/hud.js';
import { initCreation } from './ui/creation.js';
import { openPanel, closePanel, panelOpen, openDialogue, openShop, openInventory, setModal } from './ui/panels.js';
import { save, loadMeta, restore, wipe } from './sys/save.js';

export const G = {
  state: 'boot', mode: 'world', seed: 42,
  player: null, npcs: [], animals: [], corpses: [], particles: [], decals: [],
  cam: { x: 0 }, indoor: null, returnPos: null,
  pendingHits: [], time: 0, AT: 0, clouds: [],
  lastNpc: null, modal: false, jailT: 0, saveT: 0, blink: 0,
  act: null, interact: null, flash: 0, arrested: false
};

/* ================= boot ================= */
export function boot() {
  initCanvas(document.getElementById('game'));
  resize();
  addEventListener('resize', resize);
  G.creationUI = initCreation(({ app, name }) => startGame(app, name));
  G.state = 'creation';
  setCreationApp(G.creationUI.get().app);
  wirePause();
  requestAnimationFrame(t => { last = t; frame(t) });
}
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const k0 = Math.max(1, Math.floor(Math.min(innerWidth * dpr / W, innerHeight * dpr / H)));
  const k = G.state === 'creation' ? Math.min(k0, 3) : k0;
  cvStyle(k / dpr);
}
function cvStyle(scale) {
  const cv = document.getElementById('game');
  cv.style.width = (W * scale) + 'px';
  cv.style.height = (H * scale) + 'px';
}
function wirePause() {
  document.getElementById('pResume').onclick = () => togglePause(false);
  document.getElementById('pSave').onclick = () => { if (G.player) { save(G.player, meta()); toast('Сохранено', 'good') } };
  document.getElementById('pLoad').onclick = () => { const d = loadMeta(); if (d) { doLoad(d) } else toast('Нет сохранения', 'bad') };
  document.getElementById('pRestart').onclick = () => { wipe(); location.reload() };
}
function meta() { return { taken: [], looted: [...world.looted || []], prom: {}, seed: G.seed } }

/* ================= creation preview ================= */
let creationActor = null, creationApp = null;
export function setCreationApp(app) {
  creationApp = app;
  creationActor = newActor(app, rollOutfit(app, 0));
  creationActor.hasW = false;
  setAnim(creationActor, 'idle');
}
function renderCreation(dt) {
  if (G.creationUI && G.creationUI.ver() !== G.creationUI._v) {
    G.creationUI._v = G.creationUI.ver();
    setCreationApp(G.creationUI.get().app);
  }
  if (!creationActor && creationApp) setCreationApp(creationApp);
  setCanvas(160, 200);
  buf.fill(pk([244, 244, 246]));
  // ground
  for (let y = 176; y < 200; y++) for (let x = 0; x < 160; x++) {
    const v = hs(x >> 2, y >> 2);
    buf[y * 160 + x] = pk(v < .1 ? [214, 214, 216] : [234, 234, 236]);
  }
  if (creationActor) {
    tickPose(creationActor, dt);
    creationActor.cur.lift = 0;
    const eo = (performance.now() % 3800) < 130 ? .2 : 1;
    drawActor(creationActor, 80, 176, eo);
  }
  present();
  cvStyle(Math.min(3, Math.max(1, Math.floor(Math.min(innerWidth * devicePixelRatio / 160, innerHeight * devicePixelRatio / 200)))) / devicePixelRatio);
}

/* ================= start / load ================= */
function startGame(app, name) {
  const btn = document.getElementById('startBtn');
  btn.textContent = 'Создаём мир…';
  setTimeout(() => {
    try {
      G.seed = (Math.abs(hash(name)) % 100000) | 0 || 7;
      generate(G.seed);
      world.looted = new Set();
      spawnAll();
      const p = {
        x: SETTS[0].x, y: 184, z: 0, vz: 0,
        hp: 100, maxHp: 100, stam: 100, maxStam: 100,
        app, outfit: rollOutfit(app, 0), name: name || 'Генрих',
        actor: null, facing: 1, sneaking: false, running: false, moving: false,
        weaponId: null, wtDrawn: false, hasW: false,
        inHouse: false, atkT: -1, atkDmg: 0, attackDone: true,
        maxHp: 100
      };
      p.outfit.wt = 0;
      p.actor = newActor(app, p.outfit);
      setAnim(p.actor, 'idle');
      G.player = p;
      G.state = 'play';
      G.mode = 'world';
      document.getElementById('creation').classList.add('hidden');
      showHud(true);
      resize();
      toast('Добро пожаловать в Богемию, ' + p.name + '!', 'good');
      setTimeout(() => toast('Ты — голый бос. Найди одежду и работу.', ''), 3200);
      updateHUD(G); renderHotbar(G); drawMinimap(G);
    } catch (e) {
      console.error(e);
      btn.textContent = 'Ошибка — попробуй снова';
      toast('Ошибка генерации: ' + e.message, 'bad');
    }
  }, 30);
}
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h }
function spawnAll() {
  G.npcs = world.npcSpots.map((s, i) => makeNPC(s, i));
  G.animals = world.animals.map(makeAnimal);
  G.corpses = []; G.particles = []; G.decals = [];
  G.clouds = [];
  const r = mulb(G.seed * 13 + 7);
  for (let i = 0; i < 9; i++) G.clouds.push({ x: r() * W * 1.6, y: 10 + r() * 50, s: .8 + r() * 1.2, sp: 1.5 + r() * 3 });
}
function doLoad(d) {
  closePanel();
  G.seed = d.seed || 42;
  generate(G.seed);
  world.looted = new Set(d.looted || []);
  spawnAll();
  const p = {
    x: 0, y: 184, z: 0, vz: 0, hp: 100, maxHp: 100, stam: 100, maxStam: 100,
    app: null, outfit: null, name: 'Генрих', actor: null, facing: 1,
    sneaking: false, running: false, moving: false, weaponId: null, wtDrawn: false, hasW: false,
    inHouse: false, atkT: -1, attackDone: true
  };
  G.player = p;
  restore(d, p);
  p.actor = newActor(p.app, p.outfit);
  p.actor.hasW = p.hasW;
  setAnim(p.actor, 'idle');
  if (p.weaponId) { p.outfit.wt = ITEMS[p.weaponId].wt; p.hasW = true; p.actor.hasW = true }
  G.state = 'play'; G.mode = 'world';
  document.getElementById('creation').classList.add('hidden');
  showHud(true); resize();
  toast('Загружено. День ' + T.day, 'good');
  updateHUD(G); renderHotbar(G);
}
export function restart() { wipe(); location.reload() }

/* ================= main loop ================= */
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || .016);
  last = now;
  G.time += dt;
  if (G.state === 'creation') { renderCreation(dt); endFrame(); return }
  if (G.state !== 'play') { present(); endFrame(); return }

  // Esc always handled, even while a panel is open
  if (wasPressed('esc') && !G.modal) {
    if (panelOpen()) closePanel();
    else {
      const pz = !document.getElementById('pause').classList.contains('hidden');
      togglePause(!pz);
    }
  }
  const frozen = panelOpen() || document.getElementById('pause').classList.contains('hidden') === false;
  if (!frozen) updateWorld(dt);
  else { if (G.jailT > 0) updateJail(dt) }
  renderWorld(dt);
  updateHUD(G);
  endFrame();
}
function updateJail(dt) {
  tickTime(dt * T.speed);
  G.jailT -= dt;
  const jt = document.getElementById('jailT');
  if (jt) jt.textContent = Math.max(1, Math.ceil(G.jailT)) + ' мин';
  if (G.jailT <= 0) {
    T.speed = 1;
    const p = G.player;
    p.x = 13800 + 40; p.y = 184;
    clearAll();
    for (const [id] of [...stolen]) removeItem(id, countItem(id));
    closePanel(); setModal(false); G.modal = false; G.arrested = false;
    toast('Вы вышли на волю. Стража следит за вами.', 'good');
    renderHotbar(G);
  }
}
/* ================= world update ================= */
function updateWorld(dt) {
  tickTime(dt * T.speed);
  G.AT += dt;
  setDynTime(G.AT);
  setWind(T.weather.wind);
  const p = G.player;

  if (G.mode === 'indoor') updateIndoor(dt);
  else updatePlayerWorld(dt);

  // actors
  for (const n of G.npcs) {
    if (Math.abs(n.x - p.x) < 900 || n.state === 'talk') updateNPC(n, dt, G);
    else { /* distant: cheap schedule skip */ }
    tickPose(n.actor, dt);
    if (n.actor.anim === 'attack' && n.actor.animT > (n.actor.atkEnd || 1)) setAnim(n.actor, 'idle');
  }
  for (const a of G.animals) {
    if (Math.abs(a.x - p.x) < 700) updateAnimal(a, dt, G);
    tickPose(a.actor || (a.actor = newActor({ sk: 2, hc: 1, hs: 5, un: 0, pt: 0, bd: 1, ch: 0, fem: 0, beard: 0 }, {})), dt);
  }
  // pending hits
  for (let i = G.pendingHits.length - 1; i >= 0; i--) {
    const h = G.pendingHits[i];
    h.t -= dt;
    if (h.t <= 0) {
      G.pendingHits.splice(i, 1);
      if (h.from.dead) continue;
      if (h.kind === 'guard') damagePlayer(h.dmg);
    }
  }
  // player pose
  if (p.actor.anim === 'attack' && p.actor.animT > (p.actor.atkEnd || 1)) setAnim(p.actor, p.moving ? (p.running ? 'run' : 'walk') : 'idle');
  tickPose(p.actor, dt);
  if (p.wtDrawn && p.hasW) { p.actor.cur.sd = 1; p.actor.cur.pl = 40 }

  decay(dt, G.mode === 'world' && nearSettlement(p.x));
  CR.stolen = stolenCount();
  bodyDiscovery(dt);
  updateParticles(dt);
  updateDecals(dt);

  // camera
  G.cam.x = clampf(p.x - W / 2, 0, WW - W);
  // hint
  computeInteract();
  // autosave
  G.saveT += dt;
  if (G.saveT > 25) { G.saveT = 0; save(p, meta()) }
  // hotbar refresh occasionally
  if ((G.time * 2 | 0) !== (G._hb || -1)) { G._hb = G.time * 2 | 0; renderHotbar(G) }
}
/* ---------- player in the world ---------- */
function updatePlayerWorld(dt) {
  const p = G.player;
  const actor = p.actor;
  let vx = 0, vy = 0;
  if (isDown('left')) vx -= 1;
  if (isDown('right')) vx += 1;
  if (isDown('up')) vy -= 1;
  if (isDown('down')) vy += 1;
  p.sneaking = isDown('sneak');
  p.running = isDown('run') && !p.sneaking && p.stam > 5 && vx !== 0;
  const spd = p.sneaking ? 26 : p.running ? 100 : 54;
  if (vx && vy) { vx *= .74; vy *= .74 }
  p.moving = !!(vx || vy);
  if (p.running && p.moving) p.stam = Math.max(0, p.stam - dt * 14);
  else p.stam = Math.min(p.maxStam, p.stam + dt * (p.moving ? 6 : 14));
  // jump
  if (wasPressed('jump') && p.z <= 0) { p.vz = 190; setAnim(actor, 'jump'); }
  if (p.z > 0 || p.vz !== 0) {
    p.vz -= 560 * dt; p.z += p.vz * dt;
    if (p.z <= 0) { p.z = 0; p.vz = 0 }
  }
  const nx = p.x + vx * spd * dt;
  if (!blocked(nx, p.y, 6)) p.x = nx;
  const ny = p.y + vy * (spd * .62) * dt;
  if (!blocked(p.x, ny, 6)) p.y = clampf(ny, WMIN, WMAX);
  if (vx) p.facing = vx > 0 ? 1 : -1;
  // anim selection (unless attacking / jumping)
  const busy = actor.anim === 'attack' || (p.z > 0);
  if (!busy) {
    if (p.moving) setAnim(actor, p.running ? 'run' : 'walk');
    else if (p.sneaking) setAnim(actor, 'crouch');
    else setAnim(actor, 'idle');
  }
  // gather / work actions while E held
  updateActions(dt);
  // attacks
  if (wasPressed('attack') && actor.anim !== 'attack') startAttack();
  if (actor.anim === 'attack' && !p.attackDone && actor.animT >= p.atkT) { p.attackDone = true; resolveHit() }
  // equip toggle
  if (wasPressed('equip')) toggleWeapon();
  if (wasPressed('bag')) openInventory(G);
  // hotkeys
  for (let k = 1; k <= 5; k++) if (wasPressed('k' + k)) hotkey(k);
  // use key edge
  if (wasPressed('use')) doInteract();
}
function hotkey(k) {
  const p = G.player;
  const foods = ['bread', 'cheese', 'ale', 'cooked_meat', 'berries'].filter(id => inv.has(id));
  if (k === 1) { toggleWeapon(); return }
  const id = foods[k - 2];
  if (id && inv.has(id)) {
    const it = ITEMS[id];
    if (removeItem(id, 1)) { p.hp = Math.min(p.maxHp, p.hp + it.heal); toast('Съедено: ' + it.n, 'good') }
  }
}
function toggleWeapon() {
  const p = G.player;
  if (!p.weaponId) { toast('Нет оружия. Купи у кузнеца.', 'bad'); return }
  p.wtDrawn = !p.wtDrawn;
  p.hasW = p.wtDrawn;
  p.actor.hasW = p.wtDrawn;
  p.outfit.wt = ITEMS[p.weaponId].wt;
  setAnim(p.actor, 'use', drawWpFn(p.wtDrawn), 1.3);
}
function drawWpFn() { return swDraw }
function startAttack() {
  const p = G.player;
  if (p.stam < 8) { toast('Нет сил', 'bad'); return }
  p.stam -= 8;
  const wt = (p.wtDrawn && p.weaponId) ? ITEMS[p.weaponId].wt : -1;
  const set = ATK_SETS[String(wt)] || ATK_SETS['-1'];
  const [, fn, dur] = set[rnd(set.length)];
  setAnim(p.actor, 'attack', fn, dur);
  p.atkT = Math.min(.45, dur * .25);
  p.attackDone = false;
}
function resolveHit() {
  const p = G.player;
  const fwd = p.facing;
  let best = null, bd = 52;
  for (const n of G.npcs) {
    if (n.dead) continue;
    const dx = (n.x - p.x) * fwd;
    if (dx < -14 || dx > bd) continue;
    if (Math.abs(n.y - p.y) > 30) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bd) { bd = d; best = n }
  }
  let bestA = null, ba = 48;
  for (const a of G.animals) {
    if (a.dead) continue;
    const dx = (a.x - p.x) * fwd;
    if (dx < -14 || dx > ba) continue;
    if (Math.abs(a.y - p.y) > 26) continue;
    const d = Math.hypot(a.x - p.x, a.y - p.y);
    if (d < ba) { ba = d; bestA = a }
  }
  if (best && (!bestA || bd <= ba)) hitNpc(best);
  else if (bestA) hitAnimal(bestA);
  else spark(p.x + fwd * 30, p.y - 30, [220, 220, 200]);
}
function hitNpc(n) {
  const p = G.player;
  const wt = (p.wtDrawn && p.weaponId) ? ITEMS[p.weaponId].wt : -1;
  const base = wt === 0 ? 16 : wt === 1 ? 8 : wt === 2 ? 10 : 5;
  const behind = (n.x - p.x) * n.dir < -6;
  const stealth = p.sneaking && behind;
  const dmg = Math.round((base + rnd(5)) * (stealth ? 3.4 : 1));
  n.hp -= dmg;
  blood(n.x, n.y - 30);
  CR.blood = true;
  if (n.hp <= 0) {
    killNpc(n, stealth);
  } else {
    const type = n.role === 'guard' ? 'assault' : 'assault';
    commitCrime(type);
    const seen = crimeEvent(G, type, n.x, n.y);
    if (n.role === 'guard') { alertGuard(G, n, p.x, p.y, 'assault') }
    else { n.state = 'flee'; n.panic = 6; n.fleeFrom = { x: p.x, y: p.y }; setAnim(n.actor, 'fear') }
    if (!seen) toast('Никто не видел. Но он — видел.', '');
  }
}
function killNpc(n, stealth) {
  n.dead = true;
  setAnim(n.actor, 'dead');
  G.corpses.push({ x: n.x, y: n.y, app: n.app, outfit: n.outfit, t: 0, found: false, human: true, looted: false, name: n.name });
  blood(n.x, n.y - 20); blood(n.x + 8, n.y - 8);
  CR.blood = true;
  commitCrime('murder');
  const seen = crimeEvent(G, 'murder', n.x, n.y);
  if (stealth && !seen) toast('Тихо. Никто не видел.', 'good');
  else if (seen) toast('Тебя видели!', 'bad');
}
function hitAnimal(a) {
  const p = G.player;
  const wt = (p.wtDrawn && p.weaponId) ? ITEMS[p.weaponId].wt : -1;
  const base = wt === 0 ? 16 : wt === 1 ? 8 : wt === 2 ? 10 : 5;
  a.hp -= Math.round(base + rnd(4));
  blood(a.x, a.y - 12);
  a.panic = 3;
  if (a.hp <= 0) {
    a.dead = true;
    G.corpses.push({ x: a.x, y: a.y, app: { sk: 2, hc: 1, hs: 5, un: 0, pt: 0, bd: 1, ch: 0, fem: 0, beard: 0 }, outfit: {}, t: 0, found: true, animal: a.kind, looted: false, human: false });
    toast('Добыча: ' + ({ hare: 'заяц', deer: 'олень', wolf: 'волк' })[a.kind], 'good');
  }
}
function damagePlayer(dmg) {
  const p = G.player;
  p.hp -= dmg;
  blood(p.x, p.y - 34);
  if (p.hp <= 0) { p.hp = 0; die() }
}
G.bitePlayer = (a, dmg) => { damagePlayer(dmg); toast('Волк укусил!', 'bad') };
function die() {
  const p = G.player;
  G.modal = true; setModal(true);
  openPanel(`<h3>Вы погибли</h3>
    <div style="font-size:12px;color:#a89878;margin-bottom:10px">Тело нашли прохожие. Имущество разграблено, но ты выживаешь... как-то.</div>
    <button id="respBtn" style="width:100%">Прийти в себя</button>`);
  document.getElementById('respBtn').onclick = () => {
    const loss = Math.round(gold * .25);
    addGold(-loss);
    clearAll();
    for (const [id] of [...stolen]) removeItem(id, countItem(id));
    p.hp = p.maxHp * .6; p.stam = p.maxStam;
    const s = nearestSett(p.x);
    p.x = s.x; p.y = 184;
    closePanel(); G.modal = false; setModal(false);
    toast('Потеряно ' + loss + ' гр. Возрождение: ' + s.name, 'bad');
  };
}
function nearestSett(x) {
  let best = SETTS[0], bd = 1e9;
  for (const s of SETTS) { const d = Math.abs(s.x - x); if (d < bd) { bd = d; best = s } }
  return best;
}
G.arrestPlayer = (g) => {
  if (G.arrested) return;
  G.arrested = true;
  const v = verdict();
  const p = G.player;
  let jail = v.jail;
  let fine = v.fine;
  if (fine > 0 && gold < fine) { jail = Math.max(jail, 30); fine = 0 }
  if (fine > 0) addGold(-fine);
  G.modal = true; setModal(true);
  if (jail > 0) {
    openPanel(`<div id="jailBox"><h3>Темница</h3>
      <div class="cell">⛓ ⛓ ⛓</div>
      <div style="font-size:12px;color:#a89878">${v.msg}${fine ? ' · штраф ' + fine + ' гр.' : ''}</div>
      <div id="jailT" style="font-size:22px;color:#e8d9a8;margin:10px">${jail} мин</div>
      <div style="font-size:11px;color:#6a5a42">Время летит в темнице...</div></div>`);
    G.jailT = jail * .5;
    T.speed = 40;
  } else {
    openPanel(`<div id="jailBox"><h3>Стража</h3>
      <div style="font-size:12px;color:#a89878;margin:8px">${v.msg}${fine ? '. Штраф: ' + fine + ' гр.' : ''}</div>
      <button id="freeBtn" style="width:100%;margin-top:8px">Отпустить</button></div>`);
    document.getElementById('freeBtn').onclick = () => {
      clearAll();
      for (const [id] of [...stolen]) removeItem(id, countItem(id));
      closePanel(); G.modal = false; setModal(false); G.arrested = false;
      toast('Отпущен. Следи за языком.', 'good');
    };
    return;
  }
  setTimeout(() => { G.arrested = false }, 100);
};
function togglePause(open) {
  if (panelOpen() && open !== false) return;
  const el = document.getElementById('pause');
  const show = open === true ? true : !el.classList.contains('hidden') ? false : true;
  el.classList.toggle('hidden', !show);
}
/* ---------- interactions ---------- */
function nearestDoor() {
  const p = G.player;
  let best = null, bd = 26;
  for (const d of world.doors) {
    if (Math.abs(d.x - p.x) < bd && p.y < 180) { const dd = Math.abs(d.x - p.x); if (dd < bd) { bd = dd; best = d } }
  }
  return best;
}
function nearestNode() {
  const p = G.player;
  let best = null, bd = 30;
  for (const n of world.nodes) {
    if (n.taken > G.AT) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bd) { bd = d; best = n }
  }
  return best;
}
function nearestJob() {
  const p = G.player;
  let best = null, bd = 64;
  for (const j of world.jobs) {
    const d = Math.hypot(j.x - p.x, j.y - p.y);
    if (d < bd) { bd = d; best = j }
  }
  return best;
}
function nearestFire() {
  const p = G.player;
  for (const d of world.dyns) if (d.t === 'fire' && Math.hypot(d.x - p.x, d.y - p.y) < 44) return d;
  return null;
}
function nearestWell() {
  const p = G.player;
  for (const w of world.wells) if (Math.abs(w.x - p.x) < 46 && Math.abs(w.y - p.y) < 40) return w;
  return null;
}
function nearestStall() {
  const p = G.player;
  for (const s of world.stalls) if (Math.abs(s.x - p.x) < 66 && Math.abs(s.y - p.y) < 60) return s;
  return null;
}
function nearestCorpse() {
  const p = G.player;
  for (const c of G.corpses) if (!c.looted && Math.hypot(c.x - p.x, c.y - p.y) < 36) return c;
  return null;
}
function computeInteract() {
  const p = G.player;
  let hint = '';
  G.interact = null;
  if (G.mode === 'indoor') {
    const I = G.indoor;
    if (p.x < 52) { G.interact = { label: 'Выйти на улицу', fn: exitHouse }; hint = 'E — выйти' }
    else {
      const cont = I.interior.containers.find(c => !c.looted && Math.hypot(c.x - p.x, c.y - p.y) < 40);
      if (cont) { G.interact = { label: 'Обыскать ' + cont.name, fn: () => stealContainer(cont) }; hint = 'E — обыскать ' + cont.name + ' (кража!)' }
      else if (Math.hypot(I.interior.bedPos.x - p.x, I.interior.bedPos.y - p.y) < 46) {
        G.interact = { label: 'Спать', fn: sleepHere }; hint = isNight() ? 'E — спать до утра' : 'E — прилечь (но всё равно рано)';
      }
    }
    if (G.act) hint = actionHint();
    setHint(hint);
    return;
  }
  const door = nearestDoor();
  const doorClose = door && Math.abs(door.x - p.x) < 18;
  const node = nearestNode();
  const job = nearestJob();
  const well = nearestWell();
  const stall = nearestStall();
  const fire = nearestFire();
  const corpse = nearestCorpse();
  const npc = doorClose ? null : talkTargets(G);
  if (doorClose) {
    G.interact = { label: 'Войти', fn: () => enterHouse(door) };
    const h = world.houses.find(h => h.id === door.id);
    hint = 'E — войти в ' + (h && h.kind === 'tavern' ? 'трактир' : 'дом') + (isNight() ? ' (незаконно!)' : '');
  } else if (corpse) {
    G.interact = { label: 'Обыскать', fn: () => lootCorpse(corpse) };
    hint = 'E — обыскать труп' + (corpse.name ? ' (' + corpse.name + ')' : '');
  } else if (node) {
    const nm = { berry: 'ягоды', herb: 'травы', mushroom: 'грибы', log: 'дрова', flower: 'цветы', ore: 'руду' }[node.type] || 'ресурс';
    G.interact = { label: 'Собрать', fn: () => startGather(node) };
    hint = 'E — собрать ' + nm;
  } else if (job) {
    G.interact = { label: 'Работать', fn: () => startWork(job) };
    hint = 'E — работать: ' + job.name + ' (' + jobPay(job.kind) + ' гр. за подёнку)';
  } else if (npc) {
    G.interact = { label: 'Говорить', fn: () => { G.lastNpc = npc; openDialogue(npc, G) } };
    hint = 'E — поговорить с ' + npc.name;
  } else if (well) {
    G.interact = { label: 'Умыться', fn: washUp };
    hint = CR.blood ? 'E — смыть кровь с одежды' : 'E — напиться воды';
  } else if (stall) {
    G.interact = { label: 'Торговать', fn: () => openShop('merchant', G) };
    hint = 'E — торговаться у прилавка';
  } else if (fire) {
    G.interact = { label: 'Жарить мясо', fn: cookAtFire };
    hint = countItem('meat') > 0 ? 'E — пожарить мясо на костре' : 'E — погреться у костра';
  } else if (door) {
    G.interact = { label: 'Войти', fn: () => enterHouse(door) };
    const h = world.houses.find(h => h.id === door.id);
    hint = 'E — войти в ' + (h && h.kind === 'tavern' ? 'трактир' : 'дом') + (isNight() ? ' (незаконно!)' : '');
  }
  if (G.act) hint = actionHint();
  setHint(hint);
}
function actionHint() {
  const a = G.act;
  const pct = Math.min(100, Math.round(a.t / a.need * 100));
  return (a.type === 'gather' ? 'Собираем' : 'Работаем') + '... ' + pct + '%';
}
function doInteract() {
  if (panelOpen() || G.modal) return;
  if (G.interact) G.interact.fn();
}
function startGather(node) {
  G.act = { type: 'gather', node, t: 0, need: .8 };
}
function startWork(job) {
  G.act = { type: 'work', job, t: 0, need: 3.6, chunk: 0 };
}
function updateActions(dt) {
  if (!G.act) return;
  if (!isDown('use')) { G.act = null; return }
  const a = G.act;
  // must stay near
  const p = G.player;
  const src = a.type === 'gather' ? a.node : a.job;
  if (Math.hypot(src.x - p.x, src.y - p.y) > 70) { G.act = null; return }
  setAnim(p.actor, a.type === 'gather' ? 'work' : 'work');
  a.t += dt;
  if (a.t >= a.need) {
    if (a.type === 'gather') {
      const n = a.node;
      n.taken = G.AT + 100 + Math.random() * 80;
      const table = {
        berry: ['berries', 1, 3], herb: ['herb', 1, 2], mushroom: ['mushroom', 1, 2],
        log: ['wood', 2, 3], flower: ['herb', 1, 1], ore: ['ore', 1, 2]
      }[n.type] || ['herb', 1, 1];
      const q = table[1] + rnd(table[2] - table[1] + 1);
      addItem(table[0], q);
      toast('+' + q + ' ' + ITEMS[table[0]].n, 'good');
      addRep(.002);
      G.act = null;
    } else {
      const j = a.job;
      const pay = jobPay(j.kind);
      addGold(pay);
      const promo = addJobExp(j.kind, 9);
      a.t = 0;
      // bonus find
      if (Math.random() < .18) {
        const extra = j.kind === 'herb' ? 'herb' : j.kind === 'wood' ? 'wood' : j.kind === 'farm' ? (Math.random() < .5 ? 'berries' : 'bread') : 'bread';
        addItem(extra, 1);
        toast('+' + pay + ' гр. (найдено: ' + ITEMS[extra].n + ')', 'good');
      } else toast('+' + pay + ' гр. за подёнку', 'good');
      if (promo >= 0) { toast('ПОВЫШЕНИЕ: ' + RANKS[promo] + '!', 'good'); addRep(.05) }
      renderHotbar(G);
    }
  }
}
function washUp() {
  if (CR.blood) { CR.blood = false; toast('Кровь смыта.', 'good') }
  else toast('Вода холодная, но освежает.', '');
}
function cookAtFire() {
  if (countItem('meat') > 0) {
    removeItem('meat', 1); addItem('cooked_meat', 1);
    toast('Мясо пожарено. +20 к сытости', 'good');
    renderHotbar(G);
  } else toast('Жарить нечего. Охоться на зайцев.', '');
}
function lootCorpse(c) {
  c.looted = true;
  if (c.animal) {
    const st = ANIMAL_STATS[c.animal];
    addItem('meat', st.meat); addItem('hide', st.hide);
    toast('+' + st.meat + ' мясо, +' + st.hide + ' шкура', 'good');
  } else {
    const g = 3 + rnd(18);
    addGold(g);
    if (Math.random() < .4) addItem(pick(['bread', 'herb', 'berries', 'ring']), 1);
    toast('Найдено ' + g + ' гр. в карманах...', '');
    CR.blood = true;
  }
  renderHotbar(G);
}
/* ---------- houses ---------- */
function enterHouse(door) {
  const house = world.houses.find(h => h.id === door.id);
  if (!house) { toast('Дверь заперта.', 'bad'); return }
  const p = G.player;
  G.returnPos = { x: p.x, y: p.y };
  const interior = buildInterior(house);
  for (const c of interior.containers) if (world.looted.has(c.id)) c.looted = true;
  G.indoor = { house, interior };
  G.mode = 'indoor';
  p.inHouse = true;
  p.x = 60; p.y = 156;
  p.z = 0;
  // night break-in is a crime; daytime visiting is legal
  if (isNight()) {
    commitCrime('trespass');
    const seen = crimeEvent(G, 'trespass', door.x, door.y - 20);
    if (seen) toast('Тебя видели в окно!', 'bad');
  }
  // owner inside?
  const owner = house.kind === 'tavern'
    ? G.npcs.find(n => n.role === 'inn' && !n.dead)
    : G.npcs.find(n => n.home && n.home.id === house.id && n.inHouse && !n.dead);
  G.indoor.owner = owner || null;
  setHint('');
}
function exitHouse() {
  const p = G.player;
  const I = G.indoor;
  G.mode = 'world';
  p.x = G.returnPos.x; p.y = Math.min(WMAX - 4, G.returnPos.y + 8);
  p.inHouse = false;
  G.indoor = null;
  G.act = null;
}
function stealContainer(cont) {
  const I = G.indoor;
  cont.looted = true;
  world.looted.add(cont.id);
  const r = mulb(hash(cont.id));
  const loot = lootFor(cont.name === 'сундук' ? 'chest' : cont.name === 'бочка' ? 'barrel' : 'shelf', r);
  let got = [];
  for (const [id, q] of loot) {
    if (id === 'coin') { addGold(q); got.push(q + ' гр.') }
    else { addItem(id, q, true); got.push(q + '×' + ITEMS[id].n) }
  }
  toast('Украдено: ' + got.join(', '), 'bad');
  commitCrime('theft');
  const owner = I.owner;
  let seen = false;
  if (owner && !owner.dead) {
    const sleeping = owner.state === 'sleep' || isNight();
    if (!sleeping) seen = canSee(owner, G.player.x, G.player.y, 170, false);
  }
  if (seen) { crimeEvent(G, 'theft', cont.x, cont.y); toast('Хозяйка всё видела!', 'bad') }
  CR.stolen = stolenCount();
  renderHotbar(G);
}
function sleepHere() {
  const h = hour();
  if (h >= 6 && h < 20) { toast('Спать рано. Работа ждёт.', ''); return }
  const till = h >= 20 ? (24 - h + 6) : (6 - h);
  skipHours(till);
  G.player.hp = Math.min(G.player.maxHp, G.player.hp + 40);
  G.player.stam = G.player.maxStam;
  toast('Вы проспали до утра (+' + Math.round(till) + ' ч).', 'good');
}
G.sleepTillMorning = () => {
  const h = hour();
  const till = h >= 6 && h < 20 ? (24 - h + 6) : (h >= 20 ? 24 - h + 6 : 6 - h);
  skipHours(till);
  G.player.hp = Math.min(G.player.maxHp, G.player.hp + 50);
  G.player.stam = G.player.maxStam;
  closePanel();
  toast('Вы проспали до утра.', 'good');
};
/* ---------- indoor update ---------- */
function updateIndoor(dt) {
  const p = G.player;
  const I = G.indoor;
  let vx = 0, vy = 0;
  if (isDown('left')) vx -= 1;
  if (isDown('right')) vx += 1;
  if (isDown('up')) vy -= 1;
  if (isDown('down')) vy += 1;
  p.sneaking = isDown('sneak');
  p.running = false;
  const spd = p.sneaking ? 30 : 58;
  p.moving = !!(vx || vy);
  const nx = p.x + vx * spd * dt;
  if (nx > 34 && nx < I.interior.iw - 10) p.x = nx;
  const ny = p.y + vy * spd * .6 * dt;
  p.y = clampf(ny, IWALK0, IWALK1);
  if (vx) p.facing = vx > 0 ? 1 : -1;
  const busy = p.actor.anim === 'attack';
  if (!busy) {
    if (p.moving) setAnim(p.actor, 'walk');
    else if (p.sneaking) setAnim(p.actor, 'crouch');
    else setAnim(p.actor, 'idle');
  }
  if (wasPressed('attack') && p.actor.anim !== 'attack') startAttack();
  if (p.actor.anim === 'attack' && !p.attackDone && p.actor.animT >= p.atkT) { p.attackDone = true; resolveHitIndoor() }
  if (wasPressed('use')) doInteract();
  if (wasPressed('esc')) togglePause(true);
  if (wasPressed('bag')) openInventory(G);
  // owner behavior
  const owner = I.owner;
  if (owner) {
    const night = hour() >= 20 || hour() < 6;
    owner.state = night ? 'sleep' : 'talk-stand';
    if (night) { owner.x = I.interior.bedPos.x; owner.y = I.interior.bedPos.y; setAnim(owner.actor, 'sleep') }
    else { owner.x = I.interior.ownerPos.x; owner.y = I.interior.ownerPos.y; setAnim(owner.actor, 'idle'); owner.dir = p.x > owner.x ? 1 : -1 }
    tickPose(owner.actor, dt);
  }
}
function resolveHitIndoor() {
  const I = G.indoor;
  const owner = I.owner;
  if (owner && !owner.dead && Math.abs(owner.x - G.player.x) < 60) {
    const p = G.player;
    owner.hp -= (p.wtDrawn && p.weaponId ? ITEMS[p.weaponId].wt === 0 ? 16 : 9 : 6);
    blood(owner.x, owner.y - 30);
    CR.blood = true;
    if (owner.hp <= 0) { owner.dead = true; setAnim(owner.actor, 'dead'); G.corpses.push({ x: owner.x, y: owner.y, app: owner.app, outfit: owner.outfit, t: 0, found: false, human: true, looted: false, name: owner.name, indoor: true }); commitCrime('murder'); crimeEvent(G, 'murder', owner.x, owner.y); toast('Хозяин убит...', 'bad') }
    else { commitCrime('assault'); crimeEvent(G, 'assault', owner.x, owner.y); owner.state = 'flee'; toast('Хозяин набросился на тебя!', 'bad') }
  } else spark(G.player.x + G.player.facing * 30, G.player.y - 30, [220, 220, 200]);
}
/* ---------- bodies / evidence ---------- */
function bodyDiscovery(dt) {
  const p = G.player;
  for (const c of G.corpses) {
    c.t += dt;
    if (!c.found && c.human && !c.indoor) {
      for (const n of G.npcs) {
        if (n.dead || n.hidden || n.inHouse) continue;
        if (Math.hypot(n.x - c.x, n.y - c.y) < 130 && canSee(n, c.x, c.y, 140, false)) {
          c.found = true;
          toast('Кто-то нашёл труп!', 'bad');
          for (const g of G.npcs) if (g.role === 'guard' && !g.dead) alertGuard(G, g, c.x, c.y, 'murder');
          if (n.role !== 'guard') { n.state = 'flee'; n.panic = 6; n.fleeFrom = c; setAnim(n.actor, 'fear') }
          // if player loitering nearby — instant ID
          if (Math.hypot(p.x - c.x, p.y - c.y) < 90) { CR.known = true; addSuspicion(60) }
          break;
        }
      }
    }
    if (c.t > 480) c.found = true; // fades away eventually
  }
}
function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const q = G.particles[i];
    q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 200 * dt;
    if (q.t > q.life) G.particles.splice(i, 1);
  }
}
function updateDecals(dt) {
  for (let i = G.decals.length - 1; i >= 0; i--) {
    const d = G.decals[i];
    d.t += dt;
    if (d.t > 300) G.decals.splice(i, 1);
  }
}
function blood(x, y) {
  for (let i = 0; i < 8; i++) G.particles.push({ x, y, vx: (Math.random() - .5) * 90, vy: -30 - Math.random() * 70, t: 0, life: .5 + Math.random() * .4, c: Math.random() < .5 ? [170, 24, 24] : [110, 12, 16] });
  G.decals.push({ x: x + (Math.random() - .5) * 10, y: Math.max(WMIN + 4, Math.min(WMAX, y + 26)), t: 0, r: 3 + Math.random() * 4 });
}
function spark(x, y, c) {
  for (let i = 0; i < 4; i++) G.particles.push({ x, y, vx: (Math.random() - .5) * 60, vy: -20 - Math.random() * 40, t: 0, life: .3, c });
}
/* ================= rendering ================= */
function renderWorld(dt) {
  const p = G.player;
  const o = makeSky(hour(), T.weather);
  o.at = G.AT;
  // lightning
  if (o.storm && G.flash <= 0 && Math.random() < dt * .4) G.flash = .8;
  G.flash = Math.max(0, G.flash - dt * 3);

  if (G.mode === 'indoor') { renderIndoor(o); return }

  buf.fill(0xFFFFFFFF);
  drawSky(o, G.flash);
  drawStars(o); drawSun(o); drawMoon(o);
  drawClouds(o, G.clouds, G.AT, G.cam.x);
  const cam = G.cam.x;
  blitLayer(layers.far, cam, .25, .5, o.haze);
  blitLayer(layers.mid, cam, 1, .07, o.haze);
  blitLayer(layers.ground, cam, 1, 0, o.haze);
  // pre-light dyns (part of mid)
  for (const d of world.dyns) {
    const sx = d.x - cam;
    if (sx < -140 || sx > W + 140) continue;
    if (d.t === 'smoke' || d.t === 'flag' || d.t === 'sign' || d.t === 'mill') drawDynPre(d, sx);
  }
  // nodes & decals (screen space overlay)
  drawNodes(cam);
  drawDecals(cam);
  // entities
  const ents = [];
  for (const n of G.npcs) if (!n.hidden && n.x > cam - 80 && n.x < cam + W + 80) ents.push({ y: n.y, k: 'n', o: n });
  for (const a of G.animals) if (!a.dead && a.x > cam - 60 && a.x < cam + W + 60) ents.push({ y: a.y, k: 'a', o: a });
  for (const c of G.corpses) if (c.x > cam - 60 && c.x < cam + W + 60 && !c.indoor) ents.push({ y: c.y, k: 'c', o: c });
  ents.push({ y: p.y, k: 'p', o: p });
  ents.sort((a, b) => a.y - b.y);
  const eo = (performance.now() % 3800) < 130 ? .2 : 1;
  const tags = [];
  for (const e of ents) {
    if (e.k === 'n') {
      const n = e.o;
      drawActor(n.actor, n.x - cam, n.y, eo);
      if (Math.abs(n.x - p.x) < 60 && n.role === 'guard') tags.push([n.x - cam, n.y - 74, '🛡']);
    } else if (e.k === 'a') {
      drawAnimalSprite(e.o, e.o.x - cam, e.o.y);
    } else if (e.k === 'c') {
      const c = e.o;
      drawCorpse(c.x - cam, c.y, c.app, c.outfit, true);
    } else {
      drawActor(p.actor, p.x - cam, p.y - p.z, eo);
      if (p.sneaking) tags.push([p.x - cam, p.y - 78 - p.z, '🤫']);
    }
  }
  // foreground layer
  blitLayer(layers.fore, cam, 1.12, 0, o.haze);
  // particles
  for (const q of G.particles) {
    const sx = q.x - cam;
    if (q.t > q.life * .7 && ((q.x + q.y) & 1)) continue;
    ddot(sx, q.y, 1.2, q.c);
  }
  lightingPass(o);
  // emissive
  drawWindowGlows(world.glows, cam, o.night);
  for (const d of world.dyns) {
    const sx = d.x - cam;
    if (sx < -120 || sx > W + 120) continue;
    if (d.t === 'fire' || d.t === 'lamp') drawDynPost(d, sx, o.night);
  }
  if (G.flash > .2) {
    for (let i = 0; i < W * H; i += 3) { const v = buf[i]; const r = Math.min(255, (v & 255) + 90), g = Math.min(255, ((v >> 8) & 255) + 90), b = Math.min(255, ((v >> 16) & 255) + 90); buf[i] = (255 << 24) | (b << 16) | (g << 8) | r }
  }
  drawWeather(o, G.AT);
  drawBirds(o, G.AT, cam, world.bird);
  present();
  for (const t of tags) tag(t[0], t[1], t[2]);
  drawMinimap(G);
}

function tag(x, y, t) {
  // simple 1-bit-ish emoji tag via ctx (drawn after present? no — draw via font on ctx)
  ctx.save();
  ctx.font = '10px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillText(t, x + 1, y + 1);
  ctx.fillText(t, x, y);
  ctx.restore();
}
function drawNodes(cam) {
  for (const n of world.nodes) {
    if (n.taken > G.AT) continue;
    const sx = n.x - cam;
    if (sx < -30 || sx > W + 30) continue;
    nodeDraw(sx, n.gy, n.type);
  }
}
function nodeDraw(sx, gy, type) {
  // draw directly to buf using layer-like prims via a temp approach:
  nodeVisualBuf(sx, gy, type);
}
function nodeVisualBuf(x, gy, type) {
  // lightweight buf-space drawing of resource nodes
  if (type === 'berry') {
    gBegin();
    cap(x, gy - 14, x, gy - 2, 10, 7, (px_, py_) => {
      const v = hs(px_ * 3, py_ * 5);
      return v > .72 ? [86, 150, 70] : v > .3 ? [44, 104, 52] : [28, 74, 40];
    });
    gEnd([20, 40, 26]);
    for (let i = 0; i < 6; i++) {
      const a = hs(i, 11) * 6.28;
      ddot(x + Math.cos(a) * 6, gy - 8 + Math.sin(a) * 4, 1.3, i % 3 ? [214, 40, 52] : [244, 120, 60]);
    }
  } else if (type === 'herb') {
    for (let i = -2; i <= 2; i++) dline(x, gy, x + i * 2.4, gy - 7 - Math.abs(i), i % 2 ? [58, 120, 56] : [96, 160, 70]);
    ddot(x, gy - 9, 1.8, [235, 238, 245]);
  } else if (type === 'mushroom') {
    ddot(x - 3, gy - 3, 2.4, [196, 48, 44]);
    ddot(x - 3, gy - 1, 1.4, [236, 226, 200]);
    ddot(x + 4, gy - 2, 1.8, [196, 48, 44]);
  } else if (type === 'log') {
    gBegin();
    cap(x - 9, gy - 4, x + 9, gy - 4, 4, 3.4, (px_, py_) => ((px_ + py_) % 4 === 0 ? [110, 78, 46] : [96, 66, 40]));
    gEnd([54, 38, 24]);
    ddot(x + 9, gy - 4, 3, [140, 104, 62]);
  } else if (type === 'flower') {
    for (let i = -1; i <= 1; i++) {
      dline(x + i * 5, gy, x + i * 5, gy - 5, [70, 140, 60]);
      ddot(x + i * 5, gy - 6, 1.5, [[240, 200, 80], [230, 110, 140], [240, 240, 250]][i + 1]);
    }
  } else if (type === 'ore') {
    gBegin();
    cap(x, gy - 7, x, gy, 7, 6, (px_, py_) => { const v = hs(px_, py_); return v > .7 ? [150, 146, 144] : [122, 118, 116] });
    gEnd([70, 68, 66]);
    ddot(x - 2, gy - 5, 1.3, [220, 190, 90]);
    ddot(x + 3, gy - 4, 1.1, [220, 190, 90]);
  }
}
function drawDecals(cam) {
  for (const d of G.decals) {
    const sx = d.x - cam;
    if (sx < -20 || sx > W + 20) continue;
    const fade = d.t > 240 ? 1 - (d.t - 240) / 60 : 1;
    if (fade <= 0) continue;
    const c = [Math.round(120 * fade + 40), Math.round(16 * fade + 10), Math.round(18 * fade + 10)];
    for (let i = 0; i < 5; i++) {
      const a = hs(d.x + i, 7) * 6.28, r = hs(i, d.y) * d.r;
      ddot(sx + Math.cos(a) * r, d.y + Math.sin(a) * r * .5, 1.4, c);
    }
  }
}
function drawAnimalSprite(a, sx, sy) {
  const st = ANIMAL_STATS[a.kind];
  const c = st.col[a.seed % st.col.length];
  const dk = [c[0] * .65 | 0, c[1] * .65 | 0, c[2] * .65 | 0];
  const bob = Math.sin(G.AT * 8 + a.seed) * (a.moving !== false ? 1.4 : .4);
  gBegin();
  if (a.kind === 'hare') {
    cap(sx - 5, sy - 6 + bob, sx + 5, sy - 6 + bob, 4, 3.4, c);
    circle(sx + 5 * a.dir, sy - 9 + bob, 2.6, c);
    cap(sx + 5 * a.dir, sy - 11 + bob, sx + 5 * a.dir + a.dir, sy - 15 + bob, 1.1, .8, c);
    cap(sx + 4 * a.dir, sy - 11 + bob, sx + 4 * a.dir + a.dir * .6, sy - 15 + bob, 1, .7, c);
    cap(sx - 6 * a.dir, sy - 6 + bob, sx - 9 * a.dir, sy - 8 + bob, 2, 1.4, [230, 226, 220]);
  } else if (a.kind === 'deer') {
    cap(sx - 12, sy - 12 + bob, sx + 10, sy - 12 + bob, 7, 6, c);
    cap(sx + 10 * a.dir, sy - 16 + bob, sx + 15 * a.dir, sy - 22 + bob, 3.4, 2.6, c);
    circle(sx + 16 * a.dir, sy - 24 + bob, 3, c);
    // antlers
    dline(sx + 15 * a.dir, sy - 27 + bob, sx + 13 * a.dir, sy - 33 + bob, [90, 70, 48]);
    dline(sx + 15 * a.dir, sy - 27 + bob, sx + 18 * a.dir, sy - 33 + bob, [90, 70, 48]);
    dline(sx + 13 * a.dir, sy - 31 + bob, sx + 11 * a.dir, sy - 33 + bob, [90, 70, 48]);
    for (const lx of [-9, -4, 5, 9]) cap(sx + lx, sy - 8 + bob, sx + lx, sy, 1.6, 1.3, dk);
    ddot(sx + 17 * a.dir, sy - 24 + bob, .7, [30, 24, 20]);
  } else { // wolf
    cap(sx - 11, sy - 9 + bob, sx + 9, sy - 9 + bob, 5.6, 5, c);
    circle(sx + 11 * a.dir, sy - 12 + bob, 3.6, c);
    cap(sx + 13 * a.dir, sy - 11 + bob, sx + 16 * a.dir, sy - 10 + bob, 2, 1.4, c);
    cap(sx + 10 * a.dir, sy - 15 + bob, sx + 11 * a.dir, sy - 19 + bob, 1.6, 1, dk);
    cap(sx - 12, sy - 8 + bob, sx - 17, sy - 11 + bob, 2.4, 1.6, c);
    for (const lx of [-8, -3, 4, 8]) cap(sx + lx, sy - 6 + bob, sx + lx, sy, 1.7, 1.3, dk);
    ddot(sx + 13 * a.dir, sy - 13 + bob, .8, [240, 200, 60]);
  }
  gEnd([24, 20, 18]);
}
function renderIndoor(o) {
  const I = G.indoor;
  const p = G.player;
  buf.fill(pk([16, 12, 10]));
  const iw = I.interior.iw;
  const offX = iw <= W ? Math.floor((W - iw) / 2) : -Math.floor(clampf(p.x - W / 2, 0, iw - W));
  blitScreen(I.interior.L, offX);
  // entities
  const owner = I.owner;
  const eo = (performance.now() % 3800) < 130 ? .2 : 1;
  const list = [];
  if (owner && !owner.dead) list.push({ y: owner.y, o: owner });
  list.push({ y: p.y, o: p });
  list.sort((a, b) => a.y - b.y);
  for (const e of list) drawActor(e.o.actor, e.o.x + offX, e.o.y, eo);
  // owner corpse?
  for (const c of G.corpses) if (c.indoor) drawCorpse(c.x + offX, c.y, c.app, c.outfit, true);
  // particles indoor
  for (const q of G.particles) ddot(q.x + offX, q.y, 1.2, q.c);
  lightingPass(o);
  // fireplace & candles
  if (I.interior.fire) drawDynPost({ t: 'fire', x: 0, y: I.interior.fire.y, s: I.interior.fire.s, sp: 1 }, I.interior.fire.x + offX, Math.max(o.night, .35));
  for (const c of I.interior.candles) {
    const sx = c.x + offX;
    glow(sx, c.y, 14, [255, 200, 110], Math.max(.4, o.night), .35);
    ddot(sx, c.y, 1.2, [255, 236, 150]);
    ddot(sx, c.y - 2, .8, [255, 190, 80]);
  }
  drawWeather(o, G.AT);
  present();
}
/* ================= exposure for panels ================= */
G.refreshHud = () => { updateHUD(G); renderHotbar(G) };
G.wearItem = (id) => {
  const p = G.player;
  worn.top = id;
  const app = p.app;
  if (!id) {
    app.ch = 0;
    p.outfit = rollOutfit(app, 0);
    p.outfit.wt = p.weaponId ? ITEMS[p.weaponId].wt : 0;
  } else {
    const kind = ITEMS[id].wear;
    app.ch = app.fem ? 2 : 1;
    p.outfit = rollOutfit(app, 0);
    // apply preset over base
    const preset = wearPreset(kind, app);
    Object.assign(p.outfit, preset);
    p.outfit.wt = p.weaponId ? ITEMS[p.weaponId].wt : 0;
  }
  p.actor.outfit = p.outfit;
  p.actor.strands = null;
  toast(id ? 'Надето: ' + ITEMS[id].n : 'Одежда снята', 'good');
};
function wearPreset(kind, app) {
  // reuse outfitPreset from actor
  return outfitPresetRef(kind);
}
function outfitPresetRef(kind) { return outfitPreset(kind) }
G.equipWeapon = (id) => {
  const p = G.player;
  if (!id) {
    p.weaponId = null; p.wtDrawn = false; p.hasW = false; p.actor.hasW = false;
    p.outfit.wt = 0; worn.weapon = null;
    toast('Оружие убрано', '');
    renderHotbar(G);
    return;
  }
  p.weaponId = id;
  worn.weapon = id;
  p.outfit.wt = ITEMS[id].wt;
  p.wtDrawn = true; p.hasW = true; p.actor.hasW = true;
  setAnim(p.actor, 'use', swDraw, 1.3);
  toast('В руках: ' + ITEMS[id].n, 'good');
  renderHotbar(G);
};
