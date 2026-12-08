// Headless smoke test: stub DOM/canvas, boot the game, simulate play.
let failures = [];
const noop = () => {};
function makeCtx() {
  return new Proxy({}, {
    get(t, k) {
      if (k === 'canvas') return t._canvas || (t._canvas = { width: 480, height: 200 });
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'createImageData') return (w, h) => new ImageData(w, h);
      if (k === 'getImageData') return (x, y, w, h) => new ImageData(w, h);
      if (k in t) return t[k];
      return noop;
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}
function makeEl(id) {
  const el = {
    id, style: {}, dataset: {}, children: [],
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c) }, remove(c) { this._s.delete(c) },
      toggle(c, f) { if (f === undefined) { this._s.has(c) ? this._s.delete(c) : this._s.add(c) } else f ? this._s.add(c) : this._s.delete(c) },
      contains(c) { return this._s.has(c) }
    },
    _html: '',
    get innerHTML() { return this._html }, set innerHTML(v) { this._html = String(v) },
    textContent: '', value: '',
    width: 480, height: 200,
    onclick: null, onchange: null,
    getContext: () => makeCtx(),
    addEventListener: noop, removeEventListener: noop,
    appendChild(c) { this.children.push(c); c._parent = this; return c },
    querySelectorAll: () => [],
    querySelector(sel) {
      this._q = this._q || {};
      if (!this._q[sel]) this._q[sel] = makeEl(this.id + ' ' + sel);
      return this._q[sel];
    },
    focus: noop,
    remove() {
      if (this._parent) {
        const i = this._parent.children.indexOf(this);
        if (i >= 0) this._parent.children.splice(i, 1);
        this._parent = null;
      }
    },
    get firstChild() { return this.children[0] }
  };
  if (id === 'pause' || id === 'panel') el.classList.add('hidden');
  return el;
}
const els = {};
const listeners = { document: {}, window: {} };
globalThis.window = globalThis;
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.devicePixelRatio = 1;
globalThis.location = { reload: () => {} };
globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4) } };
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null },
  setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }
};
globalThis.document = {
  getElementById(id) { return els[id] || (els[id] = makeEl(id)) },
  createElement: (t) => makeEl(t),
  querySelectorAll: () => [],
  querySelector: () => null,
  addEventListener(ev, fn) { (listeners.document[ev] ||= []).push(fn) },
  removeEventListener: noop,
  body: makeEl('body'),
  documentElement: makeEl('html')
};
globalThis.addEventListener = (ev, fn) => { (listeners.window[ev] ||= []).push(fn) };
globalThis.removeEventListener = noop;

let rafQ = [];
globalThis.requestAnimationFrame = (fn) => { rafQ.push(fn); return rafQ.length };
function pump(n, dtMs = 16) {
  for (let i = 0; i < n; i++) {
    const q = rafQ; rafQ = [];
    now += dtMs;
    for (const fn of q) {
      try { fn(now) } catch (e) { failures.push('frame: ' + (e.stack || e)); return }
    }
  }
}
let now = 0;
function key(type, key, code) {
  const ev = { key, code: code || key, preventDefault: noop, repeat: false };
  for (const fn of (listeners.document[type] || [])) { try { fn(ev) } catch (e) { failures.push('key ' + type + ': ' + e) } }
  for (const fn of (listeners.window[type] || [])) { try { fn(ev) } catch (e) { failures.push('wkey ' + type + ': ' + e) } }
}
function fail(m) { failures.push(m) }

const t0 = Date.now();
const { boot } = await import('../src/game.js');
boot();
console.log('boot ok, state=', (await import('../src/game.js')).G.state);
pump(10);
if ((await import('../src/game.js')).G.state !== 'creation') fail('state not creation');

// change some creation options
key('click', 'x'); // no-op safety
els['startBtn'].onclick && els['startBtn'].onclick();
// startGame uses setTimeout(30) — wait real time
await new Promise(r => setTimeout(r, 300));
const g = (await import('../src/game.js')).G;
console.log('after start: state=', g.state, 'mode=', g.mode, 'npcs=', g.npcs.length, 'animals=', g.animals.length, 'houses=', (await import('../src/world/worldgen.js')).world.houses.length);
if (g.state !== 'play') fail('state not play after start');
pump(60);

// walk right for a while
key('keydown', 'd', 'KeyD');
pump(300);
key('keyup', 'd', 'KeyD');
console.log('player x=', g.player.x.toFixed(0), 'hp=', g.player.hp, 'gold=', (await import('../src/sys/inventory.js')).gold);

// sneak + talk attempt
key('keydown', 'c', 'KeyC');
pump(60);
key('keyup', 'c', 'KeyC');

