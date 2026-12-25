/* Elina — 3D-хомяки: тело-SDF без швов, короткий мех (shell fur), одежда, мимика, анимации. */
(function (root) {
  'use strict';
  const T = root.THREE;
  const V3 = T.Vector3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---------- материалы ----------
  const mats = new Map();
  function mat(color, o) {
    o = o || {};
    const key = color + JSON.stringify(o);
    if (!mats.has(key)) {
      mats.set(key, new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.75, metalness: 0 }, o)));
    }
    return mats.get(key);
  }

  // ---------- мех: оболочки, вытянутые по нормали ----------
  const FUR = { shells: 8 };
  const casterMat = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const furMats = new Map();
  function furMaterial(len, freq) {
    const key = len + '|' + freq;
    if (furMats.has(key)) return furMats.get(key);
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.6 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uLen = { value: len }; sh.uniforms.uFreq = { value: freq };
      sh.vertexShader = 'attribute float aShell; attribute vec2 aHead; uniform float uLen; varying float vShell; varying vec3 vP;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', `
          vec3 transformed = position + normalize(normal + vec3(0.0, -0.35, 0.0) * aShell) * (aShell * uLen);
          vShell = aShell; vP = position;`);
      sh.fragmentShader = `uniform float uFreq; varying float vShell; varying vec3 vP;
        float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vShell > 0.01) {
            vec3 q = vP * uFreq; vec3 id = floor(q); vec3 f = fract(q) - 0.5;
            float h = 0.35 + 0.65 * h31(id);
            float d = length(f) * 1.5;
            if (vShell > h * (1.15 - d)) discard;
          }
          diffuseColor.rgb *= mix(0.86, 1.07, vShell);`);
    };
    m.customProgramCacheKey = () => 'fur';
    furMats.set(key, m);
    return m;
  }
  // geo: позиции+нормали+цвета → меш с оболочками (одна отрисовка)
  function furMesh(geo, len, freq, shells) {
    shells = shells == null ? FUR.shells : shells;
    const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color, ix = geo.index;
    const N = p.count, S = shells + 1, I = ix ? ix.count : N;
    const P = new Float32Array(N * 3 * S), NN = new Float32Array(N * 3 * S), CC = new Float32Array(N * 3 * S), A = new Float32Array(N * S);
    const X = new Uint32Array(I * S);
    for (let s = 0; s < S; s++) {
      P.set(p.array, s * N * 3); NN.set(n.array, s * N * 3); CC.set(c.array, s * N * 3);
      A.fill(s / Math.max(1, shells), s * N, (s + 1) * N);
      for (let i = 0; i < I; i++) X[s * I + i] = (ix ? ix.getX(i) : i) + s * N;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('normal', new T.BufferAttribute(NN, 3));
    g.setAttribute('color', new T.BufferAttribute(CC, 3));
    g.setAttribute('aShell', new T.BufferAttribute(A, 1));
    g.setIndex(new T.BufferAttribute(X, 1));
    const m = new T.Mesh(g, furMaterial(len, freq));
    m.receiveShadow = true;
    // тень бросает только голое тело: оболочки меха в карту теней не рисуем
    const sh = new T.Mesh(geo, casterMat); sh.castShadow = true; m.add(sh);
    return m;
  }

  // ---------- тело ----------
  const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
    const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
    const k0 = Math.hypot(px, py, pz), k1 = Math.hypot(px / rx, py / ry, pz / rz);
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  function bodySdf(x, y, z) {
    const ax = Math.abs(x);
    let d = ell(ax, y, z, 0, 1.06, 0.03, 0.60, 0.47, 0.53);           // голова
    d = smin(d, ell(ax, y, z, 0.27, 0.92, 0.20, 0.36, 0.27, 0.33), 0.16); // щёки
    d = smin(d, ell(ax, y, z, 0, 0.43, 0, 0.555, 0.43, 0.51), 0.17);    // животик
    d = smin(d, ell(ax, y, z, 0, 0.965, 0.44, 0.17, 0.12, 0.13), 0.12);  // мордочка
    return d;
  }
  const CY = 0.74;
  function hit(ox, oy, oz, dx, dy, dz, tMax) {
    let a = 0, b = tMax || 1.6;
    for (let t = b; t > 0; t -= 0.05) if (bodySdf(ox + dx * t, oy + dy * t, oz + dz * t) < 0) { a = t; b = t + 0.05; break; }
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (bodySdf(ox + dx * m, oy + dy * m, oz + dz * m) < 0) a = m; else b = m; }
    return new V3(ox + dx * a, oy + dy * a, oz + dz * a);
  }
  function grad(p) {
    const e = 0.004;
    return new V3(bodySdf(p.x + e, p.y, p.z) - bodySdf(p.x - e, p.y, p.z), bodySdf(p.x, p.y + e, p.z) - bodySdf(p.x, p.y - e, p.z), bodySdf(p.x, p.y, p.z + e) - bodySdf(p.x, p.y, p.z - e)).normalize();
  }
  const front = (x, y) => hit(x, y, 0, 0, 0, 1);                       // точка лица
  const around = (th, y) => hit(0, y, 0, Math.sin(th), 0, Math.cos(th)); // точка по окружности

  let bodyBase = null;
  function bodyGeometry() {
    if (bodyBase) return bodyBase;
    const g0 = new T.IcosahedronGeometry(1, 14);
    // сварить вершины, чтобы геометрия была индексированной
    const p = g0.attributes.position, map = new Map(), pos = [], idx = [];
    for (let i = 0; i < p.count; i++) {
      const k = p.getX(i).toFixed(4) + ',' + p.getY(i).toFixed(4) + ',' + p.getZ(i).toFixed(4);
      if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
      idx.push(map.get(k));
    }
    const P = new Float32Array(pos.length), N = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) {
      const v = hit(0, CY, 0, pos[i], pos[i + 1], pos[i + 2]), n = grad(v);
      P.set([v.x, v.y, v.z], i); N.set([n.x, n.y, n.z], i);
    }
    bodyBase = new T.BufferGeometry();
    bodyBase.setAttribute('position', new T.BufferAttribute(P, 3));
    bodyBase.setAttribute('normal', new T.BufferAttribute(N, 3));
    bodyBase.setIndex(idx);
    return bodyBase;
  }

  const tmpA = new T.Color(), tmpB = new T.Color();
  function paintBody(look) {
    const g = bodyGeometry().clone(), p = g.attributes.position, C = new Float32Array(p.count * 3);
    const fur = new T.Color(look.fur), dark = new T.Color(look.dark), white = new T.Color(look.white), blush = new T.Color('#ff8f93');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x);
      tmpA.copy(fur);
      tmpA.lerp(dark, 0.35 * sstep(0.45, 0.05, y));                                       // темнее снизу
      tmpA.lerp(dark, 0.9 * sstep(0.30, 0.10, Math.hypot(x / 1.0, (z - 0.12) / 1.25)) * sstep(1.32, 1.46, y)); // чубчик
      if (z > -0.15) {
        const f = sstep(-0.15, 0.12, z);
        const cheek = Math.hypot((ax - 0.20) / 0.44, (y - 0.83) / 0.26);
        const blaze = sstep(0.115, 0.035, ax) * sstep(1.30, 1.06, y) * sstep(0.7, 0.85, y);
        const belly = Math.hypot(x / 0.43, (y - 0.34) / 0.40);
        const w = Math.max(sstep(1.12, 0.78, cheek), blaze, sstep(1.1, 0.8, belly)) * f;
        tmpA.lerp(white, w);
        const bl = Math.hypot((ax - 0.40) / 0.15, (y - 0.94) / 0.095);
        tmpA.lerp(blush, 0.62 * sstep(1.15, 0.2, bl) * f);
      }
      C[i * 3] = tmpA.r; C[i * 3 + 1] = tmpA.g; C[i * 3 + 2] = tmpA.b;
    }
    g.setAttribute('color', new T.BufferAttribute(C, 3));
    return g;
  }
  function solidColors(g, fn) {
    const p = g.attributes.position, C = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), tmpB); C[i * 3] = tmpB.r; C[i * 3 + 1] = tmpB.g; C[i * 3 + 2] = tmpB.b; }
    g.setAttribute('color', new T.BufferAttribute(C, 3));
    return g;
  }

  // ---------- вспомогательные формы ----------
  function mesh(geo, material, cast) { const m = new T.Mesh(geo, material); m.castShadow = cast !== false; m.receiveShadow = true; return m; }
  function sphere(r, material, sx, sy, sz, seg) { const m = mesh(new T.SphereGeometry(r, seg || 20, seg ? Math.ceil(seg * 0.7) : 14), material); m.scale.set(sx || 1, sy || 1, sz || 1); return m; }
  function tube(pts, r, material, closed, seg) { return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, !!closed), seg || 40, r, 8, !!closed), material); }
  // лоскут ткани, лежащий на теле
  function cloth(th0, th1, yTop, yBot, off, nu, nv) {
    const P = [], I = [];
    for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
      const a = lerp(th0, th1, u / nu), k = Math.abs(u / nu * 2 - 1);
      const yb = yBot + 0.13 * Math.pow(k, 3), y = lerp(yTop - 0.05 * (1 - k * k), yb, v / nv);
      const q = around(a, y), n = grad(q);
      const wav = v / nv * 0.012 * Math.sin(a * 9);
      P.push(q.x + n.x * (off + wav), q.y + n.y * off * 0.4, q.z + n.z * (off + wav));
    }
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = v * (nu + 1) + u; I.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    return g;
  }
  let hatGeo = null;
  function hatPuff() {
    if (hatGeo) return hatGeo;
    const balls = [[0, 0.34, 0, 0.27]];
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; balls.push([Math.cos(a) * 0.24, 0.27, Math.sin(a) * 0.24, 0.19]); }
    const sdf = (x, y, z) => { let d = 9; for (const b of balls) d = smin(d, Math.hypot(x - b[0], y - b[1], z - b[2]) - b[3], 0.07); return d; };
    const g = new T.IcosahedronGeometry(1, 14), p = g.attributes.position, N = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i);
      let a = 0, b = 1; for (let k = 0; k < 16; k++) { const m = (a + b) / 2; if (sdf(dx * m, 0.27 + dy * m, dz * m) < 0) a = m; else b = m; }
      const x = dx * a, y = 0.27 + dy * a, z = dz * a, e = 0.004;
      p.setXYZ(i, x, y, z);
      const n = new V3(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize();
      N.set([n.x, n.y, n.z], i * 3);
    }
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    return (hatGeo = g);
  }

  // ---------- виды ----------
  const LOOKS = [
    { fur: '#f08a35', dark: '#b4531a', white: '#fff3e6', cloth: '#2f6fd6', apron: true },        // рыжий, синий платок
    { fur: '#b8692f', dark: '#6f3614', white: '#ffeedd', glasses: true },                        // каштановый в очках
    { fur: '#7d7688', dark: '#4b4556', white: '#f7f2f7', cloth: '#5aa83c' },                      // серый
    { fur: '#eaa870', dark: '#b87440', white: '#fff6ea', bow: '#f0408a' },                       // песочная с бантом
    { fur: '#efe6e2', dark: '#b9a9a6', white: '#ffffff', cloth: '#8a5bd0' },                      // белый
    { fur: '#f3b04a', dark: '#c07a1c', white: '#fff6de', cloth: '#e2483c' },                      // золотистый
  ];
  const CHEF = { fur: '#3b343b', dark: '#211c22', white: '#fbeef0', cloth: '#e1251f', apron: true, chef: true, nose: '#ff6f8f' };

  const geoCache = new Map();
  function cached(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }

  class Hamster {
    constructor(look) {
      this.look = look;
      this.root = new T.Group();       // положение и поворот
      this.body = new T.Group();       // подпрыгивание, наклон, сжатие
      this.root.add(this.body);
      this.t = Math.random() * 10; this.step = 0; this.blinkAt = 1 + Math.random() * 3; this.expr = '';
      this.pose = { bob: 0, lean: 0, roll: 0, sq: 0, armL: [0, 0], armR: [0, 0], leg: 0, sit: 0 };
      this.build();
      this.setExpr('smile');
    }

    build() {
      const L = this.look, B = this.body, key = L.fur + L.dark;
      const furGeo = cached('b' + key, () => { const m = furMesh(paintBody(L), 0.055, 34); return m; });
      const body = furGeo.clone(); B.add(body); this.bodyMesh = body;
      const furC = new T.Color(L.fur), darkC = new T.Color(L.dark), whiteC = new T.Color(L.white);
      const blob = (k, rx, ry, rz, fn, len) => {
        const src = cached(k + key, () => { const g = new T.SphereGeometry(1, 16, 12); g.scale(rx, ry, rz); g.computeVertexNormals(); return furMesh(solidColors(g, fn || ((x, y, z, o) => o.copy(furC))), len || 0.035, 40, 4); });
        return src.clone();
      };
      // уши
      this.ears = [];
      for (const s of [-1, 1]) {
        const e = new T.Group(); e.position.set(s * 0.40, 1.40, -0.02); e.rotation.set(-0.08, s * 0.30, -s * 0.52);
        const outer = blob('ear', 0.185, 0.185, 0.075, null, 0.025); outer.position.y = 0.09; e.add(outer);
        const inner = sphere(0.125, mat('#f58f92', { roughness: 0.9 }), 1, 1, 0.42); inner.position.set(0, 0.09, 0.055); e.add(inner);
        B.add(e); this.ears.push(e);
      }
      // чубчик
      const tuftM = mat(L.dark, { roughness: 1 });
      [[-0.07, 0.35], [0, 0], [0.07, -0.35]].forEach((q, i) => {
        const c = mesh(cached('tuft', () => { const g = new T.ConeGeometry(0.045, 0.17, 8); g.translate(0, 0.07, 0); return g; }), tuftM);
        c.position.set(q[0], 1.51, 0.08); c.rotation.set(-0.25 + i * 0.05, 0, q[1]); if (!L.chef) B.add(c);
      });
      // хвостик
      const tail = blob('tail', 0.12, 0.11, 0.12, null, 0.05); tail.position.set(0, 0.36, -0.53); B.add(tail); this.tail = tail;

      // лапы
      this.arms = [];
      for (const s of [-1, 1]) {
        const a = new T.Group(); a.position.set(s * 0.47, 0.66, 0.12);
        const arm = blob('arm', 0.115, 0.20, 0.12, (x, y, z, o) => o.copy(furC).lerp(whiteC, sstep(-0.02, -0.15, y))); arm.position.y = -0.13; a.add(arm);
        const paw = sphere(0.088, mat('#ffd9cf', { roughness: 0.85 }), 1, 0.95, 1); paw.position.y = -0.30; a.add(paw);
        B.add(a); this.arms.push(a);
      }
      this.legs = [];
      for (const s of [-1, 1]) {
        const g = new T.Group(); g.position.set(s * 0.25, 0.20, 0.02);
        const l = blob('leg', 0.145, 0.15, 0.16, (x, y, z, o) => o.copy(furC).lerp(darkC, 0.25)); l.position.y = -0.03; g.add(l);
        const f = sphere(0.12, mat(L.chef ? '#3a3038' : '#f3a98f', { roughness: 0.85 }), 1, 0.55, 1.45); f.position.set(0, -0.145, 0.08); g.add(f);
        const pad = sphere(0.07, mat('#ff9aa0', { roughness: 0.85 }), 1, 0.4, 1.1); pad.position.set(0, -0.165, 0.15); g.add(pad);
        this.root.add(g); this.legs.push(g);
      }

      // лицо
      const eyeM = mat('#120a08', { roughness: 0.06, envMapIntensity: 1.4 }), white = new T.MeshBasicMaterial({ color: '#ffffff' });
      this.eyes = []; this.lids = []; this.brows = [];
      for (const s of [-1, 1]) {
        const p = front(s * 0.245, 1.10), n = grad(p);
        const g = new T.Group(); g.position.copy(p); g.lookAt(p.clone().add(n));
        const ball = sphere(0.093, eyeM, 0.95, 1.18, 0.55, 24); ball.castShadow = false; g.add(ball);
        const h1 = sphere(0.031, white, 1, 1.1, 0.5, 10); h1.position.set(0.028 , 0.045, 0.047); g.add(h1);
        const h2 = sphere(0.014, white, 1, 1, 0.5, 8); h2.position.set(-0.03, -0.045, 0.048); g.add(h2);
        B.add(g); this.eyes.push(g);
        const lid = mesh(cached('lid', () => new T.TorusGeometry(0.075, 0.017, 8, 18, Math.PI)), mat('#1c100c', { roughness: 0.6 }), false);
        lid.position.copy(p).addScaledVector(n, 0.045); lid.position.y -= 0.03; lid.lookAt(lid.position.clone().add(n)); B.add(lid); this.lids.push(lid);
        const q = front(s * 0.245, 1.255), nq = grad(q);
        const br = mesh(cached('brow', () => { const c = new T.CapsuleGeometry(0.015, 0.12, 4, 8); c.rotateZ(Math.PI / 2); return c; }), mat('#1c100c'), false);
        br.position.copy(q).addScaledVector(nq, 0.05); br.lookAt(br.position.clone().add(nq)); br.rotateZ(s * 0.45); B.add(br); this.brows.push(br);
      }
      const np = front(0, 1.025);
      const nose = sphere(0.048, mat(L.nose || '#f5707c', { roughness: 0.35 }), 1.2, 0.85, 0.8); nose.position.copy(np); nose.position.z += 0.05; B.add(nose);
      const mM = mat('#5a2620', { roughness: 0.8 });
      this.mouthW = new T.Group();
      for (const s of [-1, 1]) { const m = mesh(cached('mw', () => new T.TorusGeometry(0.043, 0.0115, 8, 14, Math.PI)), mM, false); m.rotation.z = Math.PI; m.position.set(s * 0.043, 0, 0); this.mouthW.add(m); }
      const mp = front(0, 0.94); this.mouthW.position.set(0, 0.955, mp.z + 0.05); this.mouthW.rotation.x = 0.15; B.add(this.mouthW);
      this.mouthO = new T.Group();
      const hole = sphere(0.055, mat('#8e2430', { roughness: 0.7 }), 1, 1.1, 0.45); this.mouthO.add(hole);
      const tongue = sphere(0.036, mat('#ff8790', { roughness: 0.5 }), 1, 0.8, 0.5); tongue.position.set(0, -0.022, 0.014); this.mouthO.add(tongue);
      this.mouthO.position.set(0, 0.908, mp.z + 0.035); B.add(this.mouthO);
      this.mouthS = mesh(cached('ms', () => new T.TorusGeometry(0.05, 0.0125, 8, 14, Math.PI)), mM, false); this.mouthS.position.set(0, 0.89, mp.z + 0.045); B.add(this.mouthS);

      // одежда
      if (L.apron) {
        const cl = mat(L.chef ? '#fbf6ff' : '#fff8f0', { roughness: 0.9, side: T.DoubleSide });
        B.add(mesh(cached('apron', () => cloth(-1.15, 1.15, 0.63, 0.10, 0.065, 30, 14)), cl));
        const strap = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, q = around(a, 0.46), n = grad(q); strap.push(q.addScaledVector(n, 0.03)); }
        B.add(tube(strap, 0.024, cl, true, 60));
      }
      if (L.cloth) {
        const cm = mat(L.cloth, { roughness: 0.8 });
        const ring = mesh(cached('scarf', () => {
          const pts = []; for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, y = 0.665 - 0.045 * Math.cos(a), q = around(a, y), n = grad(q); pts.push(q.addScaledVector(n, 0.035)); }
          return new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 72, 0.062, 10, true);
        }), cm); B.add(ring);
        const k = around(0.12, 0.60), kn = sphere(0.082, cm, 1.05, 0.9, 0.8); kn.position.copy(k); kn.position.z += 0.09; B.add(kn);
        this.scarf = [];
        for (const s of [-1, 1]) {
          const g = new T.Group(); g.position.copy(kn.position); g.rotation.set(-0.25, 0, s * 0.42);
          const f = mesh(cached('sctail', () => { const c = new T.SphereGeometry(1, 14, 10); c.scale(0.062, 0.12, 0.03); c.translate(0, -0.12, 0); return c; }), cm); g.add(f); B.add(g); this.scarf.push(g);
        }
      }
      if (L.glasses) {
        const gm = mat('#1d1412', { roughness: 0.35 });
        for (const s of [-1, 1]) {
          const p = front(s * 0.245, 1.10), n = grad(p); n.lerp(new V3(0, 0, 1), 0.5).normalize();
          const r = mesh(cached('rim', () => new T.TorusGeometry(0.155, 0.019, 10, 32)), gm); r.position.copy(p).addScaledVector(n, 0.085); r.lookAt(r.position.clone().add(n)); B.add(r);
          const gl = mesh(cached('lens', () => new T.CircleGeometry(0.15, 24)), mat('#ffffff', { transparent: true, opacity: 0.16, roughness: 0.05 }), false); gl.position.copy(r.position); gl.quaternion.copy(r.quaternion); B.add(gl);
          const e = around(s * 1.5, 1.12);
          B.add(tube([r.position.clone().add(new V3(s * 0.14, 0.02, -0.04)), new V3(s * 0.55, 1.14, 0.30), e.add(new V3(s * 0.05, 0.03, 0))], 0.014, gm, false, 12));
        }
        B.add(tube([new V3(-0.10, 1.11, front(0, 1.11).z + 0.10), new V3(0, 1.135, front(0, 1.11).z + 0.115), new V3(0.10, 1.11, front(0, 1.11).z + 0.10)], 0.016, gm, false, 10));
      }
      if (L.bow) {
        const bm = mat(L.bow, { roughness: 0.55 }), g = new T.Group(); g.position.set(0.17, 1.55, 0.16); g.rotation.set(0.1, 0, -0.22);
        for (const s of [-1, 1]) { const w = sphere(0.13, bm, 1.15, 0.85, 0.5); w.position.x = s * 0.14; w.rotation.z = s * 0.35; g.add(w); }
        g.add(sphere(0.062, mat('#c92a6c', { roughness: 0.55 }), 1, 1.1, 0.9)); B.add(g); this.bow = g;
      }
      if (L.chef) {
        const h = new T.Group(); h.position.set(0.03, 1.43, -0.01); h.rotation.set(-0.07, 0, -0.10);
        const hm = mat('#ffffff', { roughness: 0.85 });
        const band = mesh(new T.CylinderGeometry(0.30, 0.27, 0.24, 32, 1), mat('#f1ecfb', { roughness: 0.85 })); band.position.y = 0.10; h.add(band);
        const puff = mesh(hatPuff(), hm); puff.position.y = 0.10; puff.scale.set(1.0, 0.95, 1.0); h.add(puff);
        B.add(h); this.hat = h;
      }
      // точка, куда крепится поднос
      this.hold = new T.Group(); this.hold.position.set(0, 0.90, 0.70); B.add(this.hold);
    }

    setExpr(e) {
      if (e === this.expr) return; this.expr = e;
      const closed = e === 'happy' || e === 'eat';
      this.closed = closed;
      this.eyes.forEach((x) => { x.visible = !closed; });
      this.lids.forEach((x) => { x.visible = closed; });
      this.brows.forEach((x) => { x.visible = e === 'angry'; });
      this.mouthW.visible = e !== 'angry'; this.mouthO.visible = e === 'happy' || e === 'smile' || e === 'eat' || e === 'call'; this.mouthS.visible = e === 'angry';
    }

    // mode: idle | walk | carry | cook | sit | call | eat | angry | write ; speed — ед/с
    update(dt, mode, speed, o) {
      o = o || {};
      this.t += dt; const t = this.t, P = this.pose;
      const moving = speed > 0.05;
      if (moving) this.step += dt * (5.2 + speed * 2.1);
      const ph = this.step, S = Math.sin(ph), k = 1 - Math.pow(0.0004, dt);
      const g = { bob: 0, lean: 0, roll: 0, sq: Math.sin(t * 2.4) * 0.012, aL: [0.18, 0.28], aR: [0.18, -0.28], leg: 0 };
      if (moving) {
        g.bob = Math.abs(Math.cos(ph)) * (0.05 + 0.02 * Math.min(3, speed)); g.lean = 0.07 + 0.035 * Math.min(4, speed); g.roll = S * 0.075; g.leg = S * 0.95; g.sq = -Math.cos(ph * 2) * 0.025;
        g.aL = [-S * 0.9 + 0.2, 0.42]; g.aR = [S * 0.9 + 0.2, -0.42];
      }
      if (o.carry) { g.aL = [-1.50, 0.12]; g.aR = [-1.50, -0.12]; g.lean *= 0.45; g.roll *= 0.5; }
      if (mode === 'cook') { g.aL = [-1.25 + Math.sin(t * 17) * 0.38, 0.1]; g.aR = [-1.25 - Math.sin(t * 17) * 0.38, -0.1]; g.lean = 0.10; g.bob = Math.abs(Math.sin(t * 8.5)) * 0.03; }
      if (mode === 'write') { g.aL = [-1.25, -0.25]; g.aR = [-1.35 + Math.sin(t * 22) * 0.10, 0.25 + Math.sin(t * 15) * 0.12]; g.lean = 0.06; }
      if (mode === 'sit') { g.aL = [-1.15, 0.05]; g.aR = [-1.15, -0.05]; }
      if (mode === 'call') { g.aL = [-1.15, 0.05]; g.aR = [-2.75 + Math.sin(t * 9) * 0.22, -0.25 + Math.sin(t * 9) * 0.2]; g.bob = Math.abs(Math.sin(t * 4.5)) * 0.045; g.roll = Math.sin(t * 4.5) * 0.04; }
      if (mode === 'eat') { const e = Math.sin(t * 11); g.aL = [-1.55 + e * 0.3, -0.42]; g.aR = [-1.55 - e * 0.3, 0.42]; g.lean = 0.12 + e * 0.035; g.sq = e * 0.028; }
      if (mode === 'angry') { g.roll = Math.sin(t * 34) * 0.022; g.aL = [-0.5, 0.75]; g.aR = [-0.5, -0.75]; }
      if (mode === 'cheer') { g.bob = Math.abs(Math.sin(t * 7)) * 0.16; g.aL = [-2.7, 0.35]; g.aR = [-2.7, -0.35]; g.sq = Math.cos(t * 14) * 0.03; }

      P.bob = lerp(P.bob, g.bob, moving ? 1 : k); P.lean = lerp(P.lean, g.lean, k); P.roll = lerp(P.roll, g.roll, k); P.sq = g.sq;
      for (let i = 0; i < 2; i++) { P.armL[i] = lerp(P.armL[i], g.aL[i], k); P.armR[i] = lerp(P.armR[i], g.aR[i], k); }
      P.leg = lerp(P.leg, g.leg, moving ? 0.9 : k);

      this.body.position.y = P.bob; this.body.rotation.set(P.lean - 0.17, 0, P.roll);
      this.body.scale.set(1 - P.sq * 0.6, 1 + P.sq, 1 - P.sq * 0.6);
      this.arms[0].rotation.set(P.armL[0], 0, -P.armL[1]); this.arms[1].rotation.set(P.armR[0], 0, -P.armR[1]);
      const sit = mode === 'sit' || mode === 'call' || mode === 'eat' || o.seated;
      this.legs.forEach((l, i) => {
        const s = i ? 1 : -1;
        if (sit) { l.rotation.x = -1.2; l.position.y = 0.20; l.position.z = 0.24; }
        else { l.rotation.x = P.leg * s * 0.8; l.position.y = 0.20 + Math.max(0, P.leg * s) * 0.09; l.position.z = 0.02 - P.leg * s * 0.17; }
      });
      this.ears.forEach((e, i) => { e.rotation.x = -0.08 - P.bob * 1.6 + Math.sin(t * 1.7 + i) * 0.03 + ((Math.sin(t * 0.9 + i * 2.1) > 0.985) ? 0.25 : 0); });
      if (this.scarf) this.scarf.forEach((q, i) => { q.rotation.x = -0.25 - P.bob * 2.2 + Math.sin(t * 3 + i) * 0.04; });
      if (this.hat) this.hat.rotation.x = -0.07 - P.bob * 0.6;
      this.tail.rotation.y = Math.sin(t * 6) * 0.2;
      // моргание
      if (!this.closed) {
        this.blinkAt -= dt; if (this.blinkAt < -0.13) this.blinkAt = 1.8 + Math.random() * 3.6;
        const b = this.blinkAt < 0 ? 0.08 : 1; this.eyes.forEach((e) => { e.scale.y = lerp(e.scale.y, b, 0.6); });
      }
    }
  }

  root.Ham = { Hamster, LOOKS, CHEF, FUR, mat, mesh, sphere, tube, furMesh, solidColors, sstep, lerp, clamp };
})(window);
