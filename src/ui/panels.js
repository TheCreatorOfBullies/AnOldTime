// dialogue / shop / inventory panels (pause the world while open)
import { inv, ITEMS, gold, addGold, removeItem, addItem, SHOPS, sellPrice, buyPrice, worn, stolen, jobRank, RANKS, jobs, jobPay, addRep, setRep, rep } from '../sys/inventory.js';
import { CR, bribeCost, payBribe, describeWanted } from '../sys/crime.js';
import { clockStr, isNight, hour, phaseName } from '../sys/time.js';
import { toast } from './hud.js';
import { clearEdges } from '../core/input.js';
export let modal = false;
export function setModal(v) { modal = !!v }
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Tab' && !$('panel').classList.contains('hidden')) ev.preventDefault();
});

const $ = id => document.getElementById(id);
let onCloseCb = null, activeNpc = null;
export function panelOpen() { return !$('panel').classList.contains('hidden') }
export function closePanel() {
  $('panel').classList.add('hidden');
  $('panel').innerHTML = '';
  clearEdges();
  if (activeNpc) { activeNpc.state = 'idle'; activeNpc.talkT = 0; activeNpc = null }
  const cb = onCloseCb; onCloseCb = null;
  if (cb) cb();
}
export function openPanel(html, onClose) {
  $('panel').innerHTML = html;
  $('panel').classList.remove('hidden');
  onCloseCb = onClose || null;
  clearEdges();
  return $('panel');
}
function opt(label, fn, sub) {
  const b = document.createElement('button');
  b.className = 'opt';
  b.innerHTML = label + (sub ? `<small>${sub}</small>` : '');
  b.onclick = fn;
  return b;
}
/* ---------------- dialogue ---------------- */
const RUMORS = [
  'Говорят, в лесу завелись волки. Не ходи там после заката.',
  'Кузнец в Кутне поднимает цены — опять.',
  'Стража сегодня особенно злая. Держи нос подальше.',
  'В трактире наливают честно. Обычно.',
  'Крестьяне из Липовы жалуются на засуху. Плохой год.',
  'Графская семья у замка не появлялась уже неделю...',
  'Слышал, кто-то ограбил амбар у Млынека. Ищут виноватого.',
  'Ночью в кустах что-то шевелится. Мышь, наверное. Большая.'
];
export function openDialogue(npc, G) {
  const p = G.player;
  const opts = [];
  const greet = isNight() ? 'Что тебе надо столько поздно?' : 'Доброго дня, путник.';
  opts.push([`💬 ${greet}`, () => openDialogue(npc, G), 'поздороваться']);
  if (npc.role === 'guard') {
    opts.push([`🛡️ Расскажи о законах`, () => infoGuard(npc, G), 'что можно, что нет']);
    if (CR.suspicion > 5 || CR.known) opts.push([`💰 Дать взятку (${bribeCost()} гр.)`, () => {
      if (gold >= bribeCost()) { addGold(-bribeCost()); payBribe(); toast('Взятка принята. Стража закрыла глаза.', 'good'); openDialogue(npc, G) }
      else toast('Не хватает грошей', 'bad');
    }, 'замять дело']);
    if (npc.jobKind) { }
  } else if (npc.role === 'merchant' || npc.role === 'stall') {
    opts.push([`🛒 Поторговать`, () => openShop('merchant', G), 'купить и продать']);
  } else if (npc.role === 'smith') {
    opts.push([`⚒️ Поторговать`, () => openShop('smith', G), 'оружие и доспехи']);
  } else if (npc.role === 'inn') {
    opts.push([`🍕 Купить еду и питьё`, () => openShop('tavern', G), 'хлеб, эль, мясо']);
    opts.push([`🛏 Снять постель (5 гр.) — до утра`, () => {
      if (gold >= 5) { addGold(-5); G.sleepTillMorning(); closePanel() } else toast('Нужно 5 грошей', 'bad');
    }, 'переждать ночь']);
    if (stolen.size > 0) opts.push([`🦹 Сбыть краденое (скупщик)`, () => fenceGoods(G), 'без вопросов, дешевле']);
  }
  // rumors
  opts.push([`🗣 Поговорить о делах`, () => {
    const r = RUMORS[Math.floor(Math.random() * RUMORS.length)];
    const extra = CR.crimes.filter(c => c.reported).length > 0 && Math.random() < .5
      ? ' И ещё: в городе ищут преступника. Будь осторожен.' : '';
    showSpeech(npc, r + extra, G);
  }, 'слухи']);
  if (npc.role === 'villager') {
    opts.push([`🌾 Спросить о работе`, () => showSpeech(npc, jobPay('farm') > 0
      ? `На поле платят ${jobPay('farm')} гр. за подёнку. Иди к загону — или к дровам в лес.` : 'Работы нет.', G), 'где заработать']);
  }
  opts.push([`👋 Прощай`, () => closePanel()]);
  const html = `<h3>${npc.name} <span class="pill">${npc.role === 'guard' ? 'стража' : npc.role === 'smith' ? 'кузнец' : npc.role === 'inn' ? 'трактирщик' : npc.role === 'merchant' || npc.role === 'stall' ? 'торговец' : 'крестьянин'}</span></h3><div id="dlgBody" style="font-size:12px;color:#a89878;margin-bottom:8px">${describeWanted() || (isNight() ? 'Ночь. Пора домой.' : 'Погода на дворе ' + phaseName().toLowerCase() + '.')}</div>`;
  const el = openPanel(html);
  const body = el.querySelector('#dlgBody');
  for (const [label, fn, sub] of opts) body.appendChild(opt(label, fn, sub));
  npc.state = 'talk'; npc.talkT = 999;
  activeNpc = npc;
}
function showSpeech(npc, text, G) {
  openDialogue(npc, G);
  const body = document.getElementById('dlgBody');
  const div = document.createElement('div');
  div.style.cssText = 'font-size:13px;color:#e6ddcc;background:#0d0b08;border:1px solid #4a3c2c;padding:8px;margin-bottom:8px;line-height:1.5';
  div.textContent = '«' + text + '»';
  body.insertBefore(div, body.firstChild);
}
function infoGuard(npc, G) {
  const lines = [
    'Закон прост: чужой дом — твоя беда, если тебя поймают внутри.',
    'Кража, драка, убийство — всё это к темнице или к штрафу.',
    'Кровь на одежде и краденое в сумке — улики. С ними не отвертишься.',
    'Нет улик и нет свидетелей — нет и преступления. Но мы всё видим.'
  ];
  showSpeech(npc, lines[Math.floor(Math.random() * lines.length)], G);
}
function fenceGoods(G) {
  let total = 0;
  for (const [id, q] of [...stolen]) {
    const v = Math.max(1, Math.round(sellPrice(id) * .7)) * q;
    removeItem(id, q); total += v;
  }
  addGold(total);
  CR.stolen = 0;
  toast('Скупщик взял краденое за ' + total + ' гр.', 'good');
  openShop('tavern', G);
}
/* ---------------- shop ---------------- */
export function openShop(shopId, G) {
  const shop = SHOPS[shopId];
  const html = `<h3>${shop.n}</h3><div id="shopTable"></div><div class="row" style="margin-top:10px"><button id="shopBack">← Назад</button></div>`;
  const el = openPanel(html, null);
  const tt = el.querySelector('#shopTable');
  function render() {
    let h = '<div style="color:#ffd76a;font-size:11px;margin-bottom:4px">КАКУПИТЬ</div>';
    for (const id of shop.sell) {
      const it = ITEMS[id]; if (!it) continue;
      const pr = buyPrice(id);
      h += `<tr><td>${it.icon} ${it.n}</td><td>${gold >= pr ? '' : '<span style="color:#a05050">'}${pr} гр.${gold >= pr ? '' : '</span>'}</td><td style="text-align:right"><button data-b="${id}" ${gold < pr ? 'disabled' : ''}>Купить</button></td></tr>`;
    }
    h += '<div style="color:#ffd76a;font-size:11px;margin:8px 0 4px">ПРОДАТЬ</div>';
    let any = false;
    for (const [id, q] of inv) {
      const it = ITEMS[id]; if (!it || !it.sell || q <= 0) continue;
      any = true;
      const v = sellPrice(id);
      const st = stolen.has(id) ? ' <span style="color:#e88">краденое</span>' : '';
      h += `<tr><td>${it.icon} ${it.n}${st} ×${q}</td><td>${v} гр.</td><td style="text-align:right"><button data-s="${id}">Продать</button></td></tr>`;
    }
    if (!any) h += '<div style="color:#6a5a42;font-size:11px">Продавать нечего.</div>';
    h += `<tr><td colspan="3" style="color:#ffd76a;text-align:right">В кармане: ${gold} гр.</td></tr>`;
    tt.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:12px">' + h + '</table>';
    tt.querySelectorAll('[data-b]').forEach(b => b.onclick = () => {
      const id = b.dataset.b, pr = buyPrice(id);
      if (gold < pr) return;
      addGold(-pr); addItem(id, 1);
      if (ITEMS[id].cat === 'wear' && !worn.top) { /* not auto-wear */ }
      toast('Куплено: ' + ITEMS[id].n, 'good'); render(); G.refreshHud();
    });
    tt.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
      const id = b.dataset.s, v = sellPrice(id);
      if (removeItem(id, 1)) {
        addGold(v);
        if (stolen.has(id)) { stolen.delete(id); CR.stolen = Math.max(0, CR.stolen - 1) }
        toast('Продано: ' + ITEMS[id].n + ' (+' + v + ' гр.)', 'good'); render(); G.refreshHud();
      }
    });
  }
  render();
  el.querySelector('#shopBack').onclick = () => { if (G.lastNpc) openDialogue(G.lastNpc, G); else closePanel() };
}
/* ---------------- inventory ---------------- */
export function openInventory(G) {
  const html = `<h3>Сумка</h3><div id="invBody"></div><div class="row" style="margin-top:10px"><button id="invClose">Закрыть (Tab)</button></div>`;
  const el = openPanel(html);
  const body = el.querySelector('#invBody');
  function render() {
    let h = `<div style="font-size:12px;color:#ffd76a;margin-bottom:6px">В кармане: ${gold} гр. · Репутация: ${Math.round(rep * 100)}%</div>`;
    if (inv.size === 0) h += '<div style="color:#6a5a42;font-size:12px">Пусто. Собирай ягоды, травы, грибы — и продавай.</div>';
    for (const [id, q] of inv) {
      const it = ITEMS[id]; if (!it) continue;
      const st = stolen.has(id) ? ' <span style="color:#e88">краденое</span>' : '';
      let act = '';
      if (it.cat === 'food') act = `<button data-use="${id}">Съесть</button>`;
      if (it.cat === 'wear') act = worn.top === id ? `<button data-off="1">Снять</button>` : `<button data-wear="${id}">Надеть</button>`;
      if (it.cat === 'weapon') act = worn.weapon === id ? `<button data-disarm="1">Убрать</button>` : `<button data-eq="${id}">В руки</button>`;
      h += `<div class="row" style="justify-content:space-between;align-items:center;border-bottom:1px solid #2a2118;padding:4px 0;margin:0">
        <span style="font-size:12px">${it.icon} ${it.n}${st} ×${q}</span><span>${act}</span></div>`;
    }
    body.innerHTML = h;
    body.querySelectorAll('[data-use]').forEach(b => b.onclick = () => {
      const id = b.dataset.use, it = ITEMS[id];
      if (removeItem(id, 1)) { G.player.hp = Math.min(G.player.maxHp, G.player.hp + (it.heal || 0)); toast('Съедено: ' + it.n, 'good'); render(); G.refreshHud() }
    });
    body.querySelectorAll('[data-wear]').forEach(b => b.onclick = () => { G.wearItem(b.dataset.wear); render() });
    body.querySelectorAll('[data-off]').forEach(b => b.onclick = () => { G.wearItem(null); render() });
    body.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { G.equipWeapon(b.dataset.eq); render() });
    body.querySelectorAll('[data-disarm]').forEach(b => b.onclick = () => { G.equipWeapon(null); render() });
  }
  render();
  el.querySelector('#invClose').onclick = closePanel;
}
