// in-game clock: 10 real minutes = 1 game day (6 min day, 4 min night)
export const CYCLE = 600;      // seconds per full day
const DAY_PART = 360;          // 06:00 -> 18:00
const NIGHT_PART = 240;        // 18:00 -> 06:00

export const T = {
  cycle: 120,   // start 10:00
  day: 1,
  speed: 1,
  weather: { kind: 'clear', wind: 1 },
  nextWeather: null
};
export function tickTime(dt) {
  const before = hour();
  T.cycle += dt * T.speed;
  while (T.cycle >= CYCLE) {
    T.cycle -= CYCLE;
    T.day++;
    rollWeather();
  }
  const after = hour();
  // day rollover hooks happen on crossing 6:00
  if (before > after && after < 8) { /* new morning */ }
  return after;
}
export function hour() {
  if (T.cycle < DAY_PART) return 6 + T.cycle / (DAY_PART / 12);
  return 18 + (T.cycle - DAY_PART) / (NIGHT_PART / 12);
}
export function isNight() { const h = hour(); return h >= 18 || h < 6 }
export function clockStr() {
  const h = hour();
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}
export function skipHours(n) {
  // advance cycle instantly by n game hours
  T.cycle += n * (T.cycle < DAY_PART ? DAY_PART / 12 : NIGHT_PART / 12);
  while (T.cycle >= CYCLE) { T.cycle -= CYCLE; T.day++; rollWeather() }
}
export function setTime(h) {
  T.cycle = h <= 6 ? (h - 6 + 24) * (NIGHT_PART / 12) + DAY_PART - 24 * (NIGHT_PART / 12) : 0;
  // simple mapping: 6..18 -> day part
  if (h >= 6 && h <= 18) T.cycle = (h - 6) * (DAY_PART / 12);
  else if (h > 18) T.cycle = DAY_PART + (h - 18) * (NIGHT_PART / 12);
  else T.cycle = DAY_PART + (h + 6) * (NIGHT_PART / 12);
}
function rollWeather() {
  const r = Math.random();
  let kind = 'clear', wind = .6 + Math.random() * 1.4;
  if (r < .16) kind = 'cloudy';
  else if (r < .30) kind = 'rain';
  else if (r < .36) kind = 'fog';
  else if (r < .40) kind = 'storm';
  T.weather = { kind, wind };
}
export function phaseName() {
  const h = hour();
  if (h >= 5 && h < 8) return 'Рассвет';
  if (h >= 8 && h < 12) return 'Утро';
  if (h >= 12 && h < 17) return 'День';
  if (h >= 17 && h < 20) return 'Вечер';
  if (h >= 20 && h < 23) return 'Сумерки';
  return 'Ночь';
}
