/* Elina — 3D-ресторан: зал, мебель, кухня, свет, камера и связь игровой логики с моделями. */
(function (root) {
  'use strict';
  const T = root.THREE, E = root.Elina, H = root.Ham, F = root.Food;
  const { mat, mesh, sphere, tube, lerp, clamp } = H; const { geo, lathe, add } = F;
  const V3 = T.Vector3, PI = Math.PI;
  const box = (w, h, d, m, r) => mesh(geo('bx' + [w, h, d, r].join(), () => rbox(w, h, d, r == null ? Math.min(0.035, w / 4, h / 4, d / 4) : r)), m);
  // коробка со скруглёнными рёбрами
  function rbox(w, h, d, r) {
    const s = new T.Shape(), x = -w / 2 + r, y = -h / 2 + r, X = w / 2 - r, Y = h / 2 - r, q = r * 0.55;
    s.moveTo(x, y - r + r * 0.02); s.lineTo(X, -h / 2 + r * 0.02); s.absarc(X, y, r * 0.98, -PI / 2, 0, false); s.lineTo(w / 2 - r * 0.02, Y); s.absarc(X, Y, r * 0.98, 0, PI / 2, false); s.lineTo(x, h / 2 - r * 0.02); s.absarc(x, Y, r * 0.98, PI / 2, PI, false); s.lineTo(-w / 2 + r * 0.02, y); s.absarc(x, y, r * 0.98, PI, PI * 1.5, false);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * q), bevelEnabled: true, bevelSize: 0.0001, bevelThickness: q, bevelSegments: 3, curveSegments: 5, steps: 1 });
    // настоящая фаска по глубине
    g.translate(0, 0, -(d - 2 * q) / 2); const p = g.attributes.position, zc = d / 2 - q;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = Math.max(0, (Math.abs(z) - zc) / q); if (k > 0) { const sh = r * 0.6 * (1 - Math.sqrt(Math.max(0, 1 - k * k))); p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * sh); p.setY(i, p.getY(i) - Math.sign(p.getY(i)) * sh); } }
    g.computeVertexNormals(); return g;
  }
  function canvasTex(w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
  const rnd = E.mulberry32(11);
  const mix = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();

  function floorTexture() {
    return canvasTex(1024, 1024, (c, w, h) => {
      const rows = 8, rh = h / rows;
      for (let r = 0; r < rows; r++) {
        let x = -rnd() * 300; while (x < w) {
          const pw = 330 + rnd() * 260, col = mix('#f2ab6f', '#fcc48d', rnd()); c.fillStyle = col; c.fillRect(x, r * rh, pw, rh);
          for (let i = 0; i < 9; i++) { c.strokeStyle = `rgba(190,105,50,${0.05 + rnd() * 0.07})`; c.lineWidth = 1 + rnd() * 2.5; const y = r * rh + rnd() * rh, a = rnd() * 8 - 4; c.beginPath(); c.moveTo(x + 4, y); c.bezierCurveTo(x + pw * 0.3, y + a, x + pw * 0.6, y - a, x + pw - 4, y + a * 0.5); c.stroke(); }
          const g = c.createLinearGradient(0, r * rh, 0, r * rh + rh); g.addColorStop(0, 'rgba(255,235,205,.30)'); g.addColorStop(0.12, 'rgba(255,235,205,0)'); g.addColorStop(0.9, 'rgba(170,80,30,0)'); g.addColorStop(1, 'rgba(170,80,30,.25)'); c.fillStyle = g; c.fillRect(x, r * rh, pw, rh);
          c.fillStyle = 'rgba(150,70,28,.45)'; c.fillRect(x, r * rh, 3, rh); x += pw;
        }
        c.fillStyle = 'rgba(150,70,28,.5)'; c.fillRect(0, r * rh, w, 3);
      }
    });
  }
  const woodTexture = (a, b, line) => canvasTex(512, 512, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { const y = rnd() * h, k = rnd() * 14 - 7; c.strokeStyle = rnd() < 0.5 ? b : line; c.globalAlpha = 0.10 + rnd() * 0.16; c.lineWidth = 1 + rnd() * 5; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + k, w * 0.65, y - k * 1.4, w, y + k * 0.3); c.stroke(); } c.globalAlpha = 1; });
  const glowTex = () => canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });

  class World {
    constructor(canvas, low) {
      const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.NoToneMapping;
      this.scene = new T.Scene(); this.scene.background = new T.Color('#e9a478'); this.cam = new T.PerspectiveCamera(24, 1, 1, 120);
      if (low) H.FUR.shells = 5;
      // окружение для бликов
      const env = new T.Scene(); env.background = new T.Color('#b98a68');
      const lamp = (x, y, z, s, k) => { const m = new T.Mesh(new T.SphereGeometry(s, 16, 12), new T.MeshBasicMaterial({ color: new T.Color(k, k * 0.92, k * 0.78) })); m.position.set(x, y, z); env.add(m); };
      lamp(-3, 6, 4, 1.5, 7); lamp(4, 5, 3, 0.8, 6); lamp(0, 7, -4, 1, 4);
      this.env = new T.PMREMGenerator(r).fromScene(env, 0.03).texture; this.scene.environment = this.env;
      this.scene.add(new T.HemisphereLight('#fff1e2', '#cf8450', 0.98));
      const d = this.sun = new T.DirectionalLight('#ffe2bd', 1.72); d.castShadow = true; d.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); d.shadow.radius = 5; d.shadow.bias = -0.0006; d.shadow.normalBias = 0.03; this.scene.add(d, d.target);
      F.renderIcons(r, this.env);
      this.tx = { floor: floorTexture(), top: woodTexture('#f0a259', '#d8803a', '#ffc98c'), dark: woodTexture('#b65f2c', '#8f4319', '#d07a42'), glow: glowTex() };
      this.guests = new Map(); this.passV = []; this.handV = []; this.plateV = new Map(); this.time = 0; this.steam = []; this.static = null; this.fly = [];
      this.blob = new T.MeshBasicMaterial({ map: this.tx.glow, color: '#7a3413', transparent: true, opacity: 0.42, depthWrite: false });
      this.makeChef(); this.makeSteam(); this.makeRings();
    }
    wood(kind) { return mat('#ffffff', { map: kind === 'dark' ? this.tx.dark : this.tx.top, roughness: kind === 'dark' ? 0.6 : 0.42 }); }
    shadowBlob(r) { const m = new T.Mesh(geo('blob', () => new T.PlaneGeometry(2, 2)), this.blob); m.rotation.x = -PI / 2; m.scale.setScalar(r); m.position.y = 0.012; m.renderOrder = 1; return m; }

    // ---------- сборка зала ----------
    build(g) {
      if (this.static) { this.scene.remove(this.static); this.static.traverse((o) => { if (o.userData.merged) o.geometry.dispose(); }); }
      const S = this.static = new T.Group(); this.scene.add(S); const rm = this.room = g.room; this.g = g; this.stationV = {}; this.tableV = [];
      this.clearDynamic();
      const w = rm.w, d = rm.d, wallW = 46;
      const ft = this.tx.floor; ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(wallW / 3.6, 30 / 3.6);
      const fl = mesh(new T.PlaneGeometry(wallW, 30), new T.MeshStandardMaterial({ map: ft, roughness: 0.5, envMapIntensity: 0.35 }), false); fl.rotation.x = -PI / 2; fl.position.z = 15; S.add(fl);
      this.buildWall(S, rm, wallW); this.buildKitchen(S, rm, g.L.menu);
      rm.tables.forEach((t) => this.buildTable(S, t));
      rm.plants.forEach((p, i) => { const pl = this.plant(1.0, i); pl.position.set(p.x, 0, p.z); S.add(pl); });
      this.bin = this.buildBin(); this.bin.position.set(rm.bin.x, 0, rm.bin.z); S.add(this.bin);
      for (const o of [this.bin.lid, this.stationV.pan.food, this.stationV.pan.flame, this.stationV.pot.flame, this.stationV.pot.liquid, this.stationV.board.knife, this.stationV.oven.fire, this.stationV.oven.logs, this.stationV.coffee.stream, this.stationV.coffee.cup]) o.userData.dyn = true;
      this.mergeStatic(S);
      // свет
      this.sun.position.set(-w * 0.35 - 2, 11, d * 0.5 + 5.5); this.sun.target.position.set(0.3, 0, d * 0.47); const sc = this.sun.shadow.camera, hw = Math.max(w, d) * 0.62 + 1; sc.left = -hw; sc.right = hw; sc.top = hw; sc.bottom = -hw; sc.near = 1; sc.far = 34; sc.updateProjectionMatrix();
    }

    // всё неподвижное — в одну модель на материал: в разы меньше вызовов отрисовки
    mergeStatic(S) {
      S.updateMatrixWorld(true); const groups = new Map(), dead = [];
      const visit = (o) => {
        if (o.userData.dyn || o.isSprite || o.isInstancedMesh) return;
        if (o.isMesh && o.geometry.attributes.uv && o.geometry.attributes.normal && !o.material.transparent) { const k = o.material.uuid + o.castShadow; if (!groups.has(k)) groups.set(k, { m: o.material, cast: o.castShadow, list: [] }); groups.get(k).list.push(o); if (!o.children.length) dead.push(o); else { dead.push(o); } }
        o.children.slice().forEach(visit);
      };
      visit(S);
      for (const g of groups.values()) {
        let nv = 0, ni = 0; for (const o of g.list) { const G = o.geometry; nv += G.attributes.position.count; ni += G.index ? G.index.count : G.attributes.position.count; }
        const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), I = new Uint32Array(ni), v = new V3(), nm = new T.Matrix3(); let a = 0, b = 0;
        for (const o of g.list) {
          const G = o.geometry, p = G.attributes.position, n = G.attributes.normal, u = G.attributes.uv; nm.getNormalMatrix(o.matrixWorld); const flip = o.matrixWorld.determinant() < 0;
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.set([v.x, v.y, v.z], (a + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], (a + i) * 3); UV[(a + i) * 2] = u.getX(i); UV[(a + i) * 2 + 1] = u.getY(i); }
          const c = G.index ? G.index.count : p.count; for (let i = 0; i < c; i++) I[b + i] = a + (G.index ? G.index.getX(i) : i); if (flip) for (let i = 0; i < c; i += 3) { const t = I[b + i]; I[b + i] = I[b + i + 1]; I[b + i + 1] = t; }
          a += p.count; b += c;
        }
        const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('uv', new T.BufferAttribute(UV, 2)); G.setIndex(new T.BufferAttribute(I, 1));
        const m = new T.Mesh(G, g.m); m.castShadow = g.cast; m.receiveShadow = true; m.userData.merged = true; S.add(m);
      }
      dead.forEach((o) => { if (o.children.length) { const e = new T.Group(); e.position.copy(o.position); e.quaternion.copy(o.quaternion); e.scale.copy(o.scale); while (o.children.length) e.add(o.children[0]); o.parent.add(e); } o.parent.remove(o); });
    }

    buildWall(S, rm, W) {
      const w = rm.w, dx = rm.door.x, wall = mat('#f8c8a4', { roughness: 0.95 }), hg = 11, dw = 0.80, dh = 2.15;
      const seg = (x0, x1, y0, y1) => { const m = mesh(new T.PlaneGeometry(x1 - x0, y1 - y0), wall, false); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); S.add(m); };
      seg(-W / 2, dx - dw, 0, hg); seg(dx + dw, W / 2, 0, hg); seg(dx - dw, dx + dw, dh, hg);
      const D = this.wood('dark'), Tp = this.wood('top');
      // панели
      const wains = (x0, x1) => {
        const L = x1 - x0; if (L <= 0) return;
        add(S, box(L, 0.86, 0.06, D, 0.01), (x0 + x1) / 2, 0.43, 0.02); add(S, box(L, 0.09, 0.14, Tp, 0.03), (x0 + x1) / 2, 0.90, 0.05); add(S, box(L, 0.13, 0.11, D, 0.02), (x0 + x1) / 2, 0.065, 0.05);
        const n = Math.round(L / 0.42); const im = new T.InstancedMesh(geo('slat', () => new T.BoxGeometry(0.03, 0.66, 0.03)), mat('#7d3a16', { roughness: 0.7 }), n + 1), q = new T.Matrix4(); for (let i = 0; i <= n; i++) im.setMatrixAt(i, q.makeTranslation(x0 + L * i / n, 0.50, 0.045)); S.add(im);
      };
      wains(-W / 2, dx - dw - 0.12); wains(dx + dw + 0.12, W / 2);
      add(S, box(W, 0.16, 0.16, D, 0.03), 0, 4.75, 0.07);
      this.garland(S, W);
      // улица за дверью
      const out = new T.Mesh(new T.PlaneGeometry(9, 6), new T.MeshBasicMaterial({ map: canvasTex(768, 512, (c, a, b) => { const g = c.createLinearGradient(0, 0, 0, b); g.addColorStop(0, '#79bdf2'); g.addColorStop(0.55, '#d3edfb'); c.fillStyle = g; c.fillRect(0, 0, a, b); c.fillStyle = 'rgba(255,255,255,.9)'; for (const q of [[200, 120, 50], [255, 100, 62], [320, 125, 46], [560, 90, 40], [610, 78, 52], [665, 96, 38]]) { c.beginPath(); c.arc(q[0], q[1], q[2], 0, 7); c.fill(); } for (let i = 0; i < 40; i++) { const x = rnd() * a; c.fillStyle = mix('#58a63c', '#a5d65f', rnd()); c.beginPath(); c.arc(x, 300 + rnd() * 70, 40 + rnd() * 50, 0, 7); c.fill(); } c.fillStyle = '#8fca55'; c.fillRect(0, 360, a, 160); }) })); out.position.set(dx, 1.7, -3.4); S.add(out);
      const path = mesh(new T.PlaneGeometry(9, 3.6), mat('#e9d2b0', { roughness: 0.95 }), false); path.rotation.x = -PI / 2; path.position.set(dx, -0.01, -1.8); S.add(path);
      // косяк и створки
      for (const s of [-1, 1]) { add(S, box(0.16, dh + 0.10, 0.22, D, 0.03), dx + s * (dw + 0.06), (dh + 0.1) / 2, 0.03); }
      add(S, box(dw * 2 + 0.36, 0.20, 0.26, D, 0.04), dx, dh + 0.12, 0.04);
      for (const s of [-1, 1]) {
        const l = new T.Group(); l.position.set(dx + s * (dw - 0.02), 0, -0.02); l.rotation.y = s > 0 ? 2.0 : PI - 2.0; const lw = 0.74;
        const L = new T.Group(); L.position.x = lw / 2; l.add(L); l.rotation.y = s > 0 ? 1.95 : PI - 1.95; l.scale.z = 1;
        add(L, box(lw, dh - 0.06, 0.07, D, 0.02), 0, dh / 2, 0); add(L, box(lw - 0.22, 0.86, 0.09, mat('#a9dcf6', { roughness: 0.08, envMapIntensity: 1.2 }), 0.02), 0, 1.50, 0); add(L, box(lw - 0.24, 0.62, 0.095, Tp, 0.02), 0, 0.52, 0);
        add(L, sphere(0.05, mat('#ffc93a', { roughness: 0.2, metalness: 0.4 })), lw / 2 - 0.10, 0.98, 0.07); add(L, sphere(0.05, mat('#ffc93a', { roughness: 0.2, metalness: 0.4 })), lw / 2 - 0.10, 0.98, -0.07); S.add(l);
      }
      const matR = box(1.35, 0.03, 0.72, mat('#5d7fb5', { roughness: 1 }), 0.012); matR.position.set(dx, 0.016, 0.62); S.add(matR); add(S, box(1.12, 0.032, 0.50, mat('#7c9bcb', { roughness: 1 }), 0.012), dx, 0.018, 0.62);
      // вывеска
      const sg = new T.Group(); sg.position.set(0.12, 2.72, 0.14); if (w > 9) sg.position.x = 0;
      const o = mesh(geo('signO', () => { const g = new T.CylinderGeometry(1, 1, 0.13, 56); g.rotateX(PI / 2); g.scale(1.42, 0.78, 1); return g; }), Tp); sg.add(o);
      const face = mesh(geo('signF', () => { const g = new T.CircleGeometry(1, 56); g.scale(1.28, 0.66, 1); return g; }), new T.MeshStandardMaterial({ roughness: 0.55, map: this.signTex = canvasTex(1024, 528, (c) => this.paintSign(c)) }), false); face.position.z = 0.072; sg.add(face); this.signMat = face.material;
      const hat = new H.Hamster(H.CHEF).hat; hat.position.set(0, 0.70, 0.05); hat.rotation.set(0, 0, -0.08); hat.scale.setScalar(0.9); sg.add(hat); S.add(sg);
      // лампы
      const lx = w < 9 ? 1.95 : 2.35; this.lampGlow = [];
      for (const s of [-1, 1]) { const L = this.lamp(); L.position.set(s * lx + (w < 9 ? 0.12 : 0), 2.42, 0.62); S.add(L); }
      // окно с маркизой
      const wx = w < 9 ? w / 2 - 1.15 : w / 2 - 1.75, ww = w < 9 ? 1.75 : 2.5; this.windowAt(S, wx, ww, Tp, D);
      if (w > 9) { this.board = this.menuBoard(); this.board.position.set(w < 12 ? 3.05 : 3.45, 1.66, 0.09); this.board.scale.setScalar(w < 12 ? 0.8 : 1); if (w >= 12) S.add(this.board); this.picture(S, dx - 1.75, 1.95, 0); if (w > 12) { this.shelf(S, -3.55, 1.75, Tp); this.windowAt(S, -w / 2 - 3.4, 2.5, Tp, D); this.windowAt(S, w / 2 + 3.4, 2.5, Tp, D); } }
      // по бокам широкого экрана: диванчики и растения
      for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const p = this.plant(0.95 + (i % 2) * 0.15, i + 3); p.position.set(s * (w / 2 + 1.0 + (i % 2) * 0.7), 0, 1.6 + i * 2.5); S.add(p); } for (let i = 0; i < 2; i++) { const c = this.sofa(); c.position.set(s * (w / 2 + 3.4), 0, 2.6 + i * 3.6); c.rotation.y = -s * PI / 2; S.add(c); } }
    }
    paintSign(c) {
      const g = c.createLinearGradient(0, 0, 0, 528); g.addColorStop(0, '#b4602f'); g.addColorStop(1, '#8a4019'); c.fillStyle = g; c.fillRect(0, 0, 1024, 528);
      c.strokeStyle = 'rgba(60,20,5,.35)'; c.lineWidth = 5; for (const y of [120, 235, 350, 450]) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(300, y + 8, 700, y - 8, 1024, y + 4); c.stroke(); }
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 250px "Pacifico","Segoe Script",cursive'; c.lineJoin = 'round'; c.strokeStyle = '#5b260c'; c.lineWidth = 34; c.strokeText('Elina', 512, 245); c.fillStyle = '#fff3de'; c.fillText('Elina', 512, 240);
      c.font = '900 74px "Nunito","Segoe UI",sans-serif'; c.fillStyle = '#fff3de'; c.fillText('Ресторан', 512, 432);
    }
    fontsReady() { if (this.signTex) { this.paintSign(this.signTex.image.getContext('2d')); this.signTex.needsUpdate = true; } }
    // гирлянда флажков под потолочной балкой
    garland(S, W) {
      const cols = ['#e2483f', '#ffc53a', '#7cc24a', '#ff9a4d', '#fff3e2'], span = 2.6, n = Math.ceil(W / span), y0 = 4.66, sag = 0.42, z = 0.16;
      const flag = geo('flag', () => { const f = new T.Shape(); f.moveTo(-0.14, 0); f.lineTo(0.14, 0); f.lineTo(0, -0.34); f.closePath(); return new T.ShapeGeometry(f); });
      for (let i = 0; i < n; i++) {
        const x0 = (i - n / 2) * span, at = (k) => new V3(x0 + k * span, y0 - sag * 4 * k * (1 - k), z);
        S.add(tube([0, 0.25, 0.5, 0.75, 1].map(at), 0.012, mat('#7a3d1c'), false, 14));
        for (let j = 0; j < 6; j++) { const q = at((j + 0.5) / 6), f = mesh(flag, mat(cols[(i * 6 + j) % 5], { roughness: 0.9, side: T.DoubleSide })); f.position.copy(q); f.rotation.x = 0.12; S.add(f); }
      }
    }
    lamp() {
      const g = new T.Group(), cop = mat('#8a4a25', { roughness: 0.32, metalness: 0.55 });
      const cord = mesh(geo('cord', () => new T.CylinderGeometry(0.014, 0.014, 8.4, 6)), mat('#4a2412'), false); cord.position.y = 4.45; g.add(cord);
      add(g, mesh(geo('shade', () => lathe([[0.05, 0.30], [0.09, 0.27], [0.11, 0.20], [0.20, 0.14], [0.34, 0.06], [0.37, 0.02], [0.35, 0], [0.30, 0.03], [0, 0.12]])), cop), 0, 0, 0);
      const b = mesh(geo('bulb', () => lathe([[0, -0.27], [0.10, -0.26], [0.17, -0.18], [0.19, -0.08], [0.16, 0.01], [0, 0.03]])), new T.MeshBasicMaterial({ color: '#ffeeb0' }), false); b.receiveShadow = false; g.add(b); add(g, mesh(geo('cap', () => new T.CylinderGeometry(0.09, 0.07, 0.05, 20)), cop), 0, -0.28, 0);
      const sp = new T.Sprite(new T.SpriteMaterial({ map: this.tx.glow, color: '#ffc766', transparent: true, opacity: 0.62, depthWrite: false, blending: T.AdditiveBlending })); sp.scale.setScalar(2.1); sp.position.set(0, -0.1, 0.1); g.add(sp); return g;
    }
    windowAt(S, x, ww, Tp, D) {
      const g = new T.Group(); g.position.set(x, 1.70, 0.03); S.add(g); const h = 1.35;
      add(g, mesh(new T.PlaneGeometry(ww, h), new T.MeshBasicMaterial({ map: canvasTex(512, 256, (c) => { const q = c.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#7dbdf2'); q.addColorStop(1, '#d8effb'); c.fillStyle = q; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 22; i++) { c.fillStyle = mix('#6db84b', '#b7df74', rnd()); c.beginPath(); c.arc(rnd() * 512, 215 + rnd() * 50, 26 + rnd() * 34, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(70, 0); c.lineTo(150, 0); c.lineTo(40, 256); c.lineTo(-40, 256); c.fill(); }) }), false), 0, 0, 0.0);
      for (const s of [-1, 0, 1]) add(g, box(0.09, h, 0.10, Tp, 0.02), s * ww / 2, 0, 0.04); add(g, box(ww + 0.18, 0.10, 0.14, Tp, 0.03), 0, h / 2, 0.05); add(g, box(ww + 0.26, 0.10, 0.30, Tp, 0.03), 0, -h / 2, 0.12);
      const n = Math.round(ww / 0.27), sw = (ww + 0.34) / n; for (let i = 0; i < n; i++) { const c = mesh(geo('awn' + sw.toFixed(3), () => { const a = new T.CylinderGeometry(0.42, 0.42, sw, 14, 1, true, 0, PI * 0.42); a.rotateZ(PI / 2); a.rotateX(-0.12); return a; }), mat(i % 2 ? '#fff6ec' : '#e2483f', { roughness: 0.8, side: T.DoubleSide })); add(g, c, -((n - 1) / 2 - i) * sw, h / 2 - 0.12, 0.0); const f = mesh(geo('awf' + sw.toFixed(3), () => { const q = new T.CylinderGeometry(sw / 2, sw / 2, 0.02, 14, 1, false, PI / 2, PI); q.rotateX(PI / 2); return q; }), mat(i % 2 ? '#fff6ec' : '#e2483f', { roughness: 0.8, side: T.DoubleSide })); add(g, f, -((n - 1) / 2 - i) * sw, h / 2 - 0.10, 0.415, 0, 0, PI); }
      const bx = add(g, box(ww * 0.86, 0.22, 0.26, D, 0.03), 0, -h / 2 + 0.13, 0.27); for (let i = 0; i < 9; i++) { const fx = (i / 8 - 0.5) * ww * 0.78; add(g, sphere(0.13, F.leafM2(), 1.1, 0.8, 1, 10), fx, -h / 2 + 0.29, 0.27); this.daisy(g, fx + (rnd() - 0.5) * 0.08, -h / 2 + 0.40 + rnd() * 0.05, 0.36, ['#ffffff', '#ff8fb4', '#ffffff', '#ffb84d'][i % 4], 1); }
    }
    daisy(g, x, y, z, col, k) { const f = mesh(geo('daisy', () => { const s = new T.Shape(); for (let i = 0; i <= 60; i++) { const a = i / 60 * PI * 2, r = 0.062 * (0.72 + 0.28 * Math.cos(a * 7)); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); } return new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }); }), mat(col, { roughness: 0.7 })); f.position.set(x, y, z); f.rotation.set(-0.7, (rnd() - 0.5) * 0.7, rnd() * 6); f.scale.setScalar(k * 1.25); g.add(f); const c = sphere(0.024, mat('#ffc21f', { roughness: 0.6 }), 1, 1, 0.8, 8); c.position.z = 0.022; f.add(c); }
    menuBoard() { const g = new T.Group(); g.add(box(1.12, 1.42, 0.07, this.wood('top'), 0.03)); const t = canvasTex(400, 512, (c) => { c.fillStyle = '#37282e'; c.fillRect(0, 0, 400, 512); c.fillStyle = '#fff3e4'; c.font = '900 64px Nunito,sans-serif'; c.textAlign = 'center'; c.fillText('Меню', 200, 78); const m = this.g.L.menu, st = Math.min(120, 400 / m.length), sz = Math.min(104, st * 0.95); m.forEach((d, i) => { const y = 100 + i * st; c.drawImage(F.icons[d], 50, y, sz, sz); c.font = `800 ${Math.min(40, st * 0.42)}px Nunito,sans-serif`; c.textAlign = 'left'; c.fillText(E.DISHES[d].name, 60 + sz, y + sz * 0.62); }); }); const p = new T.Mesh(new T.PlaneGeometry(0.98, 1.28), new T.MeshBasicMaterial({ map: t })); p.position.z = 0.045; g.add(p); return g; }
    picture(S, x, y) { add(S, box(0.66, 0.82, 0.05, this.wood('top'), 0.02), x, y, 0.05); const p = new T.Mesh(new T.PlaneGeometry(0.5, 0.66), new T.MeshBasicMaterial({ color: '#fff4e2' })); p.position.set(x, y, 0.085); S.add(p); for (let i = 0; i < 3; i++) this.daisy(S, x + (i - 1) * 0.12, y + (i % 2) * 0.16 - 0.02, 0.10, ['#6f9be8', '#ff9a4d', '#8a74d8'][i], 1.4); }
    shelf(S, x, y, Tp) { add(S, box(1.5, 0.07, 0.30, Tp, 0.02), x, y, 0.16); ['#e2483f', '#ffc53a', '#7cc24a'].forEach((k, i) => { add(S, mesh(geo('jar', () => new T.CylinderGeometry(0.11, 0.11, 0.26, 20)), mat(k, { roughness: 0.25 })), x - 0.45 + i * 0.30, y + 0.17, 0.16); add(S, mesh(geo('jarC', () => new T.CylinderGeometry(0.12, 0.12, 0.05, 20)), mat('#fff3e2')), x - 0.45 + i * 0.30, y + 0.32, 0.16); }); const p = this.plant(0.42, 9); p.position.set(x + 0.52, y + 0.03, 0.17); S.add(p); }
    sofa() { const g = new T.Group(), c = mat('#dd5148', { roughness: 0.8 }); add(g, box(2.2, 0.42, 0.95, c, 0.12), 0, 0.33, 0); add(g, box(2.2, 0.85, 0.30, c, 0.13), 0, 0.72, -0.42); for (const s of [-1, 1]) add(g, box(0.28, 0.62, 0.95, c, 0.12), s * 1.05, 0.46, 0); add(g, box(2.3, 0.14, 0.98, this.wood('dark'), 0.03), 0, 0.09, 0); return g; }
    plant(s, seed) {
      const g = new T.Group(), q = E.mulberry32(50 + seed);
      add(g, mesh(geo('pot', () => lathe([[0, 0], [0.19, 0], [0.205, 0.02], [0.26, 0.40], [0.285, 0.41], [0.285, 0.48], [0.25, 0.48], [0.24, 0.42], [0, 0.42]])), mat('#f6dcd8', { roughness: 0.5 })));
      add(g, mesh(geo('soil', () => new T.CircleGeometry(0.24, 24)), mat('#5b3017', { roughness: 1 }), false), 0, 0.43, 0, -PI / 2);
      const lg = geo('pleaf', () => { const a = new T.SphereGeometry(1, 7, 5); a.scale(0.105, 0.012, 0.22); a.translate(0, 0, 0.20); const p = a.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, p.getY(i) - z * z * 0.75 + Math.abs(p.getX(i)) * 0.35); } a.computeVertexNormals(); return a; });
      const N = 34, cols = ['#5fae2f', '#79c43a', '#4c9a2c', '#97d44c']; const ims = cols.map((c) => { const im = new T.InstancedMesh(lg, mat(c, { roughness: 0.5, side: T.DoubleSide }), N / 2); im.count = 0; im.castShadow = true; im.receiveShadow = true; g.add(im); return im; });
      const o = new T.Object3D(); for (let i = 0; i < N; i++) { const a = i * 2.4 + q() * 0.4, k = i / N, r = 0.05 + 0.10 * (1 - k); o.position.set(Math.sin(a) * r, 0.52 + k * 0.72, Math.cos(a) * r); o.rotation.set(-0.95 * k + 0.35 - q() * 0.25, a, 0, 'YXZ'); o.scale.setScalar(1.25 - 0.55 * k + q() * 0.15); o.updateMatrix(); const im = ims[(i + (k > 0.7 ? 3 : 0)) % 4]; if (im.count < N / 2) im.setMatrixAt(im.count++, o.matrix); }
      add(g, mesh(geo('stem', () => new T.CylinderGeometry(0.018, 0.028, 0.8, 6)), mat('#5c8a2a')), 0, 0.8, 0); g.add(this.shadowBlob(0.42)); g.scale.setScalar(s); return g;
    }
    chair() {
      if (!this._chair) {
        const g = this._chair = new T.Group(), W = this.wood('dark'), red = mat('#e0463d', { roughness: 0.72 });
        for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = mesh(geo('cleg', () => { const c = new T.CylinderGeometry(0.045, 0.034, 0.34, 10); return c; }), W); add(g, l, x * 0.22, 0.16, z * 0.21, z * 0.10, 0, -x * 0.10); }
        add(g, box(0.62, 0.10, 0.58, W, 0.035), 0, 0.35, 0); add(g, box(0.56, 0.12, 0.52, red, 0.055), 0, 0.42, 0.01);
        const b = new T.Group(); b.position.set(0, 0.42, -0.25); b.rotation.x = -0.12; for (const x of [-1, 1]) add(b, box(0.07, 0.62, 0.07, W, 0.025), x * 0.25, 0.26, 0); add(b, box(0.60, 0.50, 0.085, W, 0.04), 0, 0.36, -0.015); add(b, box(0.52, 0.42, 0.11, red, 0.05), 0, 0.36, 0.022); g.add(b); g.add(this.shadowBlob(0.52));
      }
      return this._chair.clone();
    }
    buildTable(S, t) {
      const g = new T.Group(); g.position.set(t.x, 0, t.z); S.add(g); const Tp = this.wood('top'), D = this.wood('dark');
      const top = mesh(geo('ttop', () => { const p = lathe([[0, 0], [0.64, 0], [0.69, 0.02], [0.70, 0.06], [0.69, 0.092], [0.665, 0.10], [0, 0.10]], 56); const u = p.attributes.uv, q = p.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) * 0.6 + 0.5, q.getZ(i) * 0.6 + 0.5); return p; }), Tp); top.position.y = 0.62; g.add(top);
      add(g, mesh(geo('trim', () => new T.TorusGeometry(0.672, 0.011, 8, 60)), mat('#ffd08a', { roughness: 0.4 }), false), 0, 0.716, 0, PI / 2);
      for (const x of [-1, 1]) for (const z of [-1, 1]) add(g, mesh(geo('tleg', () => new T.CylinderGeometry(0.065, 0.05, 0.62, 12)), D), x * 0.34, 0.31, z * 0.34, z * 0.10, 0, -x * 0.10);
      const v = new T.Group(); v.position.set(0.38, 0.72, 0.16); g.add(v); v.add(mesh(geo('vase', () => lathe([[0, 0], [0.05, 0], [0.085, 0.05], [0.085, 0.10], [0.045, 0.16], [0.05, 0.19], [0.03, 0.19], [0, 0.10]], 24)), mat('#8ccc1f', { roughness: 0.12 })));
      [[-0.055, 0.31, 0.02], [0.06, 0.32, 0.01], [0.0, 0.385, -0.02]].forEach((p) => { v.add(tube([new V3(0, 0.12, 0), new V3(p[0] * 0.5, 0.24, p[2]), new V3(p[0], p[1], p[2])], 0.007, mat('#5a9a2a'), false, 6)); this.daisy(v, p[0], p[1], p[2] + 0.02, '#fffdf4', 1.0); }); for (const s of [-1, 1]) add(v, sphere(0.05, F.leafM2(), 1.3, 0.35, 0.7, 8), s * 0.075, 0.22, 0.03, 0, 0, s * 0.5);
      const c0 = this.chair(); c0.position.set(E.SEAT.x, 0, E.SEAT.z); g.add(c0); (t.chairs || []).forEach((s) => { const c = this.chair(); c.position.set(s.x, 0, s.z); c.rotation.y = s.x < 0 ? PI / 2 : -PI / 2; g.add(c); });
      g.add(this.shadowBlob(1.05)); this.tableV.push(g);
    }
    buildBin() { const g = new T.Group(), m = mat('#6fb583', { roughness: 0.45 }); g.add(mesh(geo('bin', () => lathe([[0, 0], [0.19, 0], [0.205, 0.03], [0.25, 0.52], [0.23, 0.52], [0, 0.45]], 32)), m)); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; add(g, box(0.02, 0.40, 0.014, mat('#4f9464'), 0.005), Math.sin(a) * 0.232, 0.28, Math.cos(a) * 0.232, 0, a, 0); } const l = g.lid = new T.Group(); l.position.set(0, 0.53, -0.25); const c = mesh(geo('lid', () => lathe([[0, 0.09], [0.12, 0.08], [0.24, 0.035], [0.265, 0.01], [0.265, -0.02], [0, -0.02]], 32)), mat('#549a69', { roughness: 0.4 })); c.position.z = 0.25; l.add(c); add(l, sphere(0.04, mat('#3f7f53')), 0, 0.11, 0.25); g.add(l, this.shadowBlob(0.38)); return g; }

    // ---------- кухня ----------
    buildKitchen(S, rm, menu) {
      const d = rm.d, sp = rm.span, Tp = this.wood('top'), D = this.wood('dark'), y = 0.80, zc = d + 0.53, U = rm.u;
      const st = this.stationV; const steel = mat('#cfc9da', { roughness: 0.28, metalness: 0.55 }), dkSteel = mat('#8f88a3', { roughness: 0.35, metalness: 0.5 });
      add(S, box(sp, y - 0.06, 0.92, D, 0.03), 0, (y - 0.06) / 2, zc); add(S, box(sp + 0.14, 0.10, 1.10, Tp, 0.04), 0, y - 0.02, zc);
      const n = Math.round(sp / 0.95); for (let i = 0; i < n; i++) add(S, box(sp / n - 0.13, 0.50, 0.05, Tp, 0.03), -sp / 2 + sp / n * (i + 0.5), 0.37, zc + 0.465);
      // боковые тумбы с растениями
      for (const s of [-1, 1]) { const x = s * (sp / 2 + 1.05); if (s > 0 && rm.bin.x > sp / 2 && rm.bin.z > d - 0.6) { /* место ведра */ } const c = box(1.7, 0.72, 0.9, D, 0.04); add(S, c, x + s * 0.02, 0.36, zc + 0.05); add(S, box(1.8, 0.08, 1.0, Tp, 0.03), x, 0.75, zc + 0.05); const p = this.plant(0.52, s + 4); p.position.set(x + s * 0.30, 0.79, zc + 0.10); S.add(p); }
      const X = (k) => rm.stations[k].x, put = (k, on) => { const g = new T.Group(); g.position.set(X(k), y + 0.03, zc - 0.12); S.add(g); st[k] = g; g.busy = on; return g; };
      // стальная плита
      add(S, box(2.24 * U, 0.05, 0.98, steel, 0.02), (X('pan') + X('pot')) / 2, y + 0.035, zc);
      const burner = (g) => { add(g, mesh(geo('brn', () => new T.CylinderGeometry(0.33, 0.35, 0.03, 36)), mat('#3a3542', { roughness: 0.5, metalness: 0.4 })), 0, 0.055, 0); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; add(g, box(0.30, 0.05, 0.05, mat('#24202a', { roughness: 0.6 }), 0.012), Math.cos(a) * 0.24, 0.10, Math.sin(a) * 0.24, 0, -a, 0); } const f = new T.Group(); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; const m = new T.Mesh(geo('flm', () => { const c = new T.ConeGeometry(0.035, 0.12, 7); c.translate(0, 0.06, 0); return c; }), new T.MeshBasicMaterial({ color: i % 2 ? '#ff8a1f' : '#ffd23f' })); m.position.set(Math.cos(a) * 0.20, 0.065, Math.sin(a) * 0.20); m.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); f.add(m); } g.add(f); g.flame = f; };
      const pan = put('pan'); burner(pan); const iron = mat('#38343f', { roughness: 0.38, metalness: 0.35, side: T.DoubleSide });
      add(pan, mesh(geo('pan', () => lathe([[0, 0.02], [0.27, 0.02], [0.34, 0.14], [0.36, 0.14], [0.29, 0], [0, 0]])), iron), 0, 0.125, 0); add(pan, box(0.40, 0.045, 0.075, iron, 0.02), 0.50, 0.255, -0.12, 0, 0.25, 0.10); add(pan, box(0.18, 0.052, 0.082, mat('#d9742e'), 0.02), 0.62, 0.268, -0.15, 0, 0.25, 0.10);
      pan.food = add(pan, mesh(geo('ptt', () => lathe([[0, 0], [0.18, 0], [0.21, 0.025], [0.20, 0.06], [0, 0.07]])), new T.MeshStandardMaterial({ color: '#c0503c', roughness: 0.6 })), 0, 0.15, 0);
      const pot = put('pot'); burner(pot); const potS = mat('#b9b2cc', { roughness: 0.22, metalness: 0.6, side: T.DoubleSide });
      add(pot, mesh(geo('pot3', () => lathe([[0, 0], [0.29, 0], [0.32, 0.03], [0.33, 0.33], [0.355, 0.35], [0.355, 0.37], [0.31, 0.37], [0.30, 0.05], [0, 0.03]])), potS), 0, 0.125, 0); for (const s of [-1, 1]) add(pot, mesh(geo('potH', () => new T.TorusGeometry(0.075, 0.022, 8, 16)), potS), s * 0.39, 0.40, 0, PI / 2, 0, 0);
      pot.liquid = new T.Group(); pot.liquid.position.y = 0.41; pot.add(pot.liquid); pot.liquid.add((() => { const m = mesh(geo('sou2', () => new T.CircleGeometry(0.305, 36)), mat('#f58a1f', { roughness: 0.18 }), false); m.rotation.x = -PI / 2; return m; })()); for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 0.06 + 0.19 * Math.sqrt(i / 10); add(pot.liquid, sphere(0.045, mat(['#ffd45a', '#7bc83a', '#e4452f'][i % 3], { roughness: 0.4 }), 1.1, 0.5, 0.9, 10), Math.cos(a) * r, 0.005, Math.sin(a) * r); }
      // доска
      const bd = put('board'); add(bd, box(0.92 * U, 0.06, 0.62, mat('#ffffff', { map: this.tx.top, roughness: 0.5, color: '#ffe3bd' }), 0.03), 0, 0.055, 0); this.tomatoSlice(bd, -0.24, 0.10, 0.05, 0.13); add(bd, sphere(0.13, mat('#e8392b', { roughness: 0.2 }), 1, 0.9, 1), -0.20, 0.19, -0.16); this.lettuce(bd, 0.20, 0.10, -0.02, 0.8); bd.knife = new T.Group(); add(bd.knife, box(0.04, 0.10, 0.30, mat('#e9e7f2', { roughness: 0.15, metalness: 0.7 }), 0.008), 0, 0.06, 0.10); add(bd.knife, box(0.05, 0.06, 0.17, mat('#6e3315'), 0.02), 0, 0.09, -0.13); bd.knife.position.set(0.02, 0.10, 0.02); bd.add(bd.knife);
      // печь
      const ov = put('oven'), brick = mat('#d9693f', { roughness: 0.8 }); add(ov, mesh(geo('dome', () => { const s = new T.SphereGeometry(0.50, 36, 18, 0, PI * 2, 0, PI / 2); s.scale(1, 1.02, 0.86); return s; }), brick), 0, 0.05, 0); add(ov, box(1.02, 0.07, 0.90, mat('#f0c9a0', { roughness: 0.7 }), 0.03), 0, 0.045, 0.02);
      const arch = add(ov, mesh(geo('arch', () => new T.TorusGeometry(0.255, 0.055, 10, 24, PI)), mat('#ffd9ae', { roughness: 0.7 })), 0, 0.08, 0.40); ov.fire = add(ov, mesh(geo('mouth', () => new T.CircleGeometry(0.23, 24, 0, PI)), new T.MeshBasicMaterial({ color: '#7a2a10' }), false), 0, 0.08, 0.405); ov.logs = add(ov, sphere(0.11, new T.MeshBasicMaterial({ color: '#ffb02e' }), 1.5, 0.8, 0.3), 0, 0.12, 0.40); add(ov, mesh(geo('chim', () => new T.CylinderGeometry(0.085, 0.10, 0.20, 16)), brick), 0, 0.60, -0.08);
      for (let i = 0; i < 3; i++) add(ov, mesh(geo('bri' + i, () => new T.TorusGeometry([0.497, 0.43, 0.28][i], 0.010, 6, 48)), mat('#b04a24'), false), 0, 0.05 + [0.12, 0.27, 0.42][i], 0, PI / 2, 0, 0).scale.set(1, 0.86, 1);
      // кофемашина
      const cf = put('coffee'), red = mat('#e2483f', { roughness: 0.25 }); add(cf, box(0.56, 0.10, 0.52, steel, 0.03), 0, 0.075, 0); add(cf, box(0.54, 0.52, 0.24, red, 0.06), 0, 0.36, -0.14); add(cf, box(0.56, 0.20, 0.48, red, 0.06), 0, 0.58, -0.02); add(cf, box(0.44, 0.10, 0.03, steel, 0.01), 0, 0.585, 0.225); for (const s of [-1, 0, 1]) add(cf, sphere(0.026, mat(['#7cd04a', '#ffc83a', '#ffffff'][s + 1], { roughness: 0.3 }), 1, 1, 0.6, 10), s * 0.10, 0.585, 0.245); add(cf, mesh(geo('noz', () => new T.CylinderGeometry(0.045, 0.03, 0.09, 14)), dkSteel), 0, 0.455, 0.10); add(cf, mesh(geo('cupsT', () => new T.CylinderGeometry(0.075, 0.055, 0.09, 18)), mat('#fff7f4', { roughness: 0.25 })), -0.14, 0.73, -0.02); add(cf, mesh(cacheGeo('cupsT'), mat('#fff7f4', { roughness: 0.25 })), 0.10, 0.73, -0.04);
      cf.stream = add(cf, mesh(geo('strm', () => new T.CylinderGeometry(0.012, 0.012, 0.20, 8)), mat('#5a2a12', { roughness: 0.2 }), false), 0, 0.32, 0.10); cf.cup = add(cf, mesh(cacheGeo('cupsT'), mat('#fff7f4', { roughness: 0.25 })), 0, 0.17, 0.10);
      // лотки с продуктами у переднего края
      const tray = (x, fill) => { const g = new T.Group(); g.position.set(x, y + 0.03, zc + 0.36); S.add(g); add(g, box(0.46 * U, 0.07, 0.28, steel, 0.02), 0, 0.03, 0); add(g, box(0.40 * U, 0.05, 0.22, dkSteel, 0.01), 0, 0.055, 0); fill(g); };
      const bx = X('board'); tray(bx - 0.24 * U, (g) => { this.lettuce(g, -0.07, 0.07, 0, 0.55); this.lettuce(g, 0.08, 0.07, 0.01, 0.5); }); tray(bx + 0.26 * U, (g) => { for (let i = 0; i < 5; i++) this.tomatoSlice(g, (i - 2) * 0.062, 0.09 + (i % 2) * 0.015, (i % 2) * 0.05 - 0.02, 0.075); });
      tray(X('pan') - 0.24 * U, (g) => { for (let i = 0; i < 4; i++) add(g, box(0.15, 0.022, 0.15, mat('#ffcb2e', { roughness: 0.4 }), 0.006), (i - 1.5) * 0.065, 0.09 + i * 0.012, 0, 0, i * 0.4, 0); }); tray(X('pan') + 0.26 * U, (g) => { for (let i = 0; i < 4; i++) add(g, mesh(cacheGeo('patty'), mat('#6b341a', { roughness: 0.75 })), (i - 1.5) * 0.085, 0.085 + (i % 2) * 0.03, (i % 2) * 0.03, 0, 0, 0).scale.setScalar(0.27); });
      // раздача
      const px = rm.pass.x, pw = 2.02 * U; add(S, box(pw, 0.035, 0.62, mat('#f6d6ac', { roughness: 0.5 }), 0.015), px, y + 0.045, zc - 0.10); rm.slots.forEach((s) => add(S, mesh(geo('slot', () => new T.RingGeometry(0.155, 0.185, 36)), mat('#d98f52', { roughness: 0.6 }), false), s.x, y + 0.066, s.z, -PI / 2)); this.slotY = y + 0.065;
      const bell = new T.Group(); bell.position.set(px + pw / 2 - 0.10, y + 0.06, zc + 0.36); add(bell, mesh(geo('bell', () => lathe([[0, 0.13], [0.03, 0.128], [0.085, 0.10], [0.115, 0.04], [0.125, 0.02], [0, 0.02]])), mat('#ffc93a', { roughness: 0.18, metalness: 0.5 }))); add(bell, sphere(0.02, mat('#fff'), 1, 1, 1, 8), 0, 0.14, 0); S.add(bell); for (let i = 0; i < 4; i++) { const p = F.plate(0.17); p.traverse((o) => { if (o.isMesh) o.material = mat(i % 2 ? '#e9b8a4' : '#efd9c6', { roughness: 0.5 }); }); add(S, p, px - pw / 2 + 0.24, y + 0.05 + i * 0.022, zc + 0.36); }
      this.counterY = y;
    }
    lettuce(g, x, y, z, s) { const q = new T.Group(); q.position.set(x, y, z); q.scale.setScalar(s); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.10 * Math.sqrt(i / 9); add(q, mesh(F.leafGeo(0.135, 7, 0.026), i % 2 ? F.leafM() : F.leafM2()), Math.cos(a) * r, 0.03 + 0.07 * (1 - r / 0.1), Math.sin(a) * r, Math.sin(a) * 0.6, a, -Math.cos(a) * 0.6); } g.add(q); }
    tomatoSlice(g, x, y, z, r) { const q = new T.Group(); q.position.set(x, y, z); q.rotation.x = 0.12; q.scale.setScalar(r); add(q, mesh(geo('ts', () => new T.CylinderGeometry(1, 1, 0.28, 28)), mat('#e2362a', { roughness: 0.25 }))); add(q, mesh(geo('ts2', () => new T.CylinderGeometry(0.82, 0.82, 0.30, 28)), mat('#ff7a5c', { roughness: 0.25 }))); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; add(q, sphere(0.2, mat('#ffd6a0', { roughness: 0.3 }), 1.2, 0.2, 0.7, 8), Math.cos(a) * 0.48, 0.15, Math.sin(a) * 0.48, 0, -a, 0); } g.add(q); }

    // ---------- динамика ----------
    makeChef() {
      const c = this.chef = new H.Hamster(H.CHEF); this.scene.add(c.root); c.root.add(this.chefBlob = this.shadowBlob(0.62));
      this.tray = new T.Group(); this.tray.add(mesh(geo('trayG', () => lathe([[0, 0.014], [0.40, 0.014], [0.44, 0.045], [0.46, 0.05], [0.45, 0.02], [0.41, 0], [0, 0]], 48)), mat('#eae4f6', { roughness: 0.16, metalness: 0.45 }))); c.hold.add(this.tray); this.tray.visible = false;
      const p = this.pad = new T.Group(); p.add(box(0.26, 0.34, 0.025, mat('#fffaf0', { roughness: 0.8 }), 0.008)); add(p, box(0.28, 0.05, 0.04, mat('#e2483f'), 0.01), 0, 0.15, 0); for (let i = 0; i < 3; i++) add(p, box(0.17, 0.012, 0.01, mat('#c9a98c'), 0.003), 0, 0.07 - i * 0.06, -0.016); p.position.set(0, 0.05, -0.02); p.rotation.x = -0.6; c.hold.add(p); p.visible = false;
    }
    makeSteam() { const m = new T.SpriteMaterial({ map: this.tx.glow, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }); for (let i = 0; i < 26; i++) { const s = new T.Sprite(m.clone()); s.visible = false; s.life = 0; this.scene.add(s); this.steam.push(s); } }
    puff(x, y, z, k, col) { const s = this.steam.find((q) => q.life <= 0); if (!s) return; s.life = s.max = 0.9 + Math.random() * 0.5; s.k = k || 1; s.position.set(x + (Math.random() - 0.5) * 0.16, y, z + (Math.random() - 0.5) * 0.12); s.material.color.set(col || '#ffffff'); s.visible = true; }
    makeRings() {
      this.rings = [];
      for (let i = 0; i < 14; i++) { const r = new T.Mesh(geo('ring', () => new T.RingGeometry(0.80, 1, 48)), new T.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, opacity: 0 })); r.rotation.x = -PI / 2; r.renderOrder = 3; r.visible = false; this.scene.add(r); this.rings.push(r); }
    }
    ring(x, y, z, r, col, op) { const m = this.rings[this.ringN++]; if (!m) return; m.visible = true; m.position.set(x, y, z); m.scale.setScalar(r * (1 + 0.06 * Math.sin(this.time * 6))); m.material.color.set(col); m.material.opacity = op * (0.75 + 0.25 * Math.sin(this.time * 6)); }
    clearDynamic() { for (const h of this.guests.values()) this.scene.remove(h.root); this.guests.clear(); for (const l of [this.passV, this.handV]) { l.forEach((v) => this.scene.remove(v.o)); l.length = 0; } for (const l of this.plateV.values()) l.forEach((v) => this.scene.remove(v.o)); this.plateV.clear(); this.fly.forEach((v) => this.scene.remove(v.o)); this.fly.length = 0; }
    dish(d, x, y, z) { const o = new T.Group(); const pl = F.plate(d === 'coffee' || d === 'soup' || d === 'salad' ? 0.001 : 0.34); o.add(pl); const m = F.make(d); m.position.y = d === 'coffee' || d === 'soup' || d === 'salad' ? 0 : 0.03; if (d === 'pizza') { m.scale.setScalar(0.86); m.rotation.y = 0.9; } if (d === 'burger') m.scale.setScalar(0.86); o.add(m); o.position.set(x, y, z); o.scale.setScalar(0.72); this.scene.add(o); return { d, o, food: m, t: 1, from: new V3(), s: 0.72 }; }
    hop(v, h) { v.t = 0; v.from.copy(v.o.position); v.h = h || 0.5; }
    move(v, dt, tx, ty, tz, s) { v.t = Math.min(1, v.t + dt / 0.42); const k = v.t < 1 ? 1 - Math.pow(1 - v.t, 2.2) : 1; v.o.position.set(lerp(v.from.x, tx, k), lerp(v.from.y, ty, k) + Math.sin(k * PI) * v.h, lerp(v.from.z, tz, k)); if (v.t >= 1) v.o.position.set(tx, ty, tz); v.s = lerp(v.s, s, 1 - Math.pow(0.001, dt)); v.o.scale.setScalar(v.s * (1 + Math.sin(k * PI) * 0.12)); }

    onEvent(e, g) {
      const rm = this.room, y = this.counterY + 0.1;
      if (e.type === 'ready') { const s = this.stationV[e.station].position, v = this.dish(e.dish, s.x, y + 0.25, s.z); this.passV.push(v); this.hop(v, 0.75); }
      else if (e.type === 'pick') { const v = this.passV.splice(e.slot, 1)[0]; if (v) { this.handV.push(v); this.hop(v, 0.35); this.passV.slice(e.slot).forEach((q) => this.hop(q, 0.06)); } }
      else if (e.type === 'serve') { const c = g.cust(e.id), tb = g.tables[c.table], l = this.plateV.get(tb.i) || []; this.plateV.set(tb.i, l); const want = tb.plates.slice(l.length); for (const d of want) { const k = this.handV.findIndex((v) => v.d === d); if (k >= 0) { const v = this.handV.splice(k, 1)[0]; l.push(v); this.hop(v, 0.35); } } }
      else if (e.type === 'trash') { this.handV.forEach((v) => { this.hop(v, 0.7); v.die = 1; this.fly.push(v); }); this.handV.length = 0; this.binOpen = 0.7; }
      else if (e.type === 'angry') { const h = this.guests.get(e.id); if (h) for (let i = 0; i < 4; i++) this.puff(h.root.position.x, 1.7, h.root.position.z, 0.8, '#ffb0a0'); }
    }
    // если зеркала разошлись с логикой (например, после паузы вкладки) — пересобрать
    reconcile(g) {
      const same = (l, a) => l.length === a.length && l.every((v, i) => v.d === a[i]);
      if (!same(this.passV, g.pass)) { this.passV.forEach((v) => this.scene.remove(v.o)); this.passV = g.pass.map((d, i) => this.dish(d, this.room.slots[i].x, this.slotY, this.room.slots[i].z)); }
      const hs = this.handV.map((v) => v.d).sort().join(), hg = g.chef.hands.slice().sort().join(); if (hs !== hg) { this.handV.forEach((v) => this.scene.remove(v.o)); this.handV = g.chef.hands.map((d) => this.dish(d, g.chef.x, 1, g.chef.z)); }
      g.tables.forEach((tb) => { const l = this.plateV.get(tb.i) || []; if (l.length !== tb.plates.length) { l.forEach((v) => this.scene.remove(v.o)); this.plateV.set(tb.i, tb.plates.map((d) => this.dish(d, tb.x, 0.72, tb.z))); } });
    }

    update(g, dt, hl) {
      this.time += dt; const t = this.time, rm = this.room; this.reconcile(g); this.ringN = 0; this.rings.forEach((r) => { r.visible = false; });
      // повар
      const ch = g.chef, C = this.chef; C.root.position.set(ch.x, 0, ch.z); C.root.rotation.y = ch.dir; C.root.scale.setScalar(E.SCALE.chef);
      const carry = this.handV.length > 0; this.tray.visible = carry; this.pad.visible = ch.act === 'write' && !carry;
      C.setExpr(ch.boostT > 0 && ch.v > 0 ? 'happy' : 'smile'); C.update(dt, ch.v > 0 ? 'walk' : ch.act === 'cook' ? 'cook' : ch.act === 'write' ? 'write' : 'idle', ch.v, { carry: carry && ch.act !== 'cook' });
      if (ch.boostT > 0 && ch.v > 0 && Math.random() < dt * 14) this.puff(ch.x, 0.15, ch.z, 0.6, '#ffe2b0');
      // гости
      const alive = new Set();
      for (const c of g.customers) {
        alive.add(c.id); let h = this.guests.get(c.id); if (!h) { h = new H.Hamster(H.LOOKS[c.kind % H.LOOKS.length]); h.root.scale.setScalar(E.SCALE.guest); this.scene.add(h.root); h.sh = this.shadowBlob(0.6); this.scene.add(h.sh); this.guests.set(c.id, h); }
        h.root.position.set(c.x, c.y, c.z); h.root.rotation.y = c.dir; h.sh.position.set(c.x, c.y > 0.3 ? 0.40 : 0.013, c.z); h.sh.scale.setScalar(0.55);
        const r = c.queue ? c.qwait / (c.pmax * 0.8) : c.patience / c.pmax, mad = c.mood === 'angry' || ((c.state === 'order' || c.state === 'call' || c.state === 'queue') && r < 0.28);
        const seated = c.state === 'call' || c.state === 'order' || c.state === 'eat';
        h.setExpr(c.state === 'eat' ? 'eat' : mad ? 'angry' : c.mood === 'happy' ? 'happy' : 'smile');
        h.update(dt, c.v > 0 ? 'walk' : c.state === 'eat' ? 'eat' : mad ? 'angry' : c.state === 'call' ? 'call' : seated ? 'sit' : c.state === 'hopon' || c.state === 'hopoff' ? 'cheer' : 'idle', c.v, { seated: seated || c.y > 0.2 });
      }
      for (const [id, h] of this.guests) if (!alive.has(id)) { this.scene.remove(h.root, h.sh); this.guests.delete(id); }
      // блюда
      this.passV.forEach((v, i) => { const s = rm.slots[i], up = v.t >= 1 ? Math.abs(Math.sin(t * 3.2 + i * 0.7)) * 0.045 : 0; this.move(v, dt, s.x, this.slotY + up, s.z, 0.66); });
      C.root.updateMatrixWorld(true); const q = new V3(), n = this.handV.length; this.handV.forEach((v, i) => { q.set(n === 1 ? 0 : (i - (n - 1) / 2) * 0.34, 0.02, n === 3 && i === 1 ? 0.14 : 0); C.hold.localToWorld(q); this.move(v, dt, q.x, q.y, q.z, n === 1 ? 0.72 : n === 2 ? 0.52 : 0.46); v.o.rotation.y = ch.dir; });
      g.tables.forEach((tb) => { const l = this.plateV.get(tb.i); if (!l) return; const c = g.cust(tb.cust), k = c && c.state === 'eat' ? clamp(c.timer / 3.4, 0, 1) : 1; l.forEach((v, i) => { const two = l.length > 1; this.move(v, dt, tb.x + (two ? (i - 0.5) * 0.52 - 0.04 : 0), 0.722, tb.z - 0.30 + (two ? 0.05 : 0), 0.78); v.food.scale.setScalar((v.d === 'pizza' || v.d === 'burger' ? 0.86 : 1) * (v.d === 'coffee' || v.d === 'soup' || v.d === 'salad' ? 1 : lerp(0.25, 1, Math.ceil(k * 4) / 4))); }); });
      for (let i = this.fly.length - 1; i >= 0; i--) { const v = this.fly[i]; this.move(v, dt, rm.bin.x, 0.45, rm.bin.z, 0.3); if (v.t >= 1) { this.scene.remove(v.o); this.fly.splice(i, 1); } }
      this.binOpen = Math.max(0, (this.binOpen || 0) - dt); this.bin.lid.rotation.x = lerp(this.bin.lid.rotation.x, this.binOpen > 0 || (hl && hl.bin) ? -1.2 : 0, 1 - Math.pow(0.0005, dt));
      this.updateStations(g, dt, t);
      // пар
      for (const s of this.steam) if (s.life > 0) { s.life -= dt; const k = 1 - s.life / s.max; s.position.y += dt * 0.55; s.scale.setScalar(s.k * (0.16 + k * 0.42)); s.material.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.05)); if (s.life <= 0) s.visible = false; }
      // подсветка: что сейчас можно нажать
      if (hl) for (const r of hl.rings || []) this.ring(r.x, r.y, r.z, r.r, r.c, r.o);
    }
    updateStations(g, dt, t) {
      const V = this.stationV, by = {}; for (const j of g.cooking) (by[j.station] = by[j.station] || []).push(j);
      for (const k of ['pan', 'pot']) { const f = V[k].flame, on = !!by[k]; f.scale.set(1, (on ? 1.15 : 0.42) * (0.85 + 0.25 * Math.sin(t * 21)), 1); }
      const p = by.pan && by.pan[0]; V.pan.food.visible = !!p; if (p) { const k = p.t / p.total; V.pan.food.material.color.set('#d1604a').lerp(new T.Color('#5a2a12'), k); V.pan.food.position.y = 0.15 + (k > 0.45 && k < 0.57 ? Math.sin((k - 0.45) / 0.12 * PI) * 0.45 : Math.abs(Math.sin(t * 24)) * 0.008); V.pan.food.rotation.x = k > 0.45 && k < 0.57 ? (k - 0.45) / 0.12 * PI : 0; if (Math.random() < dt * 5) this.puff(V.pan.position.x, 1.1, V.pan.position.z, 0.9); }
      const s = by.pot; V.pot.liquid.position.y = 0.41 + (s ? Math.sin(t * 11) * 0.012 : 0); V.pot.liquid.rotation.y += dt * (s ? 1.4 : 0.1); if (Math.random() < dt * (s ? 7 : 1.2)) this.puff(V.pot.position.x, 1.35, V.pot.position.z, s ? 1.1 : 0.6);
      const b = by.board; V.board.knife.position.y = 0.10 + (b ? Math.abs(Math.sin(t * 13)) * 0.13 : 0); V.board.knife.position.x = 0.02 + (b ? Math.sin(t * 2.2) * 0.12 : 0.28); V.board.knife.rotation.z = b ? 0 : 0;
      const o = by.oven; V.oven.fire.material.color.set(o ? '#ff7a1e' : '#6b2410'); V.oven.logs.scale.y = 0.8 * (o ? 1.25 + 0.3 * Math.sin(t * 17) : 0.55 + 0.05 * Math.sin(t * 7)); V.oven.logs.material.color.set(o ? '#ffd84a' : '#ff8a2a'); if (o && Math.random() < dt * 5) this.puff(V.oven.position.x, 1.55, V.oven.position.z - 0.08, 0.9);
      const c = by.coffee; V.coffee.stream.visible = V.coffee.cup.visible = !!c; if (c && Math.random() < dt * 4) this.puff(V.coffee.position.x, 1.1, V.coffee.position.z + 0.12, 0.6);
    }

    // ---------- камера ----------
    // safe: доли экрана {top, bottom}, занятые интерфейсом
    fit(cssW, cssH, dpr, safe) {
      this.r.setPixelRatio(dpr); this.r.setSize(cssW, cssH, false); const a = cssW / cssH, cam = this.cam, rm = this.room; if (!rm) return; cam.aspect = a;
      const v = new V3(), proj = (x, y, z) => v.set(x, y, z).project(cam), hs = rm.span / 2 + 0.12, hw = rm.w / 2 - 0.15, need = 1 - safe.bottom * 2;
      const place = (p, D, tz) => { cam.position.set(0, Math.sin(p) * D, tz + Math.cos(p) * D); cam.lookAt(0, 0, tz); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
      // низ стойки ставим точно над нижней панелью
      const settle = (p, D) => { let lo = -20, hi = 40; for (let k = 0; k < 26; k++) { const tz = (lo + hi) / 2; place(p, D, tz); if (proj(0, 0.12, rm.d + 1.02).y > -need) hi = tz; else lo = tz; } return (lo + hi) / 2; };
      const topY = a < 0.8 ? 3.5 : 3.55; let best = null;
      for (let deg = 40; deg <= 54; deg += 2) {
        const p = deg * PI / 180; let lo = 8, hi = 90;
        for (let k = 0; k < 18; k++) { const D = (lo + hi) / 2; settle(p, D); const ok = Math.max(proj(hs, 0.8, rm.d + 1.05).x, proj(hw, 0.6, rm.d - 1.6).x) <= 0.995 && proj(0, topY, 0).y <= 1; if (ok) hi = D; else lo = D; }
        settle(p, hi); const sc = hi + Math.max(0, 1 - proj(0, topY, 0).y) * 5 + Math.abs(deg - 46) * 0.35; if (!best || sc < best.sc) best = { sc, p, D: hi };
      }
      settle(best.p, best.D);
    }
    toScreen(x, y, z, W, H_) { const v = new V3(x, y, z).project(this.cam); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H_ }; }
    render() { this.r.render(this.scene, this.cam); }
  }
  const cacheGeo = (k) => geo(k, () => { if (k === 'patty') return lathe([[0, 0], [0.26, 0], [0.30, 0.03], [0.30, 0.06], [0.27, 0.09], [0, 0.09]]); return new T.CylinderGeometry(0.075, 0.055, 0.09, 18); });
  root.World3D = World;
})(window);
