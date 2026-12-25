/* Elina — игровая логика (без отрисовки). Работает и в браузере, и в Node (для ботов).
   Координаты — план зала сверху, в «метрах»: x вправо (0 — середина), z от дальней стены к кухне. */
(function (root) {
  'use strict';

  const DISHES = {
    burger: { name: 'Бургер',  acc: 'бургер',  cook: 5.0, price: 10, station: 'pan' },
    pizza:  { name: 'Пицца',   acc: 'пиццу',   cook: 7.0, price: 13, station: 'oven' },
    coffee: { name: 'Кофе',    acc: 'кофе',    cook: 3.0, price: 6,  station: 'coffee' },
    soup:   { name: 'Суп',     acc: 'суп',     cook: 6.0, price: 11, station: 'pot' },
    salad:  { name: 'Салат',   acc: 'салат',   cook: 4.0, price: 9,  station: 'board' },
    cake:   { name: 'Кекс',    acc: 'кекс',    cook: 4.5, price: 12, station: 'oven' },
  };

  // ---------- размеры (радиусы на полу) ----------
  // радиусы повара и гостя — измеренная полуширина 3D-моделей (см. SCALE), а не «на глаз»
  const SCALE = { chef: 0.80, guest: 0.72 };
  const R = { table: 0.70, chair: 0.34, chef: 0.54, guest: 0.49, plant: 0.30, bin: 0.27 };
  const SEAT = { x: 0, z: -1.16 };                       // стул гостя за дальним краем стола
  const SIDE_CHAIRS = [{ x: -0.98, z: 0.14 }, { x: 0.98, z: 0.14 }];

  // Зал под пропорции экрана: aspect = ширина / высота
  function makeRoom(aspect, n) {
    let w, d;
    if (aspect < 0.68) { w = 7.9; d = 12.8; }
    else if (aspect < 1.25) { w = 11.8; d = 9.6; }
    else { w = 14.2; d = 9.5; }
    const cols = Math.min(n, w < 9 || n === 4 ? 2 : 3), rows = Math.ceil(n / cols);
    const z0 = 1.55, z1 = d - 1.25;                      // полоса, где стоят столы
    const cellH = (z1 - z0) / rows, cellW = Math.min(4.6, w / cols);
    const tables = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), c = i % cols;
      const x = (c - (inRow - 1) / 2) * cellW;
      const zc = z0 + cellH * (r + 0.5) + 0.42;          // центр стола (стул гостя — позади)
      // стул у стены ставим, только если за ним остаётся проход; в тесном зале боковых стульев нет — там расходятся двое
      const chairs = SIDE_CHAIRS.filter((s) => !(w < 9 && n > 4) && Math.abs(x + s.x) + R.chair + R.chef * 2 + 0.08 < w / 2);
      tables.push({ i, x, z: zc, chairs });
    }
    // стойка: станции слева направо, справа — раздача
    const span = Math.min(w - 0.5, 9.6), x0 = -span / 2, u = span / 7.4;
    const cz = d - 0.57;
    const at = (k) => ({ x: x0 + k * u, z: cz });
    const stations = { board: at(0.65), pan: at(1.80), pot: at(2.92), oven: at(4.05), coffee: at(5.02) };
    const pass = at(6.42), slots = [0, 1, 2, 3].map((i) => ({ x: pass.x + (i - 1.5) * 0.47 * u, z: d + 0.42 }));
    const doorX = -w / 2 + 1.55;
    const plants = [{ x: -w / 2 + 0.36, z: 0.42 }, { x: w / 2 - 0.36, z: 0.42 }];
    const bin = { x: Math.min(w / 2 - 0.34, span / 2 + 0.42), z: d - 0.34 };
    if (bin.x < span / 2) bin.z = d - 1.75;
    return {
      w, d, tables, stations, pass, slots, span, u, bin, binSpot: { x: bin.x - 0.86, z: Math.min(cz, bin.z) }, home: { x: at(3.5).x, z: d - 0.75 },
      door: { x: doorX, z: 0.62 }, outside: { x: doorX, z: -1.5 },
      queue: [0, 1, 2].map((i) => ({ x: doorX + 1.25 + i * 1.0, z: 0.60 })), plants,
    };
  }

  const LEVELS = [
    { tables: 3, menu: ['burger'],                                              dur: 75,  count: 8,  patience: 38, combo: 0,    rush: 0,    goal: 75 },
    { tables: 4, menu: ['burger', 'coffee'],                                    dur: 90,  count: 13, patience: 34, combo: 0.10, rush: 0.15, goal: 115 },
    { tables: 4, menu: ['burger', 'pizza', 'coffee'],                           dur: 105, count: 17, patience: 31, combo: 0.15, rush: 0.22, goal: 170 },
    { tables: 5, menu: ['burger', 'pizza', 'coffee', 'soup'],                   dur: 110, count: 20, patience: 29, combo: 0.18, rush: 0.26, goal: 215 },
    { tables: 5, menu: ['burger', 'pizza', 'coffee', 'soup'],                   dur: 120, count: 24, patience: 27, combo: 0.22, rush: 0.30, goal: 260 },
    { tables: 6, menu: ['burger', 'pizza', 'coffee', 'soup', 'salad'],          dur: 120, count: 27, patience: 26, combo: 0.25, rush: 0.32, goal: 280 },
    { tables: 6, menu: ['burger', 'pizza', 'coffee', 'soup', 'salad', 'cake'],  dur: 120, count: 29, patience: 25, combo: 0.28, rush: 0.34, goal: 310 },
  ];
  function levelConfig(n) {
    n = Math.max(1, n | 0);
    if (n <= LEVELS.length) return Object.assign({ n }, LEVELS[n - 1], { menu: LEVELS[n - 1].menu.slice() });
    const b = LEVELS[LEVELS.length - 1], k = n - LEVELS.length;
    return Object.assign({}, b, {
      n, menu: b.menu.slice(), count: b.count + Math.round(1.5 * k), patience: Math.max(20, b.patience - 0.5 * k),
      combo: Math.min(0.5, b.combo + 0.03 * k), rush: Math.min(0.45, b.rush + 0.02 * k), goal: b.goal + 9 * k,
    });
  }

  const UPGRADES = [
    { id: 'cook',     name: 'Острые ножи',     desc: 'Готовка быстрее на 12%',           max: 3, cost: [60, 120, 200] },
    { id: 'stove',    name: 'Новая конфорка',  desc: '+1 блюдо готовится одновременно',  max: 2, cost: [90, 180] },
    { id: 'shoes',    name: 'Кроссовки',       desc: 'Розовый нос бегает быстрее',       max: 3, cost: [50, 100, 170] },
    { id: 'patience', name: 'Уютный декор',    desc: 'Гости ждут дольше на 12%',         max: 3, cost: [70, 140, 220] },
    { id: 'tray',     name: 'Большой поднос',  desc: 'Носить сразу 3 блюда',             max: 1, cost: [150] },
  ];

  function mulberry32(a) {
    a = a >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeOrder(L, rng) {
    const m = L.menu, a = m[Math.floor(rng() * m.length)];
    if (m.length > 1 && rng() < L.combo) { let b; do { b = m[Math.floor(rng() * m.length)]; } while (b === a); return [a, b]; }
    return [a];
  }
  function buildSchedule(L, rng) {
    const items = [];
    for (let i = 0; i < L.count; i++) items.push(i > 0 && rng() < L.rush ? { rush: true, w: 1.4 + rng() * 0.8 } : { rush: false, w: 0.6 + rng() * 0.8 });
    items[0] = { rush: true, w: 0 };
    const span = L.dur * 0.86 - 1.2;
    let rushSum = 0, normSum = 0;
    for (const it of items) { if (it.rush) rushSum += it.w; else normSum += it.w; }
    const k = normSum > 0 ? Math.max(0, (span - rushSum) / normSum) : 0;
    let t = 1.2;
    let prev = -1;
    return items.map((it) => { t += it.rush ? it.w : it.w * k; let kind; do { kind = Math.floor(rng() * 6); } while (kind === prev); prev = kind; return { t, kind, order: makeOrder(L, rng) }; });
  }

  // ---------- навигация: A* по сетке, препятствия — стол и каждый стул отдельно ----------
  const CS = 0.12;
  class Nav {
    constructor(room, rad) {
      this.room = room; this.rad = rad;
      this.circles = [];
      for (const t of room.tables) {
        this.circles.push({ x: t.x, z: t.z, r: R.table, t: t.i }, { x: t.x + SEAT.x, z: t.z + SEAT.z, r: R.chair, t: t.i });
        for (const s of t.chairs) this.circles.push({ x: t.x + s.x, z: t.z + s.z, r: R.chair, t: t.i });
      }
      for (const p of room.plants) this.circles.push({ x: p.x, z: p.z, r: R.plant });
      this.circles.push({ x: room.bin.x, z: room.bin.z, r: R.bin });
      this.C = Math.ceil(room.w / CS); this.N = Math.ceil(room.d / CS);
      this.block = new Uint8Array(this.C * this.N);
      for (let r = 0; r < this.N; r++) for (let c = 0; c < this.C; c++) { const p = this.center(c, r); if (this.hit(p.x, p.z, 0.02)) this.block[r * this.C + c] = 1; }
    }
    center(c, r) { return { x: -this.room.w / 2 + (c + 0.5) * CS, z: (r + 0.5) * CS }; }
    cell(x, z) { return { c: Math.max(0, Math.min(this.C - 1, Math.floor((x + this.room.w / 2) / CS))), r: Math.max(0, Math.min(this.N - 1, Math.floor(z / CS))) }; }
    hit(x, z, pad) {
      const R0 = this.rad + (pad || 0), w = this.room;
      if (x < -w.w / 2 + R0 || x > w.w / 2 - R0 || z < R0 || z > w.d - R0) return true;
      for (const o of this.circles) { const dx = x - o.x, dz = z - o.z, rr = o.r + R0; if (dx * dx + dz * dz < rr * rr) return true; }
      return false;
    }
    lineFree(a, b) {
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.07));
      for (let i = 0; i <= n; i++) if (this.hit(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, 0)) return false;
      return true;
    }
    nearestFree(p) { return this.hit(p.x, p.z, 0) ? this.freeCell(p) : p; }
    freeCell(p) {
      const s = this.cell(p.x, p.z); let best = null, bd = 1e9;
      for (let rad = 1; rad < 14 && !best; rad++) for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
        const c = s.c + dc, r = s.r + dr; if (c < 0 || r < 0 || c >= this.C || r >= this.N || this.block[r * this.C + c]) continue;
        const q = this.center(c, r), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; }
      }
      return best || p;
    }
    // → { pts, len, ok }
    path(from, to) {
      const a = this.nearestFree(from), b = this.nearestFree(to);
      const pre = a === from ? [] : [a];
      const done = (pts, ok) => { let len = 0, p = from; for (const q of pts) { len += Math.hypot(q.x - p.x, q.z - p.z); p = q; } return { pts, len, ok }; };
      if (this.lineFree(a, b)) return done(pre.concat([b]), true);
      // точка может быть свободна, а её клетка сетки — нет: тогда выходим через соседнюю свободную
      const via = (p) => { const c = this.cell(p.x, p.z); return this.block[c.r * this.C + c.c] ? this.freeCell(p) : p; };
      const a2 = via(a), b2 = via(b); if (a2 !== a) pre.push(a2);
      const C = this.C, N = C * this.N, s = this.cell(a2.x, a2.z), g = this.cell(b2.x, b2.z), si = s.r * C + s.c, gi = g.r * C + g.c;
      const free = (i) => !this.block[i] || i === si || i === gi;
      const G = new Float32Array(N).fill(1e9), F = new Float32Array(N).fill(1e9), from_ = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
      const h = (i) => Math.hypot((i % C) - g.c, ((i / C) | 0) - g.r);
      const open = [si]; G[si] = 0; F[si] = h(si); let found = false;
      while (open.length) {
        let bi = 0; for (let k = 1; k < open.length; k++) if (F[open[k]] < F[open[bi]]) bi = k;
        const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
        if (cur === gi) { found = true; break; }
        if (closed[cur]) continue; closed[cur] = 1;
        const cc = cur % C, cr = (cur / C) | 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue; const nc = cc + dc, nr = cr + dr;
          if (nc < 0 || nr < 0 || nc >= C || nr >= this.N) continue;
          const ni = nr * C + nc; if (closed[ni] || !free(ni)) continue;
          if (dr && dc && (!free(cr * C + nc) || !free(nr * C + cc))) continue;
          const ng = G[cur] + (dr && dc ? 1.4142 : 1); if (ng < G[ni]) { G[ni] = ng; from_[ni] = cur; F[ni] = ng + h(ni); open.push(ni); }
        }
      }
      if (!found) return done(pre, false);
      const pts = []; for (let i = gi; i !== -1 && i !== si; i = from_[i]) pts.push(this.center(i % C, (i / C) | 0));
      pts.reverse(); if (b2 === b && pts.length) pts[pts.length - 1] = b; else pts.push(b);
      const out = []; let cur = a2, k = 0;
      while (k < pts.length) { let far = k; for (let j = pts.length - 1; j > k; j--) if (this.lineFree(cur, pts[j])) { far = j; break; } out.push(pts[far]); cur = pts[far]; k = far + 1; }
      return done(pre.concat(out), true);
    }
  }

  const countIn = (arr, d) => { let n = 0; for (const x of arr) if (x === d) n++; return n; };
  const turn = (o, a, dt, sp) => { let d = (a - o.dir) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; o.dir += d * Math.min(1, dt * (sp || 14)); };

  class Game {
    constructor(cfg) {
      cfg = cfg || {};
      this.n = cfg.level || 1; this.L = levelConfig(this.n);
      this.upg = Object.assign({ cook: 0, stove: 0, patience: 0, tray: 0, shoes: 0 }, cfg.upgrades || {});
      this.rng = mulberry32(cfg.seed == null ? (Date.now() & 0xffffff) : cfg.seed);
      this.t = 0; this.coins = 0; this.served = 0; this.lost = 0; this.nextId = 1; this.done = false; this.result = null;
      const rm = this.room = makeRoom(cfg.aspect || 1, this.L.tables);
      this.tables = rm.tables.map((t) => ({ i: t.i, x: t.x, z: t.z, cust: 0, plates: [] }));
      this.nav = new Nav(rm, R.chef); this.navG = new Nav(rm, R.guest);
      this.customers = []; this.cooking = []; this.pass = [];
      this.maxCooking = 2 + this.upg.stove; this.handCap = 2 + this.upg.tray; this.passCap = rm.slots.length;
      this.cookMul = 1 - 0.12 * this.upg.cook;
      this.patience = this.L.patience * (1 + 0.12 * this.upg.patience);
      // большой зал — шаг быстрее, чтобы сложность не зависела от экрана
      const trip = Math.hypot(rm.w * 0.32, rm.d * 0.5);
      this.walkMul = Math.max(0.9, Math.min(1.22, trip / 5.9));
      this.chefSpeed = 4.3 * (1 + 0.12 * this.upg.shoes) * this.walkMul;
      this.chef = { x: rm.home.x, z: rm.home.z, dir: 0, v: 0, hands: [], tasks: [], cur: null, act: 'idle', boostT: 0, boostCd: 0, idle: 0 };
      this.schedule = buildSchedule(this.L, this.rng); this.si = 0; this.events = [];
      this.stats = { cook: 0, ask: 0, pick: 0, serve: 0 };
    }

    // ---------- ходьба ----------
    walk(o, to, sp, dt, nav) {
      if (!o.path || o.gx !== to.x || o.gz !== to.z) { const p = nav.path(o, to); o.path = p.pts; o.gx = to.x; o.gz = to.z; if (!p.ok) this.emit('navfail', { x: o.x, z: o.z, tx: to.x, tz: to.z }); }
      let left = sp * dt; o.v = sp;
      while (o.path.length && left > 0) {
        const p = o.path[0], dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
        if (d > 0.01) turn(o, Math.atan2(dx, dz), dt);
        if (d <= left) { o.x = p.x; o.z = p.z; left -= d; o.path.shift(); } else { o.x += dx / d * left; o.z += dz / d * left; left = 0; }
      }
      if (!o.path.length) { o.path = null; o.v = 0; return true; }
      return false;
    }
    // место у стола, куда ближе подойти: слева или справа от гостя
    besideTable(o, tb, nav, dx, dz) {
      let best = null;
      for (const s of [-1, 1]) { const p = { x: tb.x + s * dx, z: tb.z + dz }; if (nav.hit(p.x, p.z, 0)) continue; const r = nav.path(o, p); if (r.ok && (!best || r.len < best.len)) best = { p, len: r.len }; }
      return best ? best.p : nav.nearestFree({ x: tb.x + dx, z: tb.z + dz });
    }

    get timeLeft() { return Math.max(0, this.L.dur - this.t); }
    emit(type, data) { this.events.push(Object.assign({ type }, data || {})); }
    cust(id) { for (const c of this.customers) if (c.id === id) return c; return null; }
    cookTime(d) { return DISHES[d].cook * this.cookMul; }
    allTasks() { return this.chef.cur ? [this.chef.cur].concat(this.chef.tasks) : this.chef.tasks; }
    pendingCooks(d) { let n = 0; for (const t of this.allTasks()) if (t.type === 'cook' && (d == null || t.dish === d)) n++; return n; }
    committed(d) { let n = 0; for (const t of this.allTasks()) if (t.type === 'serve') n += countIn(t.bring, d); return n; }
    pendingPicks(d) { let n = 0; for (const t of this.allTasks()) if (t.type === 'pick' && (d == null || t.dish === d)) n++; return n; }
    servable(d) { return countIn(this.chef.hands, d) + this.pendingPicks(d) - this.committed(d); }
    readyOnPass(d) { return countIn(this.pass, d) - this.pendingPicks(d); }
    supply(d) { return countIn(this.chef.hands, d) + countIn(this.pass, d) + this.cooking.filter((j) => j.dish === d).length + this.pendingCooks(d); }
    demand(d) { let n = 0; for (const c of this.customers) if (c.state === 'order') n += countIn(c.order, d); return n; }
    // сколько порций ещё надо поставить готовиться — от этого подсвечиваются кнопки
    toCook(d) { return Math.max(0, this.demand(d) - this.supply(d)); }
    projectedHands() { let h = this.chef.hands.length; for (const t of this.allTasks()) { if (t.type === 'pick') h++; else if (t.type === 'serve') h -= t.bring.length; else if (t.type === 'trash') h = 0; } return Math.max(0, h); }
    freeStoveSlots() { return this.maxCooking - this.cooking.length - this.pendingCooks(); }
    canCook(d) { return this.L.menu.indexOf(d) >= 0 && this.freeStoveSlots() > 0 && !this.done; }
    asking(cid) { return this.allTasks().some((t) => t.type === 'ask' && t.cid === cid); }
    serving(cid) { return this.allTasks().some((t) => t.type === 'serve' && t.cid === cid); }
    push(t) { this.chef.tasks.push(Object.assign({ phase: 'start', w: 0 }, t)); this.emit('queued', { what: t.type, dish: t.dish, cid: t.cid }); return true; }

    // ---------- приказы игрока ----------
    cmdCook(d) {
      if (!this.canCook(d)) { this.emit('reject', { what: 'cook', dish: d }); return false; }
      return this.push({ type: 'cook', dish: d });
    }
    cmdAsk(cid) {
      const c = this.cust(cid);
      if (!c || c.state !== 'call' || this.asking(cid) || this.done) return false;
      return this.push({ type: 'ask', cid });
    }
    cmdPick(slot) { return this.cmdPickDish(this.pass[slot]); }
    cmdPickDish(d) {
      if (!d || this.done) return false;
      if (this.readyOnPass(d) <= 0) { this.emit('reject', { what: 'pick', dish: d }); return false; }
      if (this.projectedHands() >= this.handCap) { this.emit('reject', { what: 'hands', dish: d }); return false; }
      return this.push({ type: 'pick', dish: d });
    }
    needsOf(cid) {
      const c = this.cust(cid); if (!c || c.state !== 'order') return [];
      const need = c.order.slice();
      for (const t of this.allTasks()) if (t.type === 'serve' && t.cid === cid) for (const d of t.bring) { const k = need.indexOf(d); if (k >= 0) need.splice(k, 1); }
      return need;
    }
    // отнести гостю: из рук, а если в руках нет — по пути забрать готовое с раздачи
    planServe(cid) {
      const bring = [], pick = [], used = {}, took = {};
      let hands = this.projectedHands();
      for (const d of this.needsOf(cid)) {
        if (this.servable(d) - (used[d] || 0) > 0) { bring.push(d); used[d] = (used[d] || 0) + 1; }
        else if (this.readyOnPass(d) - (took[d] || 0) > 0 && hands < this.handCap) { pick.push(d); took[d] = (took[d] || 0) + 1; hands++; }
      }
      return bring.length || pick.length ? { bring: bring.concat(pick), pick } : null;
    }
    cmdServe(cid) {
      const p = this.done ? null : this.planServe(cid);
      if (!p) return false;
      for (const d of p.pick) this.chef.tasks.push({ type: 'pick', dish: d, phase: 'start', w: 0 });
      return this.push({ type: 'serve', cid, bring: p.bring });
    }
    // клик по гостю всегда делает следующий понятный шаг
    cmdTap(cid) {
      const c = this.cust(cid); if (!c || this.done) return false;
      if (c.state === 'call') { if (this.asking(cid)) return false; return this.cmdAsk(cid); }
      if (c.state !== 'order') return false;
      if (this.cmdServe(cid)) return true;
      const need = this.needsOf(cid);
      if (!need.length) return false;                                   // уже несут
      const d = need.find((x) => this.toCook(x) > 0) || need[0];
      const full = need.some((x) => this.readyOnPass(x) > 0);
      this.emit('reject', { what: full ? 'hands' : this.toCook(d) > 0 ? 'needcook' : 'cooking', dish: d, cid });
      return false;
    }
    cmdTrash() {
      if (this.done) return false;
      if (this.projectedHands() <= 0) { this.emit('reject', { what: 'trash' }); return false; }
      return this.push({ type: 'trash' });
    }
    cmdCancel() {
      const ch = this.chef, had = ch.tasks.length + (ch.cur ? 1 : 0);
      ch.tasks.length = 0; if (ch.cur && ch.cur.phase !== 'work') { ch.cur = null; ch.path = null; }
      if (had) this.emit('cancel', {}); return had > 0;
    }
    boost() { const ch = this.chef; if (ch.boostCd > 0 || this.done) return false; ch.boostT = 8; ch.boostCd = 25; this.emit('boost', {}); return true; }

    // что игроку сейчас полезнее всего сделать (для подсказок)
    hint() {
      const by = (st) => this.customers.filter((c) => c.state === st).sort((a, b) => a.patience / a.pmax - b.patience / b.pmax);
      const ord = by('order');
      for (const c of ord) { const p = this.planServe(c.id); if (p) return { kind: 'serve', cid: c.id, dish: p.bring[0] }; }
      for (const c of by('call')) if (!this.asking(c.id)) return { kind: 'ask', cid: c.id };
      if (this.freeStoveSlots() > 0) for (const c of ord) for (const d of c.order) if (this.toCook(d) > 0) return { kind: 'cook', dish: d };
      if (this.projectedHands() < this.handCap) for (const c of ord) for (const d of this.needsOf(c.id)) if (this.servable(d) <= 0 && this.readyOnPass(d) > 0) return { kind: 'pick', dish: d };
      return null;
    }

    // ---------- гости ----------
    freeTable() { for (const tb of this.tables) if (!tb.cust) return tb; return null; }
    queued() { return this.customers.filter((c) => c.queue); }
    spawn(s) {
      const o = this.room.outside;
      // по возможности не пускать двух одинаковых гостей сразу
      let kind = s.kind; for (let i = 0; i < 6 && this.customers.some((q) => q.kind === kind); i++) kind = (kind + 1) % 6;
      const c = { id: this.nextId++, kind, x: o.x, z: o.z, y: 0, dir: 0, v: 0, state: 'enter', orig: s.order.slice(), order: s.order.slice(), pmax: this.patience, patience: this.patience, table: -1, timer: 0, mood: 'ok', queue: false, qwait: 0 };
      const tb = this.freeTable();
      if (tb) { tb.cust = c.id; c.table = tb.i; } else if (this.queued().length < this.room.queue.length) { c.queue = true; c.qwait = this.patience * 0.8; }
      else { this.lost++; this.emit('full', {}); return; }
      this.customers.push(c); this.emit('arrive', { id: c.id });
    }
    leave(c, angry) {
      if (angry) { this.lost++; c.mood = 'angry'; this.emit('angry', { id: c.id }); } else c.mood = 'happy';
      const wasSeated = c.table >= 0 && c.y > 0.1; c.queue = false;
      if (wasSeated) { c.state = 'hopoff'; c.timer = 0; this.setHop(c, this.exitSpot(c)); } else { this.release(c); c.state = 'leave'; }
      this.chef.tasks = this.chef.tasks.filter((t) => t.cid !== c.id);
    }
    release(c) { if (c.table >= 0) { const tb = this.tables[c.table]; tb.cust = 0; tb.plates = []; c.table = -1; this.fillTables(); } }
    fillTables() { for (const tb of this.tables) { if (tb.cust) continue; const q = this.customers.find((c) => c.queue && c.state === 'queue'); if (!q) break; tb.cust = q.id; q.table = tb.i; q.queue = false; q.state = 'walk'; q.path = null; } }
    entrySpot(c) { return this.besideTable(c, this.tables[c.table], this.navG, 0.84, SEAT.z - 0.10); }
    exitSpot(c) { const tb = this.tables[c.table]; let best = null; for (const s of [-1, 1]) { const p = { x: tb.x + s * 0.84, z: tb.z + SEAT.z - 0.10 }; if (this.navG.hit(p.x, p.z, 0)) continue; const d = Math.hypot(p.x - this.room.door.x, p.z - this.room.door.z) + (Math.hypot(p.x - this.chef.x, p.z - this.chef.z) < 0.85 ? 50 : 0); if (!best || d < best.d) best = { p, d }; } return best ? best.p : this.navG.nearestFree({ x: tb.x, z: tb.z + SEAT.z - 1 }); }
    setHop(c, to) { c.hop = { x0: c.x, z0: c.z, y0: c.y, x1: to.x, z1: to.z, y1: to.y || 0 }; c.v = 0; }
    stepHop(c, dt, dirTo) {
      c.timer += dt / 0.38; const k = Math.min(1, c.timer), h = c.hop;
      c.x = h.x0 + (h.x1 - h.x0) * k; c.z = h.z0 + (h.z1 - h.z0) * k; c.y = h.y0 + (h.y1 - h.y0) * k + Math.sin(k * Math.PI) * 0.42; turn(c, dirTo, dt, 12);
      if (k >= 1) { c.y = h.y1; return true; } return false;
    }
    pay(c) {
      let sum = 0; for (const d of c.orig) sum += DISHES[d].price;
      const tip = Math.round(sum * 0.6 * Math.max(0, Math.min(1, c.tipRatio))), total = sum + tip;
      this.coins += total; this.served++; this.emit('coins', { id: c.id, x: c.x, z: c.z, amount: total, tip });
    }

    update(dt) {
      if (this.done) return;
      this.t += dt;
      while (this.si < this.schedule.length && this.schedule[this.si].t <= this.t) this.spawn(this.schedule[this.si++]);
      this.updateCooking(dt); this.updateChef(dt); this.updateCustomers(dt); this.separate(dt);
      if ((this.si >= this.schedule.length && this.t >= this.L.dur && !this.customers.length) || this.t > this.L.dur + 90) this.finish();
    }
    finish() {
      this.done = true; const g = this.L.goal, c = this.coins;
      this.result = { coins: c, goal: g, stars: c >= g ? 1 + (c >= g * 1.3 ? 1 : 0) + (c >= g * 1.6 ? 1 : 0) : 0, served: this.served, lost: this.lost, win: c >= g };
      this.emit('done', this.result);
    }
    updateCooking(dt) {
      for (let i = 0; i < this.cooking.length; i++) {
        const j = this.cooking[i]; j.t = Math.min(j.total, j.t + dt);
        if (j.t >= j.total && this.pass.length < this.passCap) { this.pass.push(j.dish); this.cooking.splice(i, 1); i--; this.emit('ready', { dish: j.dish, slot: this.pass.length - 1, station: j.station }); }
      }
    }

    // ---------- повар ----------
    updateChef(dt) {
      const ch = this.chef; ch.boostT = Math.max(0, ch.boostT - dt); ch.boostCd = Math.max(0, ch.boostCd - dt); ch.v = 0; ch.act = 'idle';
      const sp = this.chefSpeed * (ch.boostT > 0 ? 1.55 : 1);
      if (!ch.cur && ch.tasks.length) { ch.cur = ch.tasks.shift(); ch.path = null; }
      const t = ch.cur;
      if (!t) {
        ch.idle += dt;
        if (ch.idle > 0.9 && Math.hypot(ch.x - this.room.home.x, ch.z - this.room.home.z) > 0.05) this.walk(ch, this.room.home, sp * 0.6, dt, this.nav);
        else if (ch.idle > 0.35) turn(ch, 0, dt, 7);
        return;
      }
      ch.idle = 0; this['step_' + t.type](t, dt, sp);
    }
    go(t, dt, sp, spot, face) {      // дойти до точки и повернуться
      const ch = this.chef;
      if (t.phase === 'start') { t.phase = 'go'; t.spot = spot(); }
      if (t.phase === 'go') { if (this.walk(ch, t.spot, sp, dt, this.nav)) { t.phase = 'work'; t.w = 0; } return false; }
      turn(ch, face(), dt, 16); return true;
    }
    end() { this.chef.cur = null; }
    step_cook(t, dt, sp) {
      const ch = this.chef, st = DISHES[t.dish].station;
      if (!this.go(t, dt, sp, () => this.room.stations[st], () => 0)) return;
      ch.act = 'cook'; t.w += dt;
      if (t.w >= 0.75) {
        if (this.cooking.length < this.maxCooking) { this.cooking.push({ id: this.nextId++, dish: t.dish, t: 0, total: this.cookTime(t.dish), station: st }); this.stats.cook++; this.emit('cookStart', { dish: t.dish, station: st }); }
        else this.emit('reject', { what: 'cook', dish: t.dish });
        this.end();
      }
    }
    step_ask(t, dt, sp) {
      const c = this.cust(t.cid); if (!c || c.state !== 'call') { this.end(); this.chef.path = null; return; }
      const tb = this.tables[c.table];
      if (!this.go(t, dt, sp, () => this.besideTable(this.chef, tb, this.nav, 1.14, SEAT.z + 0.10), () => Math.atan2(c.x - this.chef.x, c.z - this.chef.z))) return;
      this.chef.act = 'write'; t.w += dt;
      if (t.w >= 0.65) { c.state = 'order'; c.patience = Math.min(c.pmax, c.patience + c.pmax * 0.45); this.stats.ask++; this.emit('ordered', { id: c.id, order: c.order.slice() }); this.end(); }
    }
    step_pick(t, dt, sp) {
      const ch = this.chef;
      if (!this.go(t, dt, sp, () => this.room.pass, () => 0)) return;
      t.w += dt; if (t.w < 0.12) return;
      const k = this.pass.indexOf(t.dish);
      if (ch.hands.length >= this.handCap) this.emit('reject', { what: 'hands', dish: t.dish });
      else if (k >= 0) { this.pass.splice(k, 1); ch.hands.push(t.dish); this.stats.pick++; this.emit('pick', { dish: t.dish, slot: k }); }
      this.end();
    }
    step_trash(t, dt, sp) {
      const ch = this.chef, b = this.room.bin;
      if (!this.go(t, dt, sp, () => this.nav.nearestFree(this.room.binSpot), () => Math.atan2(b.x - ch.x, b.z - ch.z))) return;
      ch.act = 'cook'; t.w += dt; if (t.w >= 0.35) { const n = ch.hands.length; ch.hands.length = 0; if (n) this.emit('trash', { n }); this.end(); }
    }
    step_serve(t, dt, sp) {
      const ch = this.chef, c = this.cust(t.cid);
      if (!c || c.state !== 'order') { this.end(); ch.path = null; return; }
      if (t.phase === 'start') { const h = ch.hands.slice(); t.bring = t.bring.filter((d) => { const k = h.indexOf(d); if (k < 0) return false; h.splice(k, 1); return true; }); if (!t.bring.length) { this.end(); return; } }
      const tb = this.tables[c.table];
      if (!this.go(t, dt, sp, () => this.besideTable(ch, tb, this.nav, 1.20, -0.68), () => Math.atan2(tb.x - ch.x, tb.z - ch.z))) return;
      t.w += dt; if (t.w < 0.22) return;
      let n = 0;
      for (const d of t.bring) { const hi = ch.hands.indexOf(d), oi = c.order.indexOf(d); if (hi >= 0 && oi >= 0) { ch.hands.splice(hi, 1); c.order.splice(oi, 1); tb.plates.push(d); n++; } }
      if (n) { this.stats.serve++; this.emit('serve', { id: c.id, n }); }
      if (!c.order.length) { c.state = 'eat'; c.timer = 3.4; c.tipRatio = c.patience / c.pmax; } else if (n) c.patience = Math.min(c.pmax, c.patience + c.pmax * 0.25);
      this.end();
    }

    updateCustomers(dt) {
      const gs = 2.5 * this.walkMul, rm = this.room, q = this.queued();
      for (const c of this.customers) {
        c.v = 0;
        switch (c.state) {
          case 'enter': { const dz = gs * dt; c.z += dz; c.v = gs; turn(c, 0, dt); if (c.z >= rm.door.z) { c.z = rm.door.z; c.state = c.queue ? 'queue' : 'walk'; } break; }
          case 'walk': { if (!c.entry) c.entry = this.entrySpot(c); if (this.walk(c, c.entry, gs, dt, this.navG)) { const tb = this.tables[c.table]; c.state = 'hopon'; c.timer = 0; this.setHop(c, { x: tb.x + SEAT.x, z: tb.z + SEAT.z, y: 0.34 }); } break; }
          case 'hopon': if (this.stepHop(c, dt, 0)) { c.state = 'call'; c.patience = c.pmax; this.emit('call', { id: c.id }); } break;
          case 'hopoff': { const h = c.hop; if (this.stepHop(c, dt, Math.atan2(h.x1 - h.x0, h.z1 - h.z0))) { c.y = 0; this.release(c); c.state = 'leave'; } break; }
          case 'queue': { const s = rm.queue[Math.max(0, q.indexOf(c))]; if (this.walk(c, s, gs * 0.8, dt, this.navG)) turn(c, 0, dt, 6); c.qwait -= dt; if (c.qwait <= 0) this.leave(c, true); break; }
          case 'call': case 'order': turn(c, 0, dt, 8); c.patience -= dt; if (c.patience <= 0) { c.patience = 0; this.leave(c, true); } break;
          case 'eat': turn(c, 0, dt, 8); c.timer -= dt; if (c.timer <= 0) { this.pay(c); this.leave(c, false); } break;
          case 'leave': if (this.walk(c, rm.door, gs * 1.05, dt, this.navG)) c.state = 'out'; break;
          case 'out': c.z -= gs * dt; c.v = gs; turn(c, Math.PI, dt); if (c.z <= rm.outside.z) c.gone = true; break;
        }
      }
      if (this.customers.some((c) => c.gone)) this.customers = this.customers.filter((c) => !c.gone);
    }
    // хомяки не проходят друг сквозь друга: идущие гости расступаются
    separate(dt) {
      const mv = this.customers.filter((c) => c.state === 'walk' || c.state === 'leave' || c.state === 'queue');
      const push = (c, ox, oz, min) => {
        const dx = c.x - ox, dz = c.z - oz, d = Math.hypot(dx, dz) || 0.01; if (d >= min) return;
        const f = Math.min(min - d, 4.5 * dt), side = 0.65, nx = dx / d, nz = dz / d;
        for (const s of [[nx - nz * side, nz + nx * side], [nx + nz * side, nz - nx * side], [nx, nz], [-nz, nx], [nz, -nx]]) {
          const x = c.x + s[0] * f, z = c.z + s[1] * f; if (!this.navG.hit(x, z, 0)) { c.x = x; c.z = z; c.path = null; return; }
        }
      };
      for (const c of mv) push(c, this.chef.x, this.chef.z, 0.80);
      for (let i = 0; i < mv.length; i++) for (let j = 0; j < this.customers.length; j++) { const o = this.customers[j]; if (o === mv[i] || o.y > 0.05 || o.state === 'enter' || o.state === 'out') continue; push(mv[i], o.x, o.z, 0.74); }
    }
  }

  const api = { DISHES, LEVELS, UPGRADES, R, SCALE, SEAT, SIDE_CHAIRS, makeRoom, levelConfig, mulberry32, buildSchedule, Nav, Game };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Elina = api;
})(typeof window !== 'undefined' ? window : globalThis);
