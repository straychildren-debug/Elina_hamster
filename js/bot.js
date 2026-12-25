/* Боты-игроки: нажимают ровно то же, что и живой игрок (гость, кнопка блюда, раздача, ведро). */
(function (root) {
  'use strict';
  const E = (typeof module !== 'undefined' && module.exports) ? require('./logic.js') : root.Elina;
  // react — время между нажатиями (сек), maxQ — сколько приказов держит в голове, err — шанс ошибки
  const SKILLS = { pro: { react: 0.35, maxQ: 4, err: 0 }, casual: { react: 0.9, maxQ: 3, err: 0.03 }, slow: { react: 1.7, maxQ: 2, err: 0.08 } };
  class Bot {
    constructor(skill, seed) { this.s = typeof skill === 'string' ? SKILLS[skill] : skill; this.rng = E.mulberry32(seed == null ? 7 : seed); this.cd = 0.6; this.actions = 0; }
    step(g, dt) { this.cd -= dt; if (this.cd > 0 || g.done) return null; const a = this.decide(g); if (a) { this.actions++; this.cd = this.s.react * (0.6 + 0.8 * this.rng()); } else this.cd = 0.15; return a; }
    decide(g) {
      const ch = g.chef; if (ch.tasks.length + (ch.cur ? 1 : 0) >= this.s.maxQ) return null;
      const wait = g.customers.filter((c) => c.state === 'order' || c.state === 'call').sort((a, b) => a.patience / a.pmax - b.patience / b.pmax);
      if (this.rng() < this.s.err) { const d = g.L.menu[Math.floor(this.rng() * g.L.menu.length)]; if (g.cmdCook(d)) return 'oops'; }
      if (ch.boostCd <= 0 && wait.length >= 3 && g.boost()) return 'boost';
      for (const c of wait) if (c.state === 'order' && g.planServe(c.id) && g.cmdTap(c.id)) return 'serve';
      for (const c of wait) if (c.state === 'order') for (const d of c.order) if (g.toCook(d) > 0 && g.canCook(d) && g.cmdCook(d)) return 'cook';
      for (const c of wait) if (c.state === 'call' && g.cmdTap(c.id)) return 'ask';
      // раздача или руки забиты ненужным — в ведро
      const junk = ch.hands.filter((d) => g.demand(d) === 0).length;
      if (junk && (g.projectedHands() >= g.handCap || !wait.length) && g.cmdTrash()) return 'trash';
      if (g.pass.length >= g.passCap && g.projectedHands() < g.handCap) for (const d of g.pass) if (g.demand(d) === 0 && g.cmdPickDish(d)) return 'pick';
      return null;
    }
  }
  const api = { Bot, SKILLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ElinaBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
