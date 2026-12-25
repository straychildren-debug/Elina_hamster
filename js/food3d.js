/* Elina — 3D-еда и посуда. Из этих же моделей рендерятся иконки для кнопок и облачков. */
(function (root) {
  'use strict';
  const T = root.THREE, H = root.Ham, mat = H.mat, mesh = H.mesh, sphere = H.sphere;
  const V3 = T.Vector3, PI = Math.PI;
  const cache = new Map(), geo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const add = (g, m, x, y, z, rx, ry, rz) => { m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m; };
  const lathe = (pts, seg) => new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), seg || 40);
  // волнистый лист салата
  const leafGeo = (r, waves, amp) => geo('leaf' + r + waves + amp, () => {
    const g = new T.CircleGeometry(r, 48, 0, PI * 2); g.rotateX(-PI / 2); const p = g.attributes.position;
    for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.09 * Math.sin(a * waves); p.setXYZ(i, p.getX(i) * k, Math.sin(a * waves) * amp - 0.012, p.getZ(i) * k); }
    g.computeVertexNormals(); return g;
  });
  const leafM = () => mat('#8fd63c', { roughness: 0.6, side: T.DoubleSide }), leafM2 = () => mat('#6abf2c', { roughness: 0.6, side: T.DoubleSide });

  const FOOD = {
    burger() {
      const g = new T.Group(), bun = mat('#f2a035', { roughness: 0.42 });
      add(g, mesh(geo('bunB', () => lathe([[0, 0], [0.24, 0], [0.285, 0.03], [0.29, 0.07], [0.27, 0.095], [0, 0.10]])), bun), 0, 0, 0);
      add(g, mesh(leafGeo(0.33, 9, 0.022), leafM2()), 0, 0.12, 0);
      add(g, mesh(geo('patty', () => lathe([[0, 0], [0.26, 0], [0.30, 0.03], [0.30, 0.06], [0.27, 0.09], [0, 0.09]])), mat('#6b341a', { roughness: 0.75 })), 0, 0.12, 0);
      add(g, mesh(geo('cheese', () => new T.BoxGeometry(0.45, 0.022, 0.45)), mat('#ffcb2e', { roughness: 0.4 })), 0, 0.222, 0, 0, PI / 4, 0);
      add(g, mesh(geo('tomS', () => new T.CylinderGeometry(0.255, 0.255, 0.035, 32)), mat('#e8392b', { roughness: 0.35 })), 0, 0.252, 0);
      add(g, mesh(leafGeo(0.325, 11, 0.024), leafM()), 0, 0.29, 0, 0, 0.4, 0);
      add(g, mesh(geo('bunT', () => lathe([[0.27, 0], [0.30, 0.03], [0.295, 0.08], [0.25, 0.155], [0.17, 0.205], [0.08, 0.228], [0, 0.232]])), bun), 0, 0.295, 0);
      const seed = mat('#fff1c9', { roughness: 0.6 });
      for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.045 + 0.19 * Math.sqrt(i / 22), y = 0.232 * Math.sqrt(Math.max(0, 1 - Math.pow(r / 0.31, 2.3))); const s = sphere(0.014, seed, 1, 0.6, 1.7, 6); s.castShadow = false; add(g, s, Math.cos(a) * r, 0.297 + y, Math.sin(a) * r, 0, a, 0); }
      return g;
    },
    pizza() {
      const g = new T.Group();
      const wedge = (r, h, a) => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(r * Math.cos(a), -r * Math.sin(a)); s.absarc(0, 0, r, -a, a, false); s.closePath(); const e = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 20 }); e.rotateX(-PI / 2); return e; };
      const w = new T.Group(); w.position.x = -0.36; g.add(w);
      add(w, mesh(geo('pzD', () => wedge(0.72, 0.045, 0.42)), mat('#e79a3c', { roughness: 0.6 })));
      add(w, mesh(geo('pzC', () => wedge(0.65, 0.03, 0.40)), mat('#ffc93f', { roughness: 0.4 })), 0, 0.055, 0);
      add(w, mesh(geo('pzK', () => new T.TorusGeometry(0.70, 0.055, 12, 24, 0.86)), mat('#d9842c', { roughness: 0.6 })), 0, 0.07, 0, PI / 2, 0, -0.43);
      const pep = mat('#cf3522', { roughness: 0.4 }), rim = mat('#a5240f', { roughness: 0.5 });
      [[0.26, 0.02], [0.43, 0.10], [0.45, -0.10], [0.57, 0.02]].forEach((q) => { add(w, mesh(geo('pep', () => new T.CylinderGeometry(0.062, 0.066, 0.02, 20)), pep), q[0], 0.105, q[1]); const t = mesh(geo('pepR', () => new T.TorusGeometry(0.062, 0.008, 6, 20)), rim, false); add(w, t, q[0], 0.112, q[1], PI / 2); });
      [[0.33, -0.06], [0.52, 0.17], [0.55, -0.18]].forEach((q, i) => { const l = sphere(0.03, leafM2(), 1.4, 0.25, 0.8, 8); add(w, l, q[0], 0.108, q[1], 0, i, 0); });
      return g;
    },
    coffee() {
      const g = new T.Group(), por = mat('#fff7f4', { roughness: 0.22 });
      add(g, mesh(geo('sau', () => lathe([[0, 0.012], [0.16, 0.012], [0.27, 0.05], [0.285, 0.058], [0.27, 0.03], [0.16, 0], [0, 0]])), por));
      add(g, mesh(geo('cup', () => lathe([[0, 0.03], [0.10, 0.03], [0.16, 0.09], [0.19, 0.19], [0.20, 0.28], [0.182, 0.28], [0.172, 0.19], [0.14, 0.10], [0, 0.07]])), por));
      add(g, mesh(geo('cof', () => new T.CircleGeometry(0.182, 32)), mat('#4b2210', { roughness: 0.15 }), false), 0, 0.245, 0, -PI / 2);
      add(g, mesh(geo('cofR', () => new T.TorusGeometry(0.155, 0.016, 8, 32)), mat('#a8683a', { roughness: 0.4 }), false), 0, 0.244, 0, PI / 2);
      const hs = new T.Shape(); hs.moveTo(0, -0.07); hs.bezierCurveTo(-0.13, 0.02, -0.06, 0.10, 0, 0.045); hs.bezierCurveTo(0.06, 0.10, 0.13, 0.02, 0, -0.07);
      add(g, mesh(geo('cofH', () => new T.ShapeGeometry(hs)), mat('#ecc9a0', { roughness: 0.4 }), false), 0, 0.2475, 0, -PI / 2);
      add(g, mesh(geo('cupH', () => new T.TorusGeometry(0.075, 0.022, 10, 20)), por), 0.235, 0.17, 0);
      return g;
    },
    soup() {
      const g = new T.Group(), por = mat('#fff7f4', { roughness: 0.22 });
      add(g, mesh(geo('bowl', () => lathe([[0, 0], [0.13, 0], [0.14, 0.025], [0.25, 0.10], [0.31, 0.20], [0.32, 0.235], [0.30, 0.235], [0.285, 0.20], [0.22, 0.11], [0, 0.06]])), por));
      add(g, mesh(geo('bowlR', () => new T.TorusGeometry(0.312, 0.012, 8, 40)), mat('#5f93dd', { roughness: 0.3 }), false), 0, 0.228, 0, PI / 2);
      add(g, mesh(geo('sou', () => new T.CircleGeometry(0.29, 36)), mat('#f58a1f', { roughness: 0.18 }), false), 0, 0.195, 0, -PI / 2);
      const c = ['#ffd45a', '#7bc83a', '#e4452f', '#ffd45a', '#f7e3a0', '#7bc83a', '#e4452f', '#ffd45a', '#7bc83a'];
      c.forEach((k, i) => { const a = i * 2.4, r = 0.06 + 0.17 * Math.sqrt(i / 9); add(g, sphere(0.042, mat(k, { roughness: 0.4 }), 1.1, 0.55, 0.9, 10), Math.cos(a) * r, 0.205, Math.sin(a) * r, 0, a, 0); });
      return g;
    },
    salad() {
      const g = new T.Group();
      add(g, mesh(geo('bowlW', () => lathe([[0, 0], [0.14, 0], [0.24, 0.07], [0.32, 0.19], [0.33, 0.23], [0.305, 0.23], [0.22, 0.10], [0, 0.05]])), mat('#c77a3c', { roughness: 0.5 })));
      for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.20 * Math.sqrt(i / 11); add(g, mesh(leafGeo(0.135, 7, 0.026), i % 2 ? leafM() : leafM2()), Math.cos(a) * r, 0.25 + 0.09 * (1 - r / 0.2) + (i % 3) * 0.012, Math.sin(a) * r, Math.sin(a) * 0.5, a, -Math.cos(a) * 0.5); }
      [[0.13, 0.10], [-0.12, 0.08], [0.02, -0.14], [-0.02, 0.17]].forEach((q) => add(g, sphere(0.062, mat('#ea3a2c', { roughness: 0.2 }), 1, 0.95, 1, 14), q[0], 0.36, q[1]));
      [[0.02, 0.02], [0.15, -0.07], [-0.15, -0.07]].forEach((q, i) => { add(g, mesh(geo('cuc', () => new T.CylinderGeometry(0.066, 0.066, 0.022, 20)), mat('#d9f0a3', { roughness: 0.4 })), q[0], 0.385, q[1], 0.4 * (i - 1), 0, 0.3); });
      return g;
    },
    cake() {
      const g = new T.Group();
      const wrap = geo('wrap', () => { const c = new T.CylinderGeometry(0.21, 0.15, 0.20, 48, 1), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.045 * Math.sign(Math.sin(a * 14)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } c.computeVertexNormals(); return c; });
      add(g, mesh(wrap, mat('#f06d9c', { roughness: 0.6 })), 0, 0.10, 0);
      const cr = mat('#ffe3ee', { roughness: 0.45 });
      [[0.20, 0.075, 0.225], [0.155, 0.07, 0.31], [0.10, 0.06, 0.385], [0.045, 0.045, 0.445]].forEach((q, i) => add(g, mesh(geo('cr' + i, () => new T.TorusGeometry(q[0] * 0.72, q[1], 14, 30)), cr), 0, q[2], 0, PI / 2 + 0.10, 0.10, 0));
      add(g, sphere(0.14, cr, 1, 0.9, 1), 0, 0.30, 0);
      add(g, sphere(0.07, mat('#e2203a', { roughness: 0.12 })), 0, 0.52, 0);
      add(g, H.tube([new V3(0, 0.57, 0), new V3(0.02, 0.65, 0), new V3(0.08, 0.70, 0)], 0.008, mat('#4f7a22'), false, 8));
      ['#ff5a7e', '#ffd23f', '#7fd1ff', '#8fd63c'].forEach((k, j) => { for (let i = 0; i < 4; i++) { const a = i * 1.57 + j * 0.4, y = 0.27 + ((i * 3 + j) % 4) * 0.055, r = 0.225 - (y - 0.25) * 0.55; add(g, sphere(0.014, mat(k), 2, 0.8, 0.8, 6), Math.cos(a) * r, y, Math.sin(a) * r, 0, a, 0.6); } });
      return g;
    },
  };
  function plate(r) {
    r = r || 0.36;
    const m = mesh(geo('plate', () => lathe([[0, 0.012], [0.60, 0.012], [0.66, 0.03], [0.95, 0.075], [1, 0.085], [0.97, 0.055], [0.62, 0], [0, 0]], 48)), mat('#fbf4ff', { roughness: 0.2 }));
    m.scale.set(r, r * 1.1, r); return m;
  }
  const make = (d) => FOOD[d]();

  // ---------- иконки из моделей ----------
  const icons = {};
  function renderIcons(renderer, env) {
    const S = 256, sc = new T.Scene(); sc.environment = env;
    sc.add(new T.HemisphereLight('#ffffff', '#ffd9b8', 1.7)); const l = new T.DirectionalLight('#fff3e0', 2.4); l.position.set(-2, 4, 3); sc.add(l);
    const cam = new T.PerspectiveCamera(22, 1, 0.1, 20), rt = new T.WebGLRenderTarget(S * 2, S * 2, { samples: 4, colorSpace: T.SRGBColorSpace });
    const buf = new Uint8Array(S * S * 16), old = renderer.getRenderTarget(), oc = new T.Color(); renderer.getClearColor(oc); const oa = renderer.getClearAlpha();
    for (const d in FOOD) {
      const m = make(d); if (d === 'pizza') m.rotation.set(0.55, 0.85, 0);
      sc.add(m); m.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(m), c = box.getCenter(new V3()), rad = box.getSize(new V3()).length() / 2;
      const pitch = d === 'pizza' ? 0.95 : d === 'soup' || d === 'salad' ? 0.62 : 0.42, D = rad / Math.sin(11 * PI / 180) * (d === 'pizza' ? 0.86 : 0.93);
      cam.position.set(c.x, c.y + Math.sin(pitch) * D, c.z + Math.cos(pitch) * D); cam.lookAt(c);
      renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, S * 2, S * 2, buf);
      const cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const x = cv.getContext('2d'), im = x.createImageData(S * 2, S * 2);
      const conv = (v) => { v /= 255; return 255 * v; };
      for (let y = 0; y < S * 2; y++) for (let i = 0; i < S * 2; i++) { const a = (y * S * 2 + i) * 4, b = ((S * 2 - 1 - y) * S * 2 + i) * 4, al = buf[a + 3] / 255 || 1; for (let k = 0; k < 3; k++) im.data[b + k] = conv(Math.min(255, buf[a + k] / al)); im.data[b + 3] = buf[a + 3]; }
      x.putImageData(im, 0, 0); icons[d] = outline(cv, S);
      sc.remove(m);
    }
    renderer.setRenderTarget(old); renderer.setClearColor(oc, oa); rt.dispose();
  }
  // мягкий тёмный контур, как на референсе
  function outline(src, S) {
    // обрезать пустые поля, чтобы блюдо занимало всю иконку
    const W = src.width, D = src.getContext('2d').getImageData(0, 0, W, W).data; let x0 = W, y0 = W, x1 = 0, y1 = 0; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (D[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = (S - 14) / Math.max(bw, bh), put = (q) => q.drawImage(src, x0, y0, bw, bh, (S - bw * k) / 2, (S - bh * k) / 2, bw * k, bh * k);
    const o = document.createElement('canvas'); o.width = o.height = S; const c = o.getContext('2d'); c.imageSmoothingQuality = 'high';
    const sil = document.createElement('canvas'); sil.width = sil.height = S; const s = sil.getContext('2d'); s.imageSmoothingQuality = 'high'; put(s); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#5a2c12'; s.fillRect(0, 0, S, S);
    for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; c.drawImage(sil, Math.cos(a) * 3.6, Math.sin(a) * 3.6); }
    put(c); return o;
  }
  root.Food = { make, plate, icons, renderIcons, geo, lathe, leafGeo, leafM, leafM2, add };
})(window);
