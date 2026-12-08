// law & crime: suspicion, evidence, witnesses, punishment
import { isNight, hour } from './time.js';

export const CR = {
  suspicion: 0,        // 0..100 active attention on the player
  wanted: 0,           // accumulated severity of known crimes
  known: false,        // guards know you're a criminal
  blood: false,        // blood on clothes/weapon -> visible evidence
  stolen: 0,           // stolen goods carried (synced from inventory)
  crimes: [],          // {type, sev, t, reported}
  jailSec: 0,          // remaining jail seconds (real time in cell)
  releasedAt: 0,
  murders: 0, thefts: 0, trespass: 0, brawls: 0
};
export const SEV = {
  trespass: { s: 12, n: 'проникновение в чужой дом' },
  theft: { s: 22, n: 'кража' },
  brawl: { s: 15, n: 'драка' },
  assault: { s: 30, n: 'нападение' },
  murder: { s: 65, n: 'убийство' },
  poaching: { s: 18, n: 'браконьерство' },
  curfew: { s: 8, n: 'ночное шатание' }
};
export function commitCrime(type, silent) {
  const s = (SEV[type] || SEV.brawl).s;
  CR.crimes.push({ type, sev: s, t: Date.now(), reported: !!silent === false });
  if (type === 'murder') CR.murders++;
  if (type === 'theft') CR.thefts++;
  if (type === 'trespass') CR.trespass++;
  if (type === 'brawl' || type === 'assault') CR.brawls++;
  CR.wanted = Math.min(200, CR.wanted + s);
  return s;
}
export function reportCrime(type) {
  // make the latest crime of this type reported
  for (let i = CR.crimes.length - 1; i >= 0; i--) if (CR.crimes[i].type === type) { CR.crimes[i].reported = true; break }
  CR.suspicion = Math.min(100, CR.suspicion + (SEV[type] ? SEV[type].s : 20));
  CR.known = true;
}
export function addSuspicion(n) { CR.suspicion = Math.max(0, Math.min(100, CR.suspicion + n)) }
export function clearAll() {
  CR.suspicion = 0; CR.wanted = 0; CR.known = false; CR.blood = false;
  CR.crimes.length = 0; CR.murders = CR.thefts = CR.trespass = CR.brawls = 0;
}
export function hasEvidence() {
  return CR.blood || CR.stolen > 0 || CR.crimes.some(c => c.reported);
}
/* punishment verdict */
export function verdict() {
  const reported = CR.crimes.filter(c => c.reported).length;
  const sev = CR.crimes.reduce((a, c) => a + (c.reported ? c.sev : c.sev * .2), 0);
  const evid = (CR.blood ? 25 : 0) + Math.min(40, CR.stolen * 8);
  const score = sev + evid + reported * 5;
  if (score < 25) return { jail: 0, fine: Math.round(score * 3), msg: 'Недостаточно улик — вас отпустили' };
  if (score < 70) return { jail: 0, fine: 60 + Math.round(score * 4), msg: 'Штраф за ' + (CR.crimes.find(c => c.reported)?.type || 'проступок') };
  const jailMin = Math.min(90, Math.round(score / 6)); // game-minutes
  return { jail: jailMin, fine: 0, msg: 'Срок в темнице: ' + jailMin + ' мин' };
}
export function bribeCost() {
  return Math.round(30 + CR.suspicion * 2 + CR.wanted * .8);
}
export function payBribe() { CR.suspicion = 0; CR.wanted = Math.max(0, CR.wanted - 40); if (CR.wanted < 10) CR.known = false }
export function decay(dt, inTown) {
  // suspicion fades when hiding; blood dries
  if (CR.suspicion > 0) CR.suspicion = Math.max(0, CR.suspicion - dt * (inTown ? .4 : 1.2));
  if (CR.blood) { CR._bloodT = (CR._bloodT || 0) + dt; if (CR._bloodT > 240) { CR.blood = false; CR._bloodT = 0 } }
  if (CR.wanted > 0 && !CR.known) CR.wanted = Math.max(0, CR.wanted - dt * .05);
}
export function describeWanted() {
  if (CR.suspicion < 5 && !CR.known) return '';
  if (CR.known) return '🔴 Розыск: ' + Math.round(CR.suspicion) + '%';
  return '🟡 Подозрение: ' + Math.round(CR.suspicion) + '%';
}
