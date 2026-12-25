// Прогон ботов: баланс + строгая проверка столкновений.
// node tools/bot-sim.js [дней=10] [партий=6] [aspect=1]   (0.46 — телефон, 1 — квадрат, 1.78 — монитор)
const E = require('../js/logic.js'); const { Bot } = require('../js/bot.js');
const LEVELS = +process.argv[2] || 10, SEEDS = +process.argv[3] || 6, ASPECT = +process.argv[4] || 1, DT = 1 / 60;
function upgradesFor(n) { return { shoes: n >= 7 ? 2 : n >= 3 ? 1 : 0, cook: n >= 7 ? 2 : n >= 4 ? 1 : 0, stove: n >= 9 ? 2 : n >= 5 ? 1 : 0, patience: n >= 9 ? 2 : n >= 6 ? 1 : 0, tray: n >= 8 ? 1 : 0 }; }
const problems = new Map(); let frames = 0, touch = 0;
const bad = (m) => problems.set(m, (problems.get(m) || 0) + 1);
function check(g) {
  const ch = g.chef; frames++;
  const solid = (nav, o, r, who) => { for (const c of nav.circles) if (Math.hypot(o.x - c.x, o.z - c.z) < c.r + r - 0.03) bad(who + (c.t == null ? ' в растении/ведре' : ' в столе или стуле')); if (o.z > g.room.d - r + 0.03) bad(who + ' в стойке'); };
  solid(g.nav, ch, E.R.chef, 'повар');
  for (const c of g.customers) {
    if (c.state === 'walk' || c.state === 'leave' || c.state === 'queue') solid(g.navG, c, E.R.guest, 'гость');
    if (c.y < 0.05 && Math.hypot(c.x - ch.x, c.z - ch.z) < 0.5) touch++;
    if (!isFinite(c.x + c.z)) bad('NaN');
    if (c.table >= 0 && g.tables[c.table].cust !== c.id) bad('чужой стол');
  }
  if (ch.hands.length > g.handCap || g.pass.length > g.passCap || g.cooking.length > g.maxCooking) bad('переполнение');
}
function run(level, skill, seed) {
  const g = new E.Game({ level, seed: seed * 1000 + level, upgrades: upgradesFor(level), aspect: ASPECT }), bot = new Bot(skill, seed + 99);
  let stuck = 0, last = null;
  while (!g.done) {
    bot.step(g, DT); g.update(DT);
    for (const e of g.events) if (e.type === 'navfail') bad('путь не найден'); g.events.length = 0; check(g);
    stuck = g.chef.cur && g.chef.cur === last ? stuck + DT : 0; last = g.chef.cur; if (stuck > 9) { bad('повар застрял: ' + last.type + '/' + last.phase); stuck = -1e9; }
  }
  return Object.assign({ taps: bot.actions }, g.result);
}
const pad = (s, n) => String(s).padEnd(n), SK = ['pro', 'casual', 'slow'];
console.log(`aspect ${ASPECT}\n` + pad('день', 6) + SK.map((s) => pad(s + ': побед ★ монеты/цель ушли', 34)).join(''));
for (let L = 1; L <= LEVELS; L++) {
  let line = pad(L, 6);
  for (const sk of SK) { const a = { w: 0, st: 0, c: 0, l: 0 }; for (let s = 1; s <= SEEDS; s++) { const r = run(L, sk, s); a.w += r.win ? 1 : 0; a.st += r.stars; a.c += r.coins; a.l += r.lost; } line += pad(`${Math.round(a.w / SEEDS * 100)}%  ${(a.st / SEEDS).toFixed(1)}  ${Math.round(a.c / SEEDS)}/${E.levelConfig(L).goal}  ${(a.l / SEEDS).toFixed(1)}`, 34); }
  console.log(line);
}
console.log('кадров проверено: ' + frames + ', повар задел идущего гостя: ' + (touch / frames * 100).toFixed(2) + '%');
console.log('Проблемы: ' + (problems.size ? '\n' + [...problems].map(([k, v]) => `  ${k} ×${v}`).join('\n') : 'нет'));
