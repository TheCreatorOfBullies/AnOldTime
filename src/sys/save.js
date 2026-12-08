// localStorage save / load
import { inv, gold, stolen, worn, jobs, rep, setGold, setRep, addItem, removeItem, clearStolen } from './inventory.js';
import { T } from './time.js';
import { CR } from './crime.js';

const KEY = 'anoldtime.save.v1';
export function snapshot(player, meta) {
  return {
    v: 1,
    player: {
      x: player.x, y: player.y, hp: player.hp, stam: player.stam,
      app: player.app, outfit: player.outfit, name: player.name,
      hasW: !!player.hasW, wtDrawn: !!player.wtDrawn
    },
    inv: [...inv.entries()],
    stolen: [...stolen.entries()],
    gold, worn, jobs, rep,
    time: { cycle: T.cycle, day: T.day, weather: T.weather },
    crime: {
      suspicion: CR.suspicion, wanted: CR.wanted, known: CR.known, blood: CR.blood,
      murders: CR.murders, thefts: CR.thefts, trespass: CR.trespass, brawls: CR.brawls,
      crimes: CR.crimes.slice(-20)
    },
    taken: meta.taken,
    looted: meta.looted,
    prom: meta.prom,
    seed: meta.seed
  };
}
export function restore(data, player) {
  const p = data.player;
  player.x = p.x; player.y = p.y; player.hp = p.hp; player.stam = p.stam;
  player.app = p.app; player.outfit = p.outfit; player.name = p.name;
  player.hasW = p.hasW; player.wtDrawn = p.wtDrawn;
  inv.clear(); clearStolen();
  for (const [k, v] of data.inv) inv.set(k, v);
  for (const [k, v] of (data.stolen || [])) stolen.set(k, v);
  setGold(data.gold); setRep(data.rep ?? .6);
  Object.assign(worn, data.worn || {});
  for (const k in (data.jobs || {})) jobs[k] = data.jobs[k];
  T.cycle = data.time.cycle; T.day = data.time.day; T.weather = data.time.weather || { kind: 'clear', wind: 1 };
  Object.assign(CR, { suspicion: 0, wanted: 0, known: false, blood: false, crimes: [], murders: 0, thefts: 0, trespass: 0, brawls: 0 });
  Object.assign(CR, data.crime || {});
  return data;
}
export function save(player, meta) {
  try { localStorage.setItem(KEY, JSON.stringify(snapshot(player, meta))); return true }
  catch (e) { console.warn('save failed', e); return false }
}
export function loadMeta() {
  try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null }
  catch (e) { return null }
}
export function wipe() { try { localStorage.removeItem(KEY) } catch (e) { } }