// jump
key('keydown', ' ', 'Space'); key('keyup', ' ', 'Space');
pump(60);

// try enter nearest door: teleport next to first door
const w = (await import('../src/world/worldgen.js')).world;
const door = w.doors[0];
g.player.x = door.x; g.player.y = 172;
pump(3);
console.log('interact at door:', g.interact && g.interact.label);
key('keydown', 'e', 'KeyE'); key('keyup', 'e', 'KeyE');
pump(5);
console.log('mode after door use:', g.mode);
if (g.mode !== 'indoor') fail('did not enter house, mode=' + g.mode);
pump(30);
// walk left to exit zone and press E
g.player.x = 40; g.player.y = 156; pump(3);
key('keydown', 'e', 'KeyE'); key('keyup', 'e', 'KeyE');
pump(5);
if (g.mode !== 'world') fail('did not exit house, mode=' + g.mode);

// gather: teleport onto a node
const node = w.nodes.find(n => n.type === 'berry') || w.nodes[0];
g.player.x = node.x; g.player.y = node.y; pump(3);
key('keydown', 'e', 'KeyE');
pump(80);
key('keyup', 'e', 'KeyE');
const berries = (await import('../src/sys/inventory.js')).inv.get('berries');
console.log('after gather: berries=', berries);
if (!berries) fail('gather did not yield berries, interact=' + (g.interact && g.interact.label));

// attack swing
key('keydown', 'f', 'KeyF'); key('keyup', 'f', 'KeyF');
pump(40);

// open inventory
key('keydown', 'Tab', 'Tab'); key('keyup', 'Tab', 'Tab');
pump(5);
console.log('inventory open:', (await import('../src/ui/panels.js')).panelOpen());
key('keydown', 'Escape', 'Escape'); key('keyup', 'Escape', 'Escape');
pump(5);

// pause
key('keydown', 'Escape', 'Escape'); key('keyup', 'Escape', 'Escape');
pump(5);
console.log('pause hidden:', els['pause'].classList.contains('hidden'));
key('keydown', 'Escape', 'Escape'); key('keyup', 'Escape', 'Escape');
pump(5);

// force night + arrest flow
const time = await import('../src/sys/time.js');
time.setTime(22);
pump(60);
const crime = await import('../src/sys/crime.js');
crime.commitCrime('murder'); crime.CR.suspicion = 100; crime.CR.known = true;
g.arrestPlayer(g.npcs[0]);
pump(5);
console.log('jail panel open:', (await import('../src/ui/panels.js')).panelOpen());
// fast-forward jail
await new Promise(r => setTimeout(r, 100));
g.jailT = 0.15;
pump(40);
console.log('after jail: panel open =', (await import('../src/ui/panels.js')).panelOpen());

// long run for stability
key('keydown', 'd', 'KeyD');
pump(600);
key('keyup', 'd', 'KeyD');
pump(60);

// save / load
const saveM = await import('../src/sys/save.js');
const meta = { taken: [], looted: [...w.looted], prom: {} };
saveM.save(g.player, meta);
const raw = localStorage.getItem('anoldtime.save.v1');
console.log('saved bytes:', raw ? raw.length : 0);
if (!raw || raw.length < 100) fail('save missing/short');

