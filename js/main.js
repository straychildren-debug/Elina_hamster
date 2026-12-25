/* Elina — экраны, ввод, подсказки, эффекты, цикл. */
(function () {
  'use strict';
  const E = window.Elina, A = window.Art, B = window.ElinaBot;
  const cv = document.getElementById('game'), ctx = cv.getContext('2d'), params = new URLSearchParams(location.search);

  // ---------- звук ----------
  const Snd = (() => {
    let ac = null, muted = params.has('mute');
    const get = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } } return ac; };
    function tone(f, d, type, vol, slide) {
      const a = get(); if (!a || muted) return;
      const o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, a.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, a.currentTime + d);
      g.gain.setValueAtTime(vol || 0.1, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + d);
      o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + d);
    }
    return {
      unlock() { const a = get(); if (a && a.state === 'suspended') a.resume(); },
      coin() { tone(988, 0.08, 'square', 0.04); setTimeout(() => tone(1319, 0.16, 'square', 0.04), 70); },
      click() { tone(660, 0.06, 'triangle', 0.08); },
      ready() { tone(1047, 0.12, 'sine', 0.1); },
      bell() { tone(1568, 0.22, 'sine', 0.07); setTimeout(() => tone(2093, 0.3, 'sine', 0.05), 60); },
      sizzle() { tone(180, 0.18, 'triangle', 0.06, 1.8); },
      bad() { tone(220, 0.16, 'sawtooth', 0.04, 0.7); },
      angry() { tone(320, 0.32, 'sawtooth', 0.05, 0.5); },
      boost() { tone(400, 0.3, 'triangle', 0.08, 2.5); },
      win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.1), i * 120)); },
      lose() { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.26, 'triangle', 0.1), i * 160)); },
      toggle() { muted = !muted; return muted; },
      ctx: get,
      get muted() { return muted; },
    };
  })();

  // ---------- фоновая музыка (своя мелодия, синтез WebAudio) ----------
  const Music = (() => {
    const KEY = 'elina-music';
    let on = true;
    try { const v = localStorage.getItem(KEY); if (v !== null) on = v === '1'; } catch (e) { /* нет хранилища */ }
    if (params.has('mute')) on = false;
    let ac = null, out = null, timer = null, next = 0, step = 0, noise = null;
    const BPM = 100, E8 = 60 / BPM / 2;
    // фа мажор: F – Dm – B♭ – C, по 8 восьмых в такте
    const MEL = [
      [69, 0, 72, 0, 77, 0, 72, 69], [74, 0, 77, 0, 69, 0, 74, 0], [70, 74, 77, 74, 72, 0, 70, 0], [72, 0, 76, 0, 67, 0, 72, 0],
      [77, 0, 76, 77, 72, 0, 69, 0], [74, 0, 72, 74, 69, 0, 65, 0], [67, 70, 74, 70, 72, 0, 69, 67], [65, 0, 0, 0, 72, 0, 70, 69],
    ];
    const CH = [[53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55]];
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    function tone(m, t, d, type, vol) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(hz(m), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
    }
    function hat(t, vol) {
      if (!noise) {
        noise = ac.createBuffer(1, ac.sampleRate * 0.05, ac.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      }
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = noise; f.type = 'highpass'; f.frequency.value = 6500; g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(out); src.start(t);
    }
    function play(i, t) {
      const loop = Math.floor(i / 64), bar = Math.floor(i / 8) % 8, e = i % 8, ch = CH[bar % 4];
      const m = MEL[bar][e];
      if (m) {
        if (loop === 0) tone(m, t, E8 * 1.7, 'triangle', 0.16);
        else { tone(m, t, E8 * 1.5, 'square', 0.035); tone(m + 12, t, E8 * 1.2, 'sine', 0.05); }
      }
      if (e === 0 || e === 4) tone(ch[0] - 12, t, E8 * 3.4, 'triangle', 0.2);
      if (e === 6) tone(ch[2] - 12, t, E8 * 1.6, 'triangle', 0.13);
      tone(ch[[0, 1, 2, 1][e % 4]] + 12, t, E8 * 0.9, 'sine', 0.035);
      if (e % 2 === 1) hat(t, 0.025);
    }
    function sched() {
      if (!ac) return;
      while (next < ac.currentTime + 0.25) { play(step, next); next += E8; step = (step + 1) % 128; }
    }
    function start() {
      if (!on || timer) return;
      ac = Snd.ctx(); if (!ac) return;
      if (ac.state === 'suspended') ac.resume();
      const g = ac.createGain(), lp = ac.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 3200;
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.5, ac.currentTime + 1.2);
      g.connect(lp); lp.connect(ac.destination);
      out = g; next = ac.currentTime + 0.12;
      timer = setInterval(sched, 50);
    }
    function stop() {
      if (!timer) return;
      clearInterval(timer); timer = null;
      const g = out; out = null;
      try { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(g.gain.value, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.3); } catch (e) { /* ok */ }
      setTimeout(() => { try { g.disconnect(); } catch (e) { /* ok */ } }, 400);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
    return {
      start, stop,
      toggle() { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* ok */ } if (on) start(); else stop(); return on; },
      get on() { return on; },
    };
  })();

  // ---------- сохранение ----------
  const SAVE_KEY = 'elina-save-v1';
  function loadSave() { const def = { level: 1, wallet: 0, upg: {}, stars: {} }; try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s ? Object.assign(def, s) : def; } catch (e) { return def; } }
  function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* приватный режим */ } }
  const save = loadSave();

  // ---------- 3D-мир ----------
  const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  let world;
  try { world = new window.World3D(document.getElementById('world'), coarse); }
  catch (e) { document.getElementById('nogl').style.display = 'flex'; throw e; }

  // ---------- экран: логические единицы интерфейса ----------
  let U = 1, VW = 720, VH = 1280, TOP = 0, BOT = 0, cssW = 1, cssH = 1, portrait = true, dprW = Math.min(2, window.devicePixelRatio || 1);
  const BAR_H = 138;
  function resize() {
    cssW = Math.max(1, innerWidth); cssH = Math.max(1, innerHeight); portrait = cssW / cssH < 0.8;
    U = portrait ? cssW / 720 : Math.max(0.42, Math.min(1.05, Math.min(cssW / 1180, cssH / 900))); VW = cssW / U; VH = cssH / U;
    const cs = getComputedStyle(document.documentElement); TOP = (parseFloat(cs.getPropertyValue('--sat')) || 0) / U; BOT = (parseFloat(cs.getPropertyValue('--sab')) || 0) / U;
    const d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(cssW * d); cv.height = Math.round(cssH * d); cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px'; fitWorld();
  }
  function fitWorld() { world.fit(cssW, cssH, dprW, { top: 0, bottom: (BAR_H + BOT + (portrait ? 66 : 30)) / VH }); }
  addEventListener('resize', resize);
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('400 80px "Pacifico"', 'Elina'), document.fonts.load('900 40px "Nunito"', 'Ресторан')]).then(() => world.fontsReady()).catch(() => {});

  // ---------- состояние ----------
  let screen = 'title', game = null, shown = null, demoBot = null, time = 0, last = 0, fx = [], ui = [], flash = {}, toast = null, coinBump = 0, idle = 0, resultAnim = 0, shopReturn = 'title';
  let pointer = { x: -1, y: -1 }; const popAt = new Map(), speed = +(params.get('speed') || 1), autoBot = params.get('bot') ? new B.Bot(params.get('bot'), 5) : null;
  const seed = () => params.has('seed') ? +params.get('seed') : (Math.random() * 1e9) | 0;
  function setGame(g) { shown = g; fx = []; popAt.clear(); world.build(g); fitWorld(); world.fontsReady(); }
  const newGame = (n, up) => new E.Game({ level: n, upgrades: up || save.upg, seed: seed(), aspect: cssW / cssH });
  function startTitle() { screen = 'title'; game = null; const g = newGame(4, { stove: 1, shoes: 1 }); demoBot = new B.Bot('casual', 3); for (let i = 0; i < 60 * 9; i++) { demoBot.step(g, 1 / 60); g.update(1 / 60); } g.events.length = 0; setGame(g); }
  function openIntro(n) { game = newGame(n); setGame(game); screen = 'intro'; }
  function startPlay() { screen = 'play'; idle = 0; }
  function openShop() { if (screen !== 'shop') shopReturn = screen; screen = 'shop'; }

  // ---------- проекция ----------
  const P = (x, y, z) => world.toScreen(x, y, z, VW, VH);
  const headY = (c) => c.y + 1.24;
  const charK = () => portrait ? 1 : 0.92;

  // ---------- события → звук и эффекты ----------
  const addFx = (o) => fx.push(Object.assign({ t: 0, life: 1.2, vx: 0, vy: -40 }, o));
  const say = (s) => { toast = { text: s, t: 0 }; };
  function onEvents(g, quiet) {
    for (const e of g.events) {
      world.onEvent(e, g); if (quiet) continue;
      const c = e.id != null && g.cust(e.id), nm = e.dish && E.DISHES[e.dish];
      switch (e.type) {
        case 'coins': { const p = P(e.x, 1.6, e.z); addFx({ kind: 'coins', x: p.x, y: p.y, text: '+' + e.amount, life: 1.5, vy: -50 }); for (let i = 0; i < 6; i++) addFx({ kind: 'coin', x: p.x, y: p.y, life: 0.75 + i * 0.06, delay: i * 0.06 }); Snd.coin(); break; }
        case 'angry': if (c) { const p = P(c.x, 1.7, c.z); addFx({ kind: 'text', x: p.x, y: p.y, text: 'Не дождался…', color: '#E53935', life: 1.7, vy: -28 }); } Snd.angry(); break;
        case 'full': say('Нет мест — гость ушёл'); Snd.angry(); break;
        case 'call': popAt.set(e.id, time); Snd.bell(); break;
        case 'ordered': popAt.set(e.id, time); Snd.ready(); break;
        case 'ready': { const s = g.room.slots[Math.min(e.slot, 3)], p = P(s.x, 1.1, s.z); for (let i = 0; i < 8; i++) addFx({ kind: 'spark', x: p.x, y: p.y, vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 150, life: 0.7, delay: 0.35 }); Snd.bell(); break; }
        case 'serve': if (c) { const p = P(c.x, 1.3, c.z); for (let i = 0; i < 4; i++) addFx({ kind: 'heart', x: p.x + (i - 1.5) * 26, y: p.y, vy: -46 - i * 12, life: 1.2, delay: i * 0.07 }); } Snd.ready(); break;
        case 'reject': {
          if (e.what === 'cook') { flash[e.dish] = 1; say(g.pass.length ? 'Стол заставлен — сначала отнеси готовое' : g.cooking.length ? 'Плита занята — подожди немного' : 'Уже иду готовить — больше сразу не успеть'); }
          else if (e.what === 'needcook') { flash[e.dish] = 1; say(`Сначала приготовь ${nm.acc} — кнопка внизу`); }
          else if (e.what === 'cooking') say(`${nm.name} ещё готовится…`);
          else if (e.what === 'hands') say('Поднос полный — отнеси гостю или выбрось в ведро');
          else if (e.what === 'trash') say('На подносе ничего нет');
          else if (e.what === 'pick') say('За этим блюдом уже идём');
          Snd.bad(); break;
        }
        case 'queued': case 'pick': Snd.click(); break;
        case 'cookStart': Snd.sizzle(); break;
        case 'boost': Snd.boost(); break;
        case 'trash': say('В ведро!'); Snd.bad(); break;
        case 'cancel': say('Приказы отменены'); break;
      }
    }
    g.events.length = 0;
  }

  // ---------- ввод ----------
  const logical = (e) => ({ x: e.clientX / U, y: e.clientY / U });
  cv.addEventListener('pointermove', (e) => { pointer = logical(e); });
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); Snd.unlock(); Music.start(); const p = pointer = logical(e);
    for (let i = ui.length - 1; i >= 0; i--) { const b = ui[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { idle = 0; b.act(); return; } }
    if (screen === 'play' && game) { idle = 0; tapWorld(p); }
  });
  addEventListener('keydown', (e) => {
    if (screen === 'play' && game) { const k = parseInt(e.key, 10); if (k >= 1 && k <= game.L.menu.length) { idle = 0; game.cmdCook(game.L.menu[k - 1]); return; } if (e.code === 'Space') { e.preventDefault(); game.boost(); return; } if (e.key === 'Escape' || e.code === 'KeyP') { screen = 'pause'; return; } }
    else if (screen === 'pause' && (e.key === 'Escape' || e.code === 'KeyP')) { screen = 'play'; return; }
    if (e.code === 'KeyM') Snd.toggle(); if (e.code === 'KeyB') Music.toggle();
  });
  // что под пальцем в 3D-сцене (с запасом для пальца)
  function pick(g, p) {
    const near = (q, r) => Math.hypot(p.x - q.x, p.y - q.y) / r; let best = null; const add = (k, o) => { if (k < 1 && (!best || k < best.k)) best = Object.assign({ k }, o); };
    const u = Math.abs(P(1, 0, g.room.d / 2).x - P(0, 0, g.room.d / 2).x);   // пикселей на метр
    g.pass.forEach((d, i) => { const s = g.room.slots[i]; add(near(P(s.x, 1.05, s.z), Math.max(34, u * 0.34)), { kind: 'pass', i, d }); });
    const b = g.room.bin; add(near(P(b.x, 0.35, b.z), Math.max(38, u * 0.42)), { kind: 'bin' });
    for (const c of g.customers) if (c.state === 'call' || c.state === 'order') { const t = g.tables[c.table], h = P(c.x, headY(c), c.z); add(near(P(c.x, 0.82, c.z), Math.max(46, u * 0.66)), { kind: 'guest', c }); add(near({ x: h.x, y: h.y - 62 * charK() }, 58 * charK()), { kind: 'guest', c }); add(near(P(t.x, 0.7, t.z), Math.max(40, u * 0.72)), { kind: 'guest', c }); }
    for (const k in g.room.stations) { const s = g.room.stations[k], ds = g.L.menu.filter((d) => E.DISHES[d].station === k); if (ds.length) add(near(P(s.x, 1.05, s.z + 0.8), Math.max(38, u * 0.52)), { kind: 'station', d: ds.find((d) => g.toCook(d) > 0) || ds[0] }); }
    // тап по самому повару — отменить приказы (только если рядом нет другой цели)
    if (g.allTasks().length) add(0.45 + near(P(g.chef.x, 0.75, g.chef.z), Math.max(26, u * 0.4)), { kind: 'chef' });
    return best;
  }
  function tapWorld(p) {
    const g = game, h = pick(g, p); addFx({ kind: 'tap', x: p.x, y: p.y, vy: 0, life: 0.4 }); if (!h) return;
    if (h.kind === 'pass') g.cmdPick(h.i); else if (h.kind === 'bin') g.cmdTrash(); else if (h.kind === 'guest') g.cmdTap(h.c.id); else if (h.kind === 'station') g.cmdCook(h.d); else if (h.kind === 'chef') g.cmdCancel();
  }

  // ---------- что подсветить ----------
  function hintTarget(g, h) {
    if (!h) return null; let q;
    if (h.kind === 'ask' || h.kind === 'serve') { const c = g.cust(h.cid); if (!c) return null; q = P(c.x, headY(c), c.z); return { x: q.x, y: q.y - 58 * charK(), text: h.kind === 'ask' ? 'Гость зовёт! Нажми на него — примем заказ' : `Нажми на гостя — отнесём ${E.DISHES[h.dish].acc}` }; }
    if (h.kind === 'pick') { const i = g.pass.indexOf(h.dish), s = g.room.slots[Math.max(0, i)]; q = P(s.x, 1.05, s.z); return { x: q.x, y: q.y, text: `Готово! Нажми на гостя или на ${E.DISHES[h.dish].acc}` }; }
    const b = barBoxes.find((k) => k.dish === h.dish); return b ? { x: b.x + b.w / 2, y: b.y + b.h * 0.45, text: `Приготовь ${E.DISHES[h.dish].acc} — нажми кнопку` } : null;
  }
  let barBoxes = [];
  function rings(g) {
    const R = [], h = [];
    for (const c of g.customers) { if (c.table < 0) continue; const t = g.tables[c.table]; if (c.state === 'call' && !g.asking(c.id)) R.push({ x: t.x, y: 0.03, z: t.z, r: 1.02, c: '#ffd83a', o: 0.95 }); else if (c.state === 'order') { const p = g.planServe(c.id); if (p) R.push({ x: t.x, y: 0.03, z: t.z, r: 1.02, c: '#7fe34a', o: 0.95 }); } }
    g.pass.forEach((d, i) => { if (g.demand(d) > 0) { const s = g.room.slots[i]; R.push({ x: s.x, y: world.slotY + 0.01, z: s.z, r: 0.27, c: '#7fe34a', o: 1 }); } });
    return { rings: R };
  }

  // ---------- облачка, кольца готовки, очередь приказов ----------
  function drawOverWorld(c, g, play, hint) {
    const k = charK();
    // готовка над станциями
    const at = {}; for (const j of g.cooking) (at[j.station] = at[j.station] || []).push(j);
    for (const st in at) { const s = g.room.stations[st]; at[st].slice(0, 3).forEach((j, i, l) => { const q = P(s.x + (i - (l.length - 1) / 2) * 0.5, 1.75, s.z + 0.55); A.circ(c, q.x, q.y, 29 * k); A.fs(c, '#FFFFFF', '#C98F62', 3); A.ringP(c, q.x, q.y, 23 * k, j.t / j.total, '#6CC23A', 7 * k); A.food(c, j.dish, q.x, q.y, 34 * k); }); }
    // статусы блюд в облачках: что готово, что готовится
    const ready = {}, cook = {}; const inc = (o, d) => { o[d] = (o[d] || 0) + 1; }; g.chef.hands.forEach((d) => inc(ready, d)); g.pass.forEach((d) => inc(ready, d)); const jobs = {}; g.cooking.slice().sort((a, b) => b.t / b.total - a.t / a.total).forEach((j) => { (jobs[j.dish] = jobs[j.dish] || []).push(j.t / j.total); }); g.L.menu.forEach((d) => { for (let i = 0; i < g.pendingCooks(d); i++) (jobs[d] = jobs[d] || []).push(0); });
    const list = g.customers.slice().sort((a, b) => a.patience / a.pmax - b.patience / b.pmax), draw = [];
    for (const cu of list) {
      const q = P(cu.x, headY(cu), cu.z), since = popAt.has(cu.id) ? time - popAt.get(cu.id) : 9, pop = since < 0.35 ? easeBack(since / 0.35) : 1, r = cu.patience / cu.pmax;
      if (cu.state === 'order') draw.push([cu.z, q, { kind: 'order', ratio: r, pop, time, glow: hint && hint.cid === cu.id, items: cu.order.map((d) => { if (ready[d] > 0) { ready[d]--; return { d, st: 'ready' }; } if (jobs[d] && jobs[d].length) return { d, st: 'cook', p: jobs[d].shift() }; return { d }; }) }]);
      else if (cu.state === 'call') draw.push([cu.z, q, { kind: 'call', ratio: r, pop, time, busy: g.asking(cu.id), glow: hint && hint.cid === cu.id }]);
      else if (cu.queue && cu.state === 'queue') draw.push([cu.z, q, { kind: 'wait', ratio: cu.qwait / (cu.pmax * 0.8), time }]);
      else if (cu.mood === 'angry' && cu.state !== 'out') draw.push([cu.z, q, { kind: 'angry', time }]);
    }
    draw.sort((a, b) => a[0] - b[0]).forEach((d) => { const half = (d[2].items ? 44 + (d[2].items.length - 1) * 35 : 42) * k; A.bubble(c, Math.max(half + 6, Math.min(VW - half - 6, d[1].x)), d[1].y, k * (d[2].kind === 'wait' ? 0.72 : 1), d[2]); });
    // очередь приказов над поваром
    const ts = g.allTasks(); if (ts.length && play) { const n = Math.min(5, ts.length), q = P(g.chef.x, 1.76, g.chef.z), r = 17 * k, x0 = q.x - (n - 1) * r * 1.12; for (let i = 0; i < n; i++) { const t = ts[i], x = x0 + i * r * 2.24; A.circ(c, x, q.y, r); A.fs(c, '#FFFFFF', { cook: '#F29A1B', pick: '#3E7FD6', serve: '#5DB82F', ask: '#E8503F', trash: '#8E8B98' }[t.type], 4 * k); if (t.type === 'ask') A.notepad(c, x, q.y, 0.5 * k); else if (t.type === 'trash') A.text(c, '×', x, q.y + 1, 26 * k, '#8E8B98'); else A.food(c, t.type === 'serve' ? t.bring[0] : t.dish, x, q.y, r * 1.75); } }
  }
  const easeBack = (t) => { const s = 1.7; t -= 1; return t * t * ((s + 1) * t + s) + 1; };

  // ---------- интерфейс ----------
  let uT = { x: 0, y: 0, s: 1 };
  const push = (x, y, w, h, act) => ui.push({ x: uT.x + x * uT.s, y: uT.y + y * uT.s, w: w * uT.s, h: h * uT.s, act });
  const canBuy = () => E.UPGRADES.some((u) => (save.upg[u.id] || 0) < u.max && save.wallet >= u.cost[save.upg[u.id] || 0]);
  function drawHud(c, g, play, hint) {
    const m = 14, t = TOP + m; A.coins(c, m, t, g.coins, g.L.goal, coinBump); A.pauseBtn(c, VW - m - 62, t, 62); A.timer(c, VW - m * 2 - 62 - 186, t, g.timeLeft, time); A.musicBtn(c, VW - m - 54, t + 76, 54, Music.on);
    const h = BAR_H - 14, y = VH - BOT - BAR_H, bs = portrait ? 96 : 118, bw = portrait ? VW - m * 2 - (bs + 10) * 2 : Math.min(860, VW - 2 * (bs + 40)), bx = (VW - bw) / 2, by = y + (h - bs) / 2 + 6;
    const lx = portrait ? m : Math.max(m, bx - bs - 26), rx = portrait ? VW - m - bs : Math.min(VW - m - bs, bx + bw + 26);
    A.shopBtn(c, lx, by, bs, canBuy(), time); barBoxes = A.dishBar(c, bx, y, bw, h, g, time, flash, hint && hint.kind === 'cook' ? hint.dish : null); A.boostBtn(c, rx + bs / 2, by + bs / 2, bs / 2 - 1, g, time);
    if (!play) return;
    push(VW - m - 70, t - 8, 84, 78, () => { screen = 'pause'; Snd.click(); }); push(VW - m - 60, t + 72, 74, 66, () => { Music.toggle(); Snd.click(); }); push(m, t, 236, 62, openShop); push(lx - 6, by - 6, bs + 12, bs + 12, openShop); push(rx - 6, by - 6, bs + 12, bs + 12, () => g.boost());
    for (const b of barBoxes) push(b.x - 4, b.y - 8, b.w + 8, b.h + 18, () => g.cmdCook(b.dish));
  }
  const dim = (c, a) => { c.fillStyle = `rgba(66,30,10,${a})`; c.fillRect(0, 0, VW, VH); };
  // панель w×h по центру экрана (ужимается на узком)
  function modal(c, w, h, title, fn) { const s = Math.min(1, (VW - 24) / w, (VH - TOP - BOT - 70) / h); uT = { x: VW / 2 - w * s / 2, y: TOP + (VH - TOP - BOT) / 2 - h * s / 2 + 16, s }; c.save(); c.translate(uT.x, uT.y); c.scale(s, s); A.panel(c, 0, 0, w, h, title); fn(); c.restore(); uT = { x: 0, y: 0, s: 1 }; }
  function btn(c, x, y, w, h, label, color, act) { const px = (pointer.x - uT.x) / uT.s, py = (pointer.y - uT.y) / uT.s; A.button(c, x, y, w, h, label, color, px >= x && px <= x + w && py >= y && py <= y + h); push(x, y, w, h, () => { Snd.click(); act(); }); }

  function drawTitle(c) {
    const g = c.createLinearGradient(0, VH * 0.45, 0, VH); g.addColorStop(0, 'rgba(66,30,10,0)'); g.addColorStop(1, 'rgba(66,30,10,.62)'); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    const w = 620, h = 330, s = Math.min(1, (VW - 24) / w, (VH - 40) / h); uT = { x: VW / 2 - w * s / 2, y: VH - BOT - h * s - 26, s }; c.save(); c.translate(uT.x, uT.y); c.scale(s, s); A.panel(c, 0, 0, w, h, null);
    A.text(c, 'Помоги Розовому носу накормить всех!', w / 2, 58, 26, '#7B3F1F'); btn(c, 110, 92, 400, 98, save.level > 1 ? `Играть · день ${save.level}` : 'Играть', 'green', () => openIntro(save.level));
    btn(c, 40, 224, 172, 66, 'Кухня', 'orange', openShop); btn(c, 224, 224, 172, 66, Music.on ? 'Музыка ✓' : 'Музыка ✗', 'gray', () => Music.toggle()); btn(c, 408, 224, 172, 66, Snd.muted ? 'Звук ✗' : 'Звук ✓', 'gray', () => Snd.toggle()); c.restore(); uT = { x: 0, y: 0, s: 1 };
  }
  function drawIntro(c, g) {
    dim(c, 0.42); const prev = g.n > 1 ? E.levelConfig(g.n - 1) : { menu: [], tables: 0 }, fresh = g.L.menu.filter((d) => prev.menu.indexOf(d) < 0), teach = g.n <= 2, w = 700, h = teach ? 640 : 520;
    modal(c, w, h, `День ${g.n}`, () => {
      A.coinIcon(c, 172, 88, 30); A.text(c, `Заработай ${g.L.goal} монет`, 212, 90, 34, A.BROWN, { align: 'left' }); A.text(c, `${g.L.tables} ${g.L.tables < 5 ? 'столика' : 'столиков'}  ·  ${Math.floor(g.L.dur / 60)}:${String(g.L.dur % 60).padStart(2, '0')}`, w / 2, 138, 24, '#8A5630');
      let y = 176; if (teach) {
        const st = [['Прими заказ', (x, yy) => A.notepad(c, x, yy, 1.25)], ['Приготовь', (x, yy) => A.food(c, 'burger', x, yy, 82)], ['Забери', (x, yy) => { A.food(c, 'burger', x, yy, 70); A.check(c, x + 28, yy + 26, 15); }], ['Отнеси', (x, yy) => A.heart(c, x, yy, 27)]];
        st.forEach((q, i) => { const x = 100 + i * 166.6; A.rr(c, x - 70, y, 140, 150, 24); A.fs(c, '#FFFFFF', '#F0C99C', 3); q[1](x, y + 62); A.text(c, q[0], x, y + 126, 19, A.BROWN); A.circ(c, x - 56, y + 8, 18); A.fs(c, '#F2871C', '#FFF', 3); A.text(c, String(i + 1), x - 56, y + 10, 22, '#FFF'); if (i) A.text(c, '›', x - 83, y + 70, 44, '#E0A060'); });
        A.text(c, 'Подсказки покажут, куда нажать. Можно сразу жать на гостя —', w / 2, y + 182, 19, '#8A5630'); A.text(c, 'повар сам заберёт готовое блюдо и отнесёт.', w / 2, y + 206, 19, '#8A5630'); y += 238;
      }
      if (fresh.length) { A.text(c, g.n === 1 ? 'В меню:' : 'Новое блюдо:', teach ? 210 : w / 2, teach ? y + 40 : y + 10, 27, '#E0473C'); fresh.forEach((d, i) => { const x = teach ? 370 + i * 120 : w / 2 + (i - (fresh.length - 1) / 2) * 160; A.food(c, d, x, teach ? y + 40 : y + 100, teach ? 96 : 150); A.text(c, E.DISHES[d].name, teach ? x + 58 : x, teach ? y + 42 : y + 184, 25, A.BROWN, teach ? { align: 'left' } : {}); }); }
      else { A.text(c, 'Гостей будет больше!', w / 2, y + 16, 30, '#E0473C'); g.L.menu.forEach((d, i) => A.food(c, d, w / 2 + (i - (g.L.menu.length - 1) / 2) * 98, y + 104, 92)); }
      btn(c, w / 2 - 160, h - 122, 320, 88, 'Начать!', 'green', startPlay);
    });
  }
  function drawPause(c) { dim(c, 0.42); modal(c, 480, 480, 'Пауза', () => { btn(c, 70, 74, 340, 84, 'Продолжить', 'green', () => { screen = 'play'; }); btn(c, 70, 176, 340, 84, 'Заново', 'orange', () => openIntro(game.n)); btn(c, 70, 278, 340, 84, 'В меню', 'gray', startTitle); btn(c, 70, 384, 164, 62, Music.on ? 'Музыка ✓' : 'Музыка ✗', 'gray', () => Music.toggle()); btn(c, 246, 384, 164, 62, Snd.muted ? 'Звук ✗' : 'Звук ✓', 'gray', () => Snd.toggle()); }); }
  function drawResult(c, g) {
    const r = g.result; dim(c, 0.46); modal(c, 640, 600, r.win ? 'День окончен!' : 'Не хватило…', () => {
      for (let i = 0; i < 3; i++) { const on = i < r.stars && resultAnim > 0.3 + i * 0.35, s = on ? easeBack(Math.min(1, (resultAnim - 0.3 - i * 0.35) * 3)) : 1; c.save(); c.translate(200 + i * 120, 124 - (i === 1 ? 18 : 0)); c.scale(s, s); A.starShape(c, 0, 0, i === 1 ? 56 : 47, on); c.restore(); }
      A.coinIcon(c, 210, 232, 32); A.text(c, `${r.coins} из ${r.goal}`, 262, 234, 42, A.BROWN, { align: 'left' }); A.text(c, `Накормлено гостей: ${r.served}`, 320, 294, 27, '#3F8A23'); A.text(c, `Ушли голодными: ${r.lost}`, 320, 334, 27, r.lost ? '#E0473C' : '#8A5630'); A.text(c, `В копилке: ${save.wallet}`, 320, 376, 23, '#8A5630');
      btn(c, 110, 410, 420, 84, r.win ? `Дальше · день ${g.n + 1}` : 'Попробовать снова', 'green', () => openIntro(r.win ? g.n + 1 : g.n)); btn(c, 110, 510, 200, 62, r.win ? 'Ещё раз' : 'В меню', 'gray', () => r.win ? openIntro(g.n) : startTitle()); btn(c, 330, 510, 200, 62, 'Кухня', 'orange', openShop);
    });
  }
  function drawShop(c) {
    dim(c, 0.46); modal(c, 700, 800, 'Кухня', () => {
      A.coinIcon(c, 296, 84, 26); A.text(c, String(save.wallet), 336, 86, 38, A.BROWN, { align: 'left' });
      E.UPGRADES.forEach((u, i) => { const y = 124 + i * 112, lv = save.upg[u.id] || 0, max = lv >= u.max; A.rr(c, 34, y, 632, 98, 22); A.fs(c, '#FFFFFF', '#F0D3B0', 3); A.text(c, u.name, 58, y + 31, 27, A.BROWN, { align: 'left' }); A.text(c, u.desc, 58, y + 61, 18.5, '#8A5630', { align: 'left', weight: 800 }); for (let k = 0; k < u.max; k++) { A.circ(c, 66 + k * 24, y + 82, 7.5); A.fs(c, k < lv ? '#7CC242' : '#E9DCCB', '#C9B6A0', 2); }
        if (max) A.text(c, 'Готово', 576, y + 50, 26, '#3F8A23'); else { const cost = u.cost[lv], ok = save.wallet >= cost; btn(c, 496, y + 18, 152, 58, String(cost), ok ? 'green' : 'gray', () => { if (save.wallet >= cost) { save.wallet -= cost; save.upg[u.id] = lv + 1; writeSave(); Snd.coin(); } else { Snd.bad(); say('Не хватает монет'); } }); A.coinIcon(c, 520, y + 47, 14); } });
      btn(c, 200, 698, 300, 70, 'Готово', 'orange', () => { screen = shopReturn; });
    });
  }

  // ---------- эффекты ----------
  function updateFx(dt) {
    for (const f of fx) { if (f.delay > 0) { f.delay -= dt; continue; } f.t += dt; if (f.kind === 'coin') continue; f.x += f.vx * dt; f.y += f.vy * dt; if (f.kind === 'spark') f.vy += 420 * dt; }
    fx = fx.filter((f) => { if (f.t < f.life) return true; if (f.kind === 'coin') coinBump = 1; return false; }); coinBump = Math.max(0, coinBump - dt * 5);
    for (const k in flash) flash[k] = Math.max(0, flash[k] - dt * 3); if (toast) { toast.t += dt; if (toast.t > 2.1) toast = null; }
  }
  function drawFx(c) {
    for (const f of fx) { if (f.delay > 0) continue; const k = f.t / f.life; c.save(); c.globalAlpha = Math.max(0, 1 - Math.max(0, (k - 0.6) / 0.4));
      if (f.kind === 'coins') A.text(c, f.text, f.x, f.y, 42 * (k < 0.15 ? 0.6 + k * 2.7 : 1), '#FFD23F', { stroke: '#8A4B12', lw: 8 }); else if (f.kind === 'coin') { const e = k * k * (3 - 2 * k); c.globalAlpha = 1; A.coinIcon(c, f.x + (48 - f.x) * e, f.y + (TOP + 45 - f.y) * e - Math.sin(k * Math.PI) * 90, 15); } else if (f.kind === 'text') A.text(c, f.text, f.x, f.y, 25, f.color, { stroke: '#FFFFFF', lw: 7 }); else if (f.kind === 'heart') A.heart(c, f.x + Math.sin(f.t * 5) * 5, f.y, 13); else if (f.kind === 'spark') A.star4(c, f.x, f.y, 11 * (1 - k * 0.5), '#FFE066'); else if (f.kind === 'tap') { A.circ(c, f.x, f.y, 12 + k * 26); c.lineWidth = 5 * (1 - k); c.strokeStyle = '#FFFFFF'; c.stroke(); } c.restore(); }
  }

  // ---------- кадр ----------
  let slow = 0, frames = 0;
  function frame(ts) {
    const raw = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; if (last && frames > 60) { slow = slow * 0.95 + (ts - last) * 0.05; if (slow > 27 && dprW > 1 && params.get('tick') !== 'timer') { dprW = Math.max(1, dprW - 0.25); slow = 16; fitWorld(); } } frames++; last = ts; time += raw;
    const play = screen === 'play' && game; let live = 0;
    if (screen === 'title' && shown) { live = raw; if (shown.done) startTitle(); demoBot.step(shown, raw); shown.update(raw); onEvents(shown, true); }
    else if (play) {
      live = raw * speed; idle += raw; const n = Math.max(1, Math.ceil(live / 0.034)); for (let i = 0; i < n && !game.done; i++) { if (autoBot) autoBot.step(game, live / n); game.update(live / n); } onEvents(game, false);
      if (game.done) { const r = game.result; save.wallet += r.coins; if (r.win) { save.level = Math.max(save.level, game.n + 1); save.stars[game.n] = Math.max(save.stars[game.n] || 0, r.stars); Snd.win(); } else Snd.lose(); writeSave(); resultAnim = 0; screen = 'result'; }
    }
    if (screen === 'result') resultAnim += raw; updateFx(raw);
    const g = shown, hint = play ? g.hint() : null, over = play ? pick(g, pointer) : null; const hl = play ? rings(g) : {}; hl.bin = over && over.kind === 'bin'; cv.style.cursor = over ? 'pointer' : 'default';
    world.update(g, screen === 'pause' || screen === 'shop' ? 0 : Math.max(live, screen === 'intro' || screen === 'result' ? raw : 0), hl); world.render();
    const c = ctx, k = cv.width / VW; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, VW, VH); ui = [];
    if (screen !== 'intro' || g.customers.length) drawOverWorld(c, g, play, hint); if (screen !== 'title') drawHud(c, g, play, hint); drawFx(c);
    if (play) {
      // подсказка: первые дни — всегда, потом — если игрок задумался
      const wait = game.n <= 2 ? 0.5 : 6, ht = idle > wait && !game.allTasks().length ? hintTarget(g, hint) : null, cy = VH - BOT - BAR_H - (portrait ? 44 : 42);
      if (toast) A.coach(c, VW / 2, cy, toast.text, VW - 20); else if (ht) { A.coach(c, VW / 2, cy, ht.text, VW - 20); }
      if (ht) A.hand(c, ht.x, ht.y, charK(), time);
    }
    if (screen === 'title') drawTitle(c); else if (screen === 'intro') drawIntro(c, game); else if (screen === 'pause') drawPause(c); else if (screen === 'result') drawResult(c, game); else if (screen === 'shop') { drawShop(c); if (toast) A.coach(c, VW / 2, VH - 40, toast.text, VW - 20); }
    next();
  }
  // ?tick=timer — для автотестов в фоновой вкладке, где кадры анимации не идут
  function next() { if (params.get('tick') === 'timer') setTimeout(() => frame(performance.now()), 16); else requestAnimationFrame(frame); }
  resize();
  if (params.get('level')) { openIntro(+params.get('level')); if (autoBot || params.has('go')) startPlay(); const w = +(params.get('warp') || 0); if (w && autoBot) { for (let i = 0; i < w * 60; i++) { autoBot.step(game, 1 / 60); game.update(1 / 60); } game.events.length = 0; } } else startTitle();
  window.__elina = { get game() { return game; }, get shown() { return shown; }, get screen() { return screen; }, get toast() { return toast && toast.text; }, get bar() { return barBoxes; }, get ui() { return ui; }, E, save, world, P, music: Music, view: () => ({ U, VW, VH }), hint: () => hintTarget(shown, shown.hint()) };
  next();
})();
