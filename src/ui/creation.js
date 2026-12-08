// character creation UI
import { SKINS, HAIRC, UNDS, BUILDS, FBUILDS, BW, wpick } from '../core/util.js';
import { hairStyleCount } from '../gfx/actor.js';

const $ = id => document.getElementById(id);
export function initCreation(onStart) {
  const app = { sk: 1, hc: 1, hs: 1, un: 3, pt: 0, bd: 1, ch: 0, fem: 0, beard: 2 };
  let gender = 'm';
  let version = 0;

  function row(el, items, cur, cb) {
    el.innerHTML = items.map((t, i) => `<button data-i="${i}" class="${i === cur ? 'on' : ''}">${t}</button>`).join('');
    el.querySelectorAll('button').forEach(b => b.onclick = () => { cb(+b.dataset.i); rebuild() });
  }
  function rebuild() {
    version++;
    app.fem = gender === 'f' ? 1 : 0;
    if (gender === 'f') app.bd = Math.min(3, app.bd);
    row($('cBuild'), gender === 'f' ? ['Худая', 'Норма', 'Пухлая', 'Полная'] : ['Худой', 'Норма', 'Крепкий', 'Полный', 'Тяжёлый'], app.bd, i => app.bd = i);
    row($('cSkin'), SKINS.map((_, i) => '●'), app.sk, i => app.sk = i);
    $('cSkin').querySelectorAll('button').forEach((b, i) => b.style.background = 'rgb(' + SKINS[i].join(',') + ')');
    row($('cHair'), HAIRC.map((_, i) => '●'), app.hc, i => app.hc = i);
    $('cHair').querySelectorAll('button').forEach((b, i) => b.style.background = 'rgb(' + HAIRC[i].join(',') + ')');
    const stN = gender === 'f' ? ['Гладкая', 'Распущена', 'Короткая', 'Хвост', 'Косы'] : ['Короткая', 'Взъерош.', 'Налысо', 'Длинная', 'Вверх', 'Лысый'];
    app.hs = Math.min(app.hs, stN.length - 1);
    row($('cStyle'), stN, app.hs, i => app.hs = i);
    const beardEl = $('cBeard');
    if (gender === 'f') { beardEl.innerHTML = '<span style="color:#6a5a42;font-size:11px">не растёт :)</span>'; $('cBeardN').textContent = '' }
    else {
      row(beardEl, ['Нет', 'Щетина', 'Усы', 'Борода', 'Длинная'], app.beard, i => app.beard = i);
      $('cBeardN').textContent = '';
    }
    row($('cUnd'), UNDS.map((_, i) => (i + 1)), app.un, i => app.un = i);
    $('cGender').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === gender));
    $('cName').value = $('cName').value || (gender === 'f' ? 'Катержина' : 'Генрих');
  }
  $('cGender').querySelectorAll('button').forEach(b => b.onclick = () => {
    gender = b.dataset.v;
    app.ch = 0;
    if (gender === 'f') { app.bd = Math.min(3, app.bd) } else app.beard = Math.min(4, app.beard);
    rebuild();
  });
  $('cRand').onclick = () => {
    gender = Math.random() < .5 ? 'm' : 'f';
    app.fem = gender === 'f' ? 1 : 0;
    app.sk = wpick([3, 8, 8, 5, 2]);
    app.hc = Math.floor(Math.random() * HAIRC.length);
    app.hs = Math.floor(Math.random() * (gender === 'f' ? 5 : 6));
    app.un = Math.floor(Math.random() * UNDS.length);
    app.pt = Math.floor(Math.random() * 3);
    app.bd = wpick(gender === 'f' ? BW[1] : BW[0]);
    app.beard = gender === 'f' ? 0 : wpick([3, 4, 3, 2, 1, 0]);
    rebuild();
  };
  $('startBtn').onclick = () => {
    app.ch = 0; app.fem = gender === 'f' ? 1 : 0;
    onStart({ app: Object.assign({}, app), name: ($('cName').value || 'Генрих').trim().slice(0, 14) });
  };
  $('cName').addEventListener('input', () => { version++ });
  rebuild();
  return { app, get: () => ({ app: Object.assign({}, app), name: ($('cName').value || 'Генрих').trim() }), ver: () => version };
}