// ===== phase 2: combat, work, theft, long run =====
async function ensureNoUi() {
  for (let i = 0; i < 8; i++) {
    if ((await import('../src/ui/panels.js')).panelOpen()) {
      if (g.jailT > 0) { g.jailT = 0.1; pump(20); continue }
      const fb = els['freeBtn'];
      if (fb && fb.onclick) { fb.onclick(); pump(3); continue }
      key('keydown', 'Escape', 'Escape'); key('keyup', 'Escape', 'Escape'); pump(3); continue;
    }
    if (!els['pause'].classList.contains('hidden')) {
      key('keydown', 'Escape', 'Escape'); key('keyup', 'Escape', 'Escape'); pump(3); continue;
    }
    break;
  }
}
const inv2 = await import('../src/sys/inventory.js');
// combat: one punch kills a weakened villager
const vic = g.npcs.find(n => n.role === 'villager' && !n.dead);
if (vic) {
  vic.hp = 1; vic.hidden = false; vic.inHouse = false;
  g.player.x = vic.x - 20; g.player.y = vic.y; g.player.facing = 1;
  g.player.stam = 100; g.player.sneaking = false;
  pump(3);
  key('keydown', 'f', 'KeyF');
  pump(2);
  key('keyup', 'f', 'KeyF');
  console.log('combat debug: anim=', g.player.actor.anim, 'facing=', g.player.facing, 'vic.hp=', vic.hp, 'vic.x=', vic.x.toFixed(0), 'px=', g.player.x.toFixed(0), 'dy=', (vic.y - g.player.y).toFixed(1));
  pump(40);
  if (!vic.dead) fail('attack did not kill weakened villager, hp=' + vic.hp);
  if (!g.corpses.length) fail('no corpse after kill');
  console.log('combat: victim dead=', vic.dead, 'corpses=', g.corpses.length,
    'crime=', JSON.stringify({ susp: (await import('../src/sys/crime.js')).CR.suspicion, blood: (await import('../src/sys/crime.js')).CR.blood }));
}
// post-combat cleanup: drop aggro, close any panel, clear corpses
g.corpses.forEach(c => c.looted = true); g.corpses.length = 0;
{
  const crime2 = await import('../src/sys/crime.js');
  crime2.CR.suspicion = 0; crime2.CR.wanted = 0; crime2.CR.known = false;
  for (const n of g.npcs) { n.state = 'idle'; n.alerted = false; n.panic = 0; n.hp = n.maxHp || 100 }
}
await ensureNoUi();
// helper defined below as function (hoisted)
// work: hold E on a farm job for ~5s
const job = w.jobs[0];
g.player.x = job.x; g.player.y = job.y; g.act = null;
pump(3);
const goldBefore = inv2.gold;
g.corpses.length = 0; // corpses of hunted hares may spawn anywhere
pump(2);
console.log('work corpses:', JSON.stringify(g.corpses.map(c => ({ x: +c.x.toFixed(0), y: c.y, human: !!c.human, animal: c.animal }))));
console.log('work pos:', +g.player.x.toFixed(0), g.player.y, 'job:', job && job.x, job && job.y);
console.log('work interact:', g.interact && g.interact.label, 'panelOpen:', (await import('../src/ui/panels.js')).panelOpen(), 'modal:', g.modal);
if (!g.interact || g.interact.label.indexOf('Работать') < 0) fail('work interact wrong: ' + (g.interact && g.interact.label));
key('keydown', 'e', 'KeyE');
pump(360); // ~5.7s
key('keyup', 'e', 'KeyE');
pump(5);
console.log('work: gold', goldBefore, '->', inv2.gold, 'job farm=', JSON.stringify(inv2.jobs.farm));
if (inv2.gold <= goldBefore) fail('work yielded no gold');
await ensureNoUi();
// indoor theft
const door2 = w.doors[1] || w.doors[0];
g.player.x = door2.x; g.player.y = 172; pump(3);
key('keydown', 'e', 'KeyE'); key('keyup', 'e', 'KeyE'); pump(5);
console.log('theft: mode=', g.mode, 'interact=', g.interact && g.interact.label, 'panel=', (await import('../src/ui/panels.js')).panelOpen());
if (g.mode !== 'indoor') fail('phase2 enter failed');
const cont = g.indoor && g.indoor.interior && g.indoor.interior.containers.find(c => !c.looted);
if (cont) {
  g.player.x = cont.x; g.player.y = cont.y; pump(3);
  key('keydown', 'e', 'KeyE'); key('keyup', 'e', 'KeyE'); pump(5);
  if (!cont.looted) fail('container not looted');
  console.log('theft: stolen map size=', (await import('../src/sys/inventory.js')).stolen.size,
    'looted set=', w.looted.size);
} else console.log('theft: no containers in this house (skip)');
// exit
g.player.x = 40; g.player.y = 156; pump(3);
key('keydown', 'e', 'KeyE'); key('keyup', 'e', 'KeyE'); pump(5);
if (g.mode !== 'world') fail('phase2 exit failed');
// long run: 3000 frames (~48s of game time, T.speed 1 = 48 game-seconds) — jump speed via time
const time2 = await import('../src/sys/time.js');
key('keydown', 'd', 'KeyD');
for (let i = 0; i < 30; i++) { time2.skipHours(1); pump(60) }
key('keyup', 'd', 'KeyD');
pump(120);
console.log('long run: hour=', time2.clockStr(), 'day=', (await import('../src/sys/time.js')).T.day,
  'player hp=', g.player.hp, 'x=', g.player.x.toFixed(0));
// load meta flow
const metaLoaded = saveM.loadMeta();
if (!metaLoaded || !metaLoaded.player) fail('loadMeta empty/bad');
console.log('loadMeta ok: pos=', JSON.stringify([metaLoaded.player.x, metaLoaded.player.y]), 'gold=', metaLoaded.gold, 'seed=', metaLoaded.seed);
console.log('\n=== RESULT ===');
if (failures.length) { console.log('FAILURES (' + failures.length + '):'); failures.slice(0, 12).forEach(f => console.log(' - ' + f)); process.exit(1) }
console.log('ALL SMOKE TESTS PASSED in', ((Date.now() - t0) / 1000).toFixed(1) + 's');
process.exit(0);
