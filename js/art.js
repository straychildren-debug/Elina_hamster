/* Elina — 2D-интерфейс поверх 3D-сцены: облачка, кнопки, панели. Еда — иконки, снятые с 3D-моделей. */
(function (root) {
  'use strict';
  const OL = '#6b3f26', FONT = '"Nunito", "Segoe UI", Arial, sans-serif', PI2 = Math.PI * 2;
  const CREAM = '#FFF6E8', BORDER = '#E6C49C', BROWN = '#4A2C1A';
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, PI2); }
  function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, PI2); }
  function fs(c, fill, stroke, lw) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  }
  function lg(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(s[0], s[1])); return g; }
  function rg(c, x, y, r0, r1, stops) { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((s) => g.addColorStop(s[0], s[1])); return g; }
  function text(c, str, x, y, size, color, opts) {
    opts = opts || {};
    c.font = `${opts.weight || 900} ${size}px ${opts.font || FONT}`;
    c.textAlign = opts.align || 'center';
    c.textBaseline = opts.base || 'middle';
    if (opts.stroke) { c.lineWidth = opts.lw || 6; c.strokeStyle = opts.stroke; c.lineJoin = 'round'; c.strokeText(str, x, y); }
    c.fillStyle = color; c.fillText(str, x, y);
  }
  function shade(hex, pct) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = pct / 100;
    if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  function star4(c, x, y, r, col) {
    c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.closePath(); fs(c, col);
  }
  function perimeterArc(c, x, y, w, h, ratio) {
    // рисуем часть контура скруглённого прямоугольника (по часовой, от верхней середины)
    const r = h / 2, straight = w - 2 * r, total = 2 * straight + PI2 * r;
    let left = total * Math.max(0, Math.min(1, ratio));
    c.beginPath(); const cx = x + w / 2; c.moveTo(cx, y);
    const seg = (len, fn) => { const l = Math.min(left, len); if (l > 0) fn(l / len); left -= l; };
    seg(straight / 2, (k) => c.lineTo(cx + straight / 2 * k, y));
    seg(Math.PI * r, (k) => c.arc(x + w - r, y + r, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * k));
    seg(straight, (k) => c.lineTo(x + w - r - straight * k, y + h));
    seg(Math.PI * r, (k) => c.arc(x + r, y + r, r, Math.PI / 2, Math.PI / 2 + Math.PI * k));
    seg(straight / 2, (k) => c.lineTo(x + r + straight / 2 * k, y));
    c.stroke();
  }
  function heart(c, x, y, s) {
    c.beginPath(); c.moveTo(x, y + s * 0.8);
    c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.45);
    c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.8);
    c.closePath(); fs(c, lg(c, 0, y - s, 0, y + s, [[0, '#FF6F8A'], [1, '#E53958']]), '#B8243F', 2.5);
    ell(c, x - s * 0.45, y - s * 0.35, s * 0.2, s * 0.12, -0.6); fs(c, 'rgba(255,255,255,0.7)');
  }
  function angryMark(c, x, y) {
    c.strokeStyle = '#E53935'; c.lineWidth = 6; c.lineCap = 'round';
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((q) => { c.beginPath(); c.moveTo(x + q[0] * 6, y + q[1] * 20); c.quadraticCurveTo(x + q[0] * 8, y + q[1] * 8, x + q[0] * 20, y + q[1] * 6); c.stroke(); });
  }
  function pill(c, x, y, w, h) {
    rr(c, x, y + 4, w, h, h / 2); fs(c, 'rgba(120,60,20,0.18)');
    rr(c, x, y, w, h, h / 2); fs(c, lg(c, 0, y, 0, y + h, [[0, '#FFFBF3'], [1, '#FCEBD5']]), BORDER, 4);
  }
  function coinIcon(c, x, y, r) {
    circ(c, x, y + 3, r); fs(c, '#C9780F');
    circ(c, x, y, r); fs(c, lg(c, 0, y - r, 0, y + r, [[0, '#FFE066'], [1, '#F5A623']]), '#D98A1C', 3);
    circ(c, x, y, r * 0.74); fs(c, null, 'rgba(200,120,20,0.6)', 3);
    text(c, '$', x, y + 2, r * 1.1, '#FFF3C4', { stroke: '#D27F12', lw: 5 });
  }
  function panel(c, x, y, w, h, title) {
    rr(c, x, y + 10, w, h, 40); fs(c, 'rgba(80,40,15,0.3)');
    rr(c, x, y, w, h, 40); fs(c, lg(c, 0, y, 0, y + h, [[0, '#C27A45'], [1, '#9A5A30']]), OL, 5);
    rr(c, x + 16, y + 16, w - 32, h - 32, 30); fs(c, lg(c, 0, y, 0, y + h, [[0, '#FFF8EE'], [1, '#FBE5C8']]), '#E3B98B', 3);
    if (title) {
      const tw = Math.max(260, title.length * 26 + 80);
      rr(c, x + w / 2 - tw / 2, y - 34, tw, 72, 36); fs(c, lg(c, 0, y - 34, 0, y + 38, [[0, '#F0675B'], [1, '#C9433A']]), OL, 4);
      text(c, title, x + w / 2, y + 3, 38, '#FFFFFF', { stroke: '#8E2A22', lw: 6 });
    }
  }
  function button(c, x, y, w, h, label, color, hover) {
    const cols = { green: ['#8AD45A', '#4FA22C', '#2F7A16'], orange: ['#FFC650', '#F28C1B', '#B8620A'], gray: ['#E9DED2', '#C8B8A6', '#8E7A66'], red: ['#F27B6E', '#D4483D', '#9E2A22'] }[color || 'green'];
    rr(c, x, y + 7, w, h, h / 2); fs(c, cols[2]);
    rr(c, x, y + (hover ? 2 : 0), w, h, h / 2); fs(c, lg(c, 0, y, 0, y + h, [[0, cols[0]], [1, cols[1]]]), cols[2], 3);
    rr(c, x + 14, y + 6 + (hover ? 2 : 0), w - 28, h * 0.32, h * 0.16); fs(c, 'rgba(255,255,255,0.3)');
    text(c, label, x + w / 2, y + h / 2 + 2 + (hover ? 2 : 0), Math.min(36, h * 0.46), '#FFFFFF', { stroke: cols[2], lw: 6 });
    return { x, y, w, h };
  }
  function starShape(c, x, y, r, filled) {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.48 : r; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
    c.closePath();
    fs(c, filled ? lg(c, 0, y - r, 0, y + r, [[0, '#FFE066'], [1, '#F5A623']]) : '#E9DCCB', filled ? '#C9780F' : '#C9B6A0', 4);
  }
  // иконка блюда: s — сторона квадрата
  function food(c, d, x, y, s, alpha) { const im = root.Food && root.Food.icons[d]; if (!im) return; c.save(); if (alpha != null) c.globalAlpha *= alpha; c.imageSmoothingQuality = 'high'; c.drawImage(im, x - s / 2, y - s / 2, s, s); c.restore(); }
  function notepad(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(-0.08);
    rr(c, -17, -20, 32, 42, 5); fs(c, '#FFFFFF', '#8A4B22', 3); rr(c, -17, -20, 32, 10, 4); fs(c, '#E8503F', '#8A4B22', 3);
    c.strokeStyle = '#CDA987'; c.lineWidth = 3; for (const yy of [-2, 6, 14]) { c.beginPath(); c.moveTo(-10, yy); c.lineTo(yy === 14 ? 2 : 8, yy); c.stroke(); }
    c.rotate(0.72); rr(c, 12, -20, 8, 30, 2); fs(c, '#FFC53A', '#8A4B22', 2.6); c.beginPath(); c.moveTo(12, 10); c.lineTo(20, 10); c.lineTo(16, 18); c.closePath(); fs(c, '#FFE9CF', '#8A4B22', 2.4); c.restore();
  }
  function check(c, x, y, r) { circ(c, x, y, r); fs(c, '#5DB82F', '#FFFFFF', r * 0.24); c.strokeStyle = '#FFFFFF'; c.lineWidth = r * 0.3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - r * 0.45, y + r * 0.02); c.lineTo(x - r * 0.1, y + r * 0.38); c.lineTo(x + r * 0.48, y - r * 0.36); c.stroke(); }
  function ringP(c, x, y, r, p, col, w) { c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = 'rgba(120,70,40,.18)'; circ(c, x, y, r); c.stroke(); if (p > 0) { c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + PI2 * Math.min(1, p)); c.stroke(); } }
  const patCol = (k) => k > 0.55 ? '#6CC23A' : k > 0.28 ? '#FFB020' : '#F0473C';

  // облачко над гостем. o: {kind:'call'|'order'|'wait'|'angry', items:[{d, st, p}], ratio, pop, time, busy, glow}; хвостик смотрит вниз в точку (x,y)
  function bubble(c, x, y, k, o) {
    const n = o.kind === 'order' ? o.items.length : 1, h = 88, w = o.kind === 'order' ? 88 + (n - 1) * 70 : 84, t = o.time || 0;
    c.save(); c.translate(x, y); c.scale(k * (o.pop || 1), k * (o.pop || 1));
    if (o.kind === 'call' || o.ratio < 0.28) c.translate(0, -Math.abs(Math.sin(t * 5)) * 7);
    const cy = -26 - h / 2;
    if (o.glow) { rr(c, -w / 2 - 9, cy - h / 2 - 9, w + 18, h + 18, 52); fs(c, `rgba(255,214,70,${0.45 + 0.3 * Math.sin(t * 6)})`); }
    c.beginPath(); c.moveTo(-15, -36); c.lineTo(0, 0); c.lineTo(15, -36); c.closePath(); fs(c, '#FFFFFF', '#C98F62', 3);
    rr(c, -w / 2, cy - h / 2, w, h, 40); fs(c, o.kind === 'call' ? '#FFF3C9' : '#FFFFFF', '#C98F62', 3);
    c.beginPath(); c.moveTo(-13, -38); c.lineTo(13, -38); c.lineTo(8, -22); c.lineTo(-8, -22); c.closePath(); fs(c, o.kind === 'call' ? '#FFF3C9' : '#FFFFFF');
    if (o.ratio != null) { c.lineCap = 'round'; c.lineWidth = 7; c.strokeStyle = 'rgba(120,70,40,.12)'; perimeterArc(c, -w / 2 + 6, cy - h / 2 + 6, w - 12, h - 12, 1); c.strokeStyle = patCol(o.ratio); perimeterArc(c, -w / 2 + 6, cy - h / 2 + 6, w - 12, h - 12, o.ratio); }
    if (o.kind === 'call') { notepad(c, 0, cy, 1.05); if (o.busy) check(c, w / 2 - 6, cy - h / 2 + 10, 15); }
    else if (o.kind === 'wait') { c.strokeStyle = '#B98A66'; c.lineWidth = 5; circ(c, 0, cy, 17); c.stroke(); c.beginPath(); c.moveTo(0, cy - 10); c.lineTo(0, cy); c.lineTo(7, cy + 4); c.stroke(); }
    else if (o.kind === 'angry') angryMark(c, 0, cy);
    else o.items.forEach((q, i) => { const ix = (i - (n - 1) / 2) * 70; food(c, q.d, ix, cy, 56); if (q.st === 'ready') check(c, ix + 23, cy + 23, 13); else if (q.st === 'cook') { circ(c, ix + 23, cy + 23, 14); fs(c, '#FFFFFF'); ringP(c, ix + 23, cy + 23, 10, q.p, '#F29A1B', 6); } });
    c.restore();
  }

  // ---------- верхняя строка ----------
  function coins(c, x, y, v, goal, bump) {
    pill(c, x, y, 236, 62); coinIcon(c, x + 34, y + 31, 34); c.save(); c.translate(x + 124, y + 32); c.scale(1 + bump * 0.18, 1 + bump * 0.18); text(c, String(v), 0, 0, 38, BROWN); c.restore();
    circ(c, x + 203, y + 31, 21); fs(c, lg(c, 0, y + 10, 0, y + 52, [[0, '#8AD45A'], [1, '#5BAE36']]), '#3F8A23', 3); c.strokeStyle = '#FFF'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 193, y + 31); c.lineTo(x + 213, y + 31); c.moveTo(x + 203, y + 21); c.lineTo(x + 203, y + 41); c.stroke();
    if (goal) { const p = Math.min(1, v / goal), gx = x + 14, gy = y + 72; rr(c, gx, gy, 208, 24, 12); fs(c, 'rgba(255,246,232,.95)', BORDER, 2.5); if (p > 0) { rr(c, gx + 3, gy + 3, Math.max(18, 202 * p), 18, 9); fs(c, p >= 1 ? '#FFC93C' : '#8BD04F'); } text(c, p >= 1 ? 'цель выполнена!' : `цель: ${v} из ${goal}`, gx + 104, gy + 13, 17, BROWN, { weight: 900 }); }
  }
  function timer(c, x, y, secs, time) {
    pill(c, x, y, 186, 62); const warn = secs <= 15 && secs > 0, cx = x + 32, cy = y + 31; circ(c, cx, cy, 33); fs(c, lg(c, 0, y, 0, y + 62, [[0, '#FFB84D'], [1, '#EE8A1E']]), '#C96A10', 3); circ(c, cx, cy, 24); fs(c, '#FFFDF8', '#C96A10', 2);
    c.strokeStyle = BROWN; c.lineWidth = 4; c.lineCap = 'round'; const a = -Math.PI / 2 - secs / 60 * PI2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16); c.moveTo(cx, cy); c.lineTo(cx + 8, cy + 5); c.stroke();
    const s = Math.ceil(secs); text(c, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, x + 122, y + 33, 38 * (warn ? 1 + 0.07 * Math.sin(time * 10) : 1), warn ? '#E53935' : BROWN);
  }
  function square(c, x, y, s) { rr(c, x, y + 5, s, s, s * 0.28); fs(c, 'rgba(120,60,20,.25)'); rr(c, x, y, s, s, s * 0.28); fs(c, lg(c, 0, y, 0, y + s, [[0, '#FFFBF3'], [1, '#FCEBD5']]), BORDER, 4); }
  function pauseBtn(c, x, y, s) { square(c, x, y, s); rr(c, x + s * 0.29, y + s * 0.25, s * 0.15, s * 0.5, 4); fs(c, '#7A3E1E'); rr(c, x + s * 0.56, y + s * 0.25, s * 0.15, s * 0.5, 4); fs(c, '#7A3E1E'); }
  function musicBtn(c, x, y, s, on) { square(c, x, y, s); c.save(); c.translate(x + s / 2, y + s / 2); c.scale(s / 64, s / 64); const col = on ? '#7A3E1E' : '#B9A08A'; c.strokeStyle = col; c.lineWidth = 5; c.lineCap = 'round'; ell(c, -11, 12, 8, 6, -0.4); fs(c, col); ell(c, 11, 8, 8, 6, -0.4); fs(c, col); c.beginPath(); c.moveTo(-4, 11); c.lineTo(-4, -15); c.lineTo(18, -19); c.lineTo(18, 7); c.stroke(); if (!on) { c.strokeStyle = '#E53935'; c.beginPath(); c.moveTo(-20, 20); c.lineTo(20, -20); c.stroke(); } c.restore(); }

  // ---------- нижняя строка ----------
  function hat(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(-27, 14); c.bezierCurveTo(-52, 8, -50, -30, -24, -28); c.bezierCurveTo(-18, -52, 18, -52, 24, -28); c.bezierCurveTo(50, -30, 52, 8, 27, 14); c.lineTo(25, 36); c.quadraticCurveTo(0, 43, -25, 36); c.closePath(); fs(c, lg(c, 0, -48, 0, 40, [[0, '#FFFFFF'], [1, '#E6DDF2']]), '#5C4668', 3.6); c.strokeStyle = 'rgba(92,70,104,.35)'; c.lineWidth = 3; for (const q of [-12, 0, 12]) { c.beginPath(); c.moveTo(q, 16); c.lineTo(q * 0.95, 34); c.stroke(); } c.restore(); }
  function shopBtn(c, x, y, s, badge, time) { square(c, x, y, s); hat(c, x + s / 2, y + s * 0.46, s / 124); text(c, 'Кухня', x + s / 2, y + s * 0.86, s * 0.17, BROWN); if (badge) { const k = 1 + 0.08 * Math.sin(time * 6); circ(c, x + s - 8, y + 8, 18 * k); fs(c, '#E53935', '#FFF', 4); text(c, '!', x + s - 8, y + 10, 25, '#FFF'); } }
  function boostBtn(c, x, y, r, g, time) {
    const T = g.chef.boostT, cd = g.chef.boostCd; if (T > 0) { circ(c, x, y, r + 9 + Math.sin(time * 12) * 4); fs(c, 'rgba(255,215,90,.5)'); }
    circ(c, x, y + 5, r + 2); fs(c, 'rgba(120,60,20,.3)'); circ(c, x, y, r); fs(c, lg(c, 0, y - r, 0, y + r, [[0, '#FFD95E'], [1, '#F29A1B']]), '#D97F17', 5); circ(c, x, y, r - 6); fs(c, null, 'rgba(255,255,255,.55)', 3);
    c.save(); c.translate(x + 2, y); c.rotate(-0.14); c.scale(r / 74, r / 74); c.beginPath(); c.moveTo(-42, 14); c.quadraticCurveTo(-46, -20, -30, -30); c.quadraticCurveTo(-18, -20, -4, -28); c.quadraticCurveTo(6, -6, 24, -2); c.quadraticCurveTo(48, 2, 50, 18); c.closePath(); fs(c, lg(c, 0, -28, 0, 18, [[0, '#5B9BF2'], [1, '#2F6CC9']]), '#1F3F78', 3.5); rr(c, -46, 12, 100, 15, 7); fs(c, '#FFF', '#1F3F78', 3); c.strokeStyle = '#FFF'; c.lineWidth = 4; for (const l of [[-14, -16, 0, -22], [-8, -8, 6, -14], [0, 0, 12, -7]]) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke(); } c.restore();
    if (cd > 0 && T <= 0) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + PI2 * cd / 25); c.closePath(); fs(c, 'rgba(60,40,30,.5)'); text(c, String(Math.ceil(cd)), x, y + 2, r * 0.62, '#FFF', { stroke: 'rgba(60,40,30,.6)', lw: 6 }); }
  }
  function dishBar(c, x, y, w, h, g, time, flash, hint) {
    const menu = g.L.menu, n = menu.length, free = g.freeStoveSlots(), boxes = [];
    rr(c, x, y + 6, w, h, 34); fs(c, 'rgba(110,50,15,.28)'); rr(c, x, y, w, h, 34); fs(c, lg(c, 0, y, 0, y + h, [[0, '#FFD9AE'], [1, '#F2A968']]), '#C97A3E', 4);
    // занятость плиты
    const tot = g.maxCooking, pw = 34 + tot * 30, px = x + w / 2 - pw / 2; rr(c, px, y - 17, pw, 30, 15); fs(c, '#FFF6E8', '#C97A3E', 3); flame(c, px + 18, y - 1, 0.62, 1); for (let i = 0; i < tot; i++) { circ(c, px + 44 + i * 30, y - 2, 8.5); fs(c, i < tot - free ? '#F2711C' : '#EBD9C4', '#B98A5E', 2.5); }
    const pad = 14, gap = n > 4 ? 8 : 14, sw = Math.min(170, (w - pad * 2 - gap * (n - 1)) / n), x0 = x + (w - sw * n - gap * (n - 1)) / 2;
    menu.forEach((d, i) => {
      const sx = x0 + i * (sw + gap), sy = y + 20, sh = h - 34, f = flash[d] || 0, need = g.toCook(d), can = free > 0, hot = need > 0 && can, on = hint === d;
      c.save(); if (f > 0) c.translate(Math.sin(time * 60) * 6 * f, 0); if (hot) c.translate(0, -Math.abs(Math.sin(time * 4 + i)) * 5);
      if (hot) { rr(c, sx - 6, sy - 6, sw + 12, sh + 12, 28); fs(c, `rgba(255,236,90,${0.65 + 0.35 * Math.sin(time * 6)})`); }
      rr(c, sx, sy + 4, sw, sh, 22); fs(c, 'rgba(140,70,20,.28)'); rr(c, sx, sy, sw, sh, 22); fs(c, hot ? '#FFFBEA' : can ? '#FFF3E0' : '#F0DDC8', f > 0 ? '#E53935' : hot ? '#F2A01B' : '#E9BC8D', hot ? 4 : 3);
      const s = Math.min(sw * 0.84, sh * 0.70); food(c, d, sx + sw / 2, sy + sh * 0.42, s, can || need === 0 ? (need || can ? 1 : 0.6) : 0.6);
      let p = -1, cnt = 0; for (const j of g.cooking) if (j.dish === d) { cnt++; p = Math.max(p, j.t / j.total); } const pend = g.pendingCooks(d);
      const by = sy + sh - 23, bw = sw - 20;
      if (cnt) { rr(c, sx + 10, by, bw, 15, 7.5); fs(c, '#E8D6C2', '#C9A27C', 2); rr(c, sx + 12, by + 2, Math.max(11, (bw - 4) * p), 11, 5.5); fs(c, '#7CC93C'); if (cnt + pend > 1) text(c, '×' + (cnt + pend), sx + 18, sy + 16, 18, '#5BA52A'); }
      else text(c, pend ? 'иду…' : root.Elina.DISHES[d].name, sx + sw / 2, by + 7, Math.min(19, sw * 0.19), pend ? '#D9730D' : '#7A4A2A');
      if (need) { const r = 17; circ(c, sx + sw - 9, sy + 9, r); fs(c, '#F0473C', '#FFF', 3.5); text(c, String(need), sx + sw - 9, sy + 11, 22, '#FFF'); }
      c.restore(); boxes.push({ dish: d, x: sx, y: sy, w: sw, h: sh });
    });
    return boxes;
  }
  function flame(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(0, 18); c.bezierCurveTo(-20, 18, -17, -4, -5, -12); c.bezierCurveTo(-4, -4, 2, -6, 1, -22); c.bezierCurveTo(16, -12, 20, 18, 0, 18); c.closePath(); fs(c, lg(c, 0, -20, 0, 18, [[0, '#FFC21F'], [1, '#F2571C']]), '#A83A0C', 2.5); c.restore(); }
  // «рука», показывающая, куда нажать
  function hand(c, x, y, k, time) {
    const b = Math.sin(time * 6) * 9; c.save(); c.translate(x + 6 + b * 0.5, y + 8 + b); c.scale(k, k); c.rotate(-0.35); c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-9, 42); c.lineTo(-9, 8); c.quadraticCurveTo(-9, -2, 0, -2); c.quadraticCurveTo(9, -2, 9, 8); c.lineTo(9, 30); c.quadraticCurveTo(14, 25, 22, 28); c.quadraticCurveTo(29, 26, 35, 32); c.quadraticCurveTo(46, 32, 46, 46); c.quadraticCurveTo(46, 76, 24, 82); c.lineTo(4, 82); c.quadraticCurveTo(-14, 74, -26, 54); c.quadraticCurveTo(-28, 42, -9, 48); c.closePath();
    c.shadowColor = 'rgba(70,30,10,.45)'; c.shadowBlur = 14; c.shadowOffsetY = 6; fs(c, '#FFFFFF'); c.shadowColor = 'transparent'; fs(c, '#FFFFFF', '#5A2C12', 4); c.restore();
  }
  function coach(c, x, y, str, maxW) { let s = 27; c.font = `900 ${s}px ${FONT}`; let w = c.measureText(str).width; if (w > maxW - 50) { s *= (maxW - 50) / w; c.font = `900 ${s}px ${FONT}`; w = c.measureText(str).width; } rr(c, x - w / 2 - 25, y - 24, w + 50, 48, 24); fs(c, 'rgba(84,42,16,.93)', '#FFD27A', 3); text(c, str, x, y + 1.5, s, '#FFF6E2'); }

  root.Art = { rr, ell, circ, fs, lg, rg, text, shade, FONT, BROWN, food, notepad, check, ringP, bubble, heart, coinIcon, star4, starShape, coins, timer, pauseBtn, musicBtn, shopBtn, boostBtn, dishBar, flame, hand, coach, hat, panel, button };
})(window);
