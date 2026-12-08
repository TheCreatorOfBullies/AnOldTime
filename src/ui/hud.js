// HUD: clock, money, bars, hotbar, toasts, hints, minimap
import { clockStr, T, phaseName, isNight } from '../sys/time.js';
import { gold, inv, ITEMS, jobRank, RANKS, jobs, jobProgress, worn } from '../sys/inventory.js';
import { CR, describeWanted } from '../sys/crime.js';
import { WW, SETTS } from '../world/worldgen.js';

const $ = id => document.getElementById(id);
let mmCtx = null;
export function toast(msg, cls) {
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast' + (cls ? ' ' + cls : '');
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; setTimeout(() => el.remove(), 420) }, 2600);
  while (box.children.length > 4) box.firstChild.remove();
}
export function setHint(t) { $('hint').textContent = t || '' }
export function updateHUD(G) {
  const p = G.player;
  $('clock').innerHTML = 'День <b>' + T.day + '</b> · <b>' + clockStr() + '</b> <span style="color:#8a7a62">' + phaseName() + '</span>';
  $('money').textContent = gold;
  let tag = '';
  const jk = Object.keys(jobs)[0];
  if (jk && jobs[jk].exp > 0) tag = RANKS[jobRank(jk)];
  $('jobTag').textContent = tag;
  $('hpF').style.width = Math.max(0, p.hp / p.maxHp * 100) + '%';
  $('stF').style.width = Math.max(0, p.stam / p.maxStam * 100) + '%';
  $('hpT').textContent = Math.ceil(Math.max(0, p.hp)) + ' / ' + p.maxHp;
  const w = describeWanted();
  const wd = $('wanted');
  if (w) { wd.classList.remove('hidden'); wd.textContent = w + (CR.blood ? ' · 🩸 следы крови' : '') + (CR.stolen > 0 ? ' · 📦 краденое×' + CR.stolen : '') }
  else wd.classList.add('hidden');
}
export function renderHotbar(G) {
  const p = G.player;
  const bar = $('hotbar');
  const slots = [];
  slots.push(p.wtDrawn && p.weaponId ? { b: ITEMS[p.weaponId].icon, n: ITEMS[p.weaponId].n, u: '' } : { b: '✊', n: 'Кулаки', u: '' });
  const foods = ['bread', 'cheese', 'ale', 'cooked_meat', 'berries', 'mushroom'].filter(id => inv.has(id));
  for (const id of foods.slice(0, 4)) slots.push({ b: ITEMS[id].icon, n: ITEMS[id].n, u: inv.get(id) });
  if (worn.top) slots.push({ b: ITEMS[worn.top]?.icon || '👕', n: 'Надето', u: '' });
  bar.innerHTML = slots.map((s, i) => `<div class="slot" title="${s.n}"><b>${s.b}</b>${s.u !== '' ? `<u>${s.u}</u>` : ''}</div>`).join('');
}
export function drawMinimap(G) {
  const cv = $('minimap');
  if (!mmCtx) mmCtx = cv.getContext('2d');
  const ctx = mmCtx, W = cv.width, Hh = cv.height;
  ctx.fillStyle = 'rgba(20,16,12,.9)';
  ctx.fillRect(0, 0, W, Hh);
  // terrain strip
  for (let x = 0; x < W; x++) {
    const wx = x / W * WW;
    const bio = wx < 3600 || (wx > 17600 && wx < 21600) ? '#4a7a3a' :
      (wx < 7150 || (wx > 21600 && wx < 25200)) ? '#27502f' :
        wx < 11500 ? '#6a7a4a' : wx < 17600 ? '#7a6a44' : '#5a6a50';
    ctx.fillStyle = bio;
    ctx.fillRect(x, 4, 1, 6);
  }
  // water
  ctx.fillStyle = '#2a6aa8';
  ctx.fillRect(7150 / WW * W, 4, 3, 6);
  // settlements
  for (const s of SETTS) {
    ctx.fillStyle = s.kind === 'town' ? '#e8d9a8' : s.kind === 'castle' ? '#c8b060' : '#b0a070';
    ctx.fillRect(Math.round(s.x / WW * W) - 1, 3, 3, 8);
  }
  // player
  ctx.fillStyle = '#ff5040';
  ctx.fillRect(Math.round(G.player.x / WW * W), 5, 2, 4);
}
export function showHud(v) {
  for (const id of ['hud', 'bars', 'hotbar', 'hint', 'minimap']) $(id).classList.toggle('hidden', !v);
}
