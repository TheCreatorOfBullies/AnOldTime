// items, inventory, gold, jobs, shops
export const ITEMS = {
  berries: { n: 'Ягоды', cat: 'food', heal: 8, sell: 2, icon: '🍓' },
  mushroom: { n: 'Грибы', cat: 'food', heal: 6, sell: 3, icon: '🍄' },
  herb: { n: 'Травы', cat: 'misc', sell: 5, icon: '🌿' },
  wood: { n: 'Дрова', cat: 'misc', sell: 4, icon: '🪵' },
  meat: { n: 'Сырое мясо', cat: 'food', heal: 6, sell: 5, icon: '🥩' },
  cooked_meat: { n: 'Жареное мясо', cat: 'food', heal: 20, sell: 9, icon: '🍖' },
  hide: { n: 'Шкура', cat: 'misc', sell: 11, icon: '🟫' },
  bread: { n: 'Хлеб', cat: 'food', heal: 24, buy: 6, sell: 2, icon: '🍞' },
  cheese: { n: 'Сыр', cat: 'food', heal: 16, buy: 9, sell: 4, icon: '🧀' },
  ale: { n: 'Эль', cat: 'food', heal: 10, buy: 5, sell: 2, icon: '🍺' },
  rags: { n: 'Рубище', cat: 'wear', wear: 'rags', buy: 10, sell: 2, icon: '👕' },
  tunic: { n: 'Крестьянский кафтан', cat: 'wear', wear: 'tunic', buy: 35, sell: 10, icon: '🧥' },
  fine: { n: 'Суконная одежда', cat: 'wear', wear: 'fine', buy: 120, sell: 35, icon: '👗' },
  gambeson: { n: 'Стёганка', cat: 'wear', wear: 'gambeson', buy: 80, sell: 24, icon: '🦺' },
  mail: { n: 'Кольчуга', cat: 'wear', wear: 'mail', buy: 260, sell: 90, icon: '⛓️' },
  armor: { n: 'Латы', cat: 'wear', wear: 'armor', buy: 640, sell: 240, icon: '🛡️' },
  club: { n: 'Дубина', cat: 'weapon', wt: 2, dmg: 9, buy: 14, sell: 4, icon: '🪓' },
  dagger: { n: 'Кинжал', cat: 'weapon', wt: 1, dmg: 7, buy: 22, sell: 7, icon: '🗡️' },
  sword: { n: 'Меч', cat: 'weapon', wt: 0, dmg: 16, buy: 110, sell: 40, icon: '⚔️' },
  ring: { n: 'Перстень', cat: 'misc', sell: 60, icon: '💍' },
  icon: { n: 'Образ', cat: 'misc', sell: 45, icon: '📿' }
};
export const inv = new Map();      // id -> qty
export let gold = 30;
export let stolen = new Map();     // id -> qty flagged stolen
export const worn = { top: null, weapon: null }; // wear preset, weapon id

export function addItem(id, n = 1, isStolen) {
  inv.set(id, (inv.get(id) || 0) + n);
  if (isStolen) stolen.set(id, (stolen.get(id) || 0) + n);
  return true;
}
export function removeItem(id, n = 1) {
  const c = inv.get(id) || 0;
  if (c < n) return false;
  if (c === n) { inv.delete(id); stolen.delete(id) }
  else { inv.set(id, c - n); if (stolen.has(id)) stolen.set(id, Math.max(0, stolen.get(id) - n)) }
  return true;
}
export function countItem(id) { return inv.get(id) || 0 }
export function stolenCount() { let s = 0; for (const v of stolen.values()) s += v; return s }
export function clearStolen() { stolen.clear() }
export function addGold(n) { gold = Math.max(0, gold + n) }
export function setGold(n) { gold = Math.max(0, n) }
export function sellPrice(id) {
  const it = ITEMS[id]; if (!it) return 0;
  return Math.max(1, Math.round((it.sell || 1) * repMod()));
}
export function buyPrice(id) {
  const it = ITEMS[id]; if (!it) return 0;
  return Math.max(1, Math.round((it.buy || it.sell || 1) * (2 - repMod() * .5)));
}
export let rep = 0.6; // 0..1 reputation -> prices & pay
export function setRep(v) { rep = Math.max(.3, Math.min(1.2, v)) }
export function addRep(v) { setRep(rep + v) }
function repMod() { return .7 + rep * .5 }

/* ---------- jobs & ranks ---------- */
export const RANKS = ['Подёнщик', 'Работник', 'Опытный', 'Бригадир'];
export const jobs = {}; // kind -> {exp, paid}
export function jobOf(kind) { if (!jobs[kind]) jobs[kind] = { exp: 0, paid: 0 }; return jobs[kind] }
export function jobRank(kind) { const j = jobOf(kind); return Math.min(3, Math.floor(j.exp / 100)) }
export function jobPay(kind) {
  const base = { farm: 4, wood: 5, smith: 7, tavern: 6, herb: 6 }[kind] || 4;
  return Math.round(base * (1 + jobRank(kind) * .5) * (.7 + rep * .5));
}
export function addJobExp(kind, n) {
  const j = jobOf(kind);
  const before = Math.min(3, Math.floor(j.exp / 100));
  j.exp += n;
  const after = Math.min(3, Math.floor(j.exp / 100));
  return after > before ? after : -1; // -1 = no promotion
}
export function jobProgress(kind) { const j = jobOf(kind); return (j.exp % 100) / 100 }

/* ---------- shops ---------- */
export const SHOPS = {
  merchant: { n: 'Торговец', sell: ['bread', 'cheese', 'ale', 'rags', 'tunic', 'fine', 'herb'], buyCat: ['food', 'misc', 'wear'] },
  smith: { n: 'Кузнец', sell: ['club', 'dagger', 'sword', 'gambeson', 'mail', 'armor'], buyCat: ['misc'] },
  tavern: { n: 'Трактирщик', sell: ['bread', 'ale', 'cooked_meat'], buyCat: ['food'] }
};
export function sellValue(id) { // fence pays full, merchant less for stolen
  return sellPrice(id);
}
export function resetEconomy() {
  inv.clear(); stolen.clear(); gold = 30; rep = .6;
  for (const k in jobs) delete jobs[k];
  worn.top = null; worn.weapon = null;
  addItem('bread', 1);
}
