/* El bosque de los relojes — lugar añadido al jardín 3D (se registra aquí y game.js lo construye).
   Según la pintura de Hat: bosque crepuscular teal, árboles retorcidos que cierran un túnel, relojes de bolsillo
   y faroles colgando, uvas moradas y un camino sinuoso de cuadros rosa y negro. A la izquierda, el hueco oscuro
   de los ojos morados (la cueva de los espejos: Who is Haad?); a la derecha, el hueco dorado (Live).
   Coordenadas: el portón queda al este (x = -22.9, z = -62.5); el bosque se extiende hacia el oeste. */
(() => {
  const ZONE = {
    id: 'relojes', name: 'El bosque de los relojes', cam: { maxDist: 9.5, maxY: 6.6 },
    test: (x, z) => x < -25.5 && x > -100 && z < -36 && z > -112,
    build
  };
  (window.JARDIN_ZONAS = window.JARDIN_ZONAS || []).push(ZONE);

  async function build(api) {
    const { T, scene, clamp, lerp, smooth, angDiff, vnoise, grounds, colliders, platforms, pois, tickers, regions, camRegions, ambiences, canvasTex, tex, lam, basic, add, glow, label, mat4 } = api;
    const TAU = Math.PI * 2, HP = Math.PI / 2, CAM_D = ZONE.cam.maxDist, CAM_Y = ZONE.cam.maxY, V3 = (x, y, z) => new T.Vector3(x, y, z);
    let sd = 73129;                                   // azar propio: no mueve la secuencia del resto del jardín
    const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const rr = (a, b) => a + (b - a) * rnd(), pick = (arr) => arr[(rnd() * arr.length) | 0];
    const M = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => mat4(x, y, z, sx, sy, sz, rx, ry, rz).clone();
    const noShadow = (o) => { o.userData.noShadow = true; return o; };

    // lo que el motor pinta sin niebla (colinas lejanas, nubes): aquí se apaga con el ambiente del bosque
    const back = [];
    scene.traverse((o) => { const m = o.material; if (o.isMesh && m && m.isMeshBasicMaterial && m.fog === false && !back.some((b) => b.m === m)) back.push({ m, c: m.color.clone(), soft: !!m.transparent }); });

    // ------------------------------------------------------------ límites, ambiente
    regions.push({ x0: -67, x1: -29.5, z0: -85.5, z1: -41 }, { x0: -29.6, x1: -27.4, z0: -65.2, z1: -59.8 });
    camRegions.push({ x0: -69.5, x1: -28.4, z0: -88, z1: -38.6 }, { x0: -28.5, x1: -27.4, z0: -66, z1: -59 });
    const W = (x, z) => smooth(-23.5, -30.5, x) * smooth(-35, -39, z);
    const FOG = 0x1b4f5c;
    ambiences.push({ w: W, fog: FOG, near: 9, far: 62, top: 0x07141f, bot: 0x1f5563, hemi: 0.56, hemiSky: 0x8ccbd6, hemiGnd: 0x1a3f3a, sun: 0.18, sunC: 0x9fd0ff });

    // ------------------------------------------------------------ camino: del portón a la bifurcación; derecha a Live, izquierda a la cueva
    const WHO = { x: -61.6, z: -48.4, r: 3.3, h: 18, th: 2.326 };                // árbol de la cueva de los espejos; th = hacia dónde mira el hueco
    const LIVE = { x: -52.2, z: -83.2, R: 5.4, H: 5.4, yaw: 0 };                 // montículo de raíces con el escenario
    const CLOCK = { x: -45.6, z: -48.4, s: 2.7 };                                 // reloj gigante medio enterrado
    const BUR = { x: -40.5, z: -56.6, yaw: -2.968 };                              // madriguera
    const whoDir = [Math.sin(WHO.th), Math.cos(WHO.th)], liveDir = [Math.sin(LIVE.yaw), Math.cos(LIVE.yaw)];
    const mk = (pts) => new T.CatmullRomCurve3(pts.map(([x, z]) => V3(x, 0, z)));
    const sample = (curve, step) => { const L = curve.getLength(), n = Math.ceil(L / step), out = []; for (let i = 0; i <= n; i++) { const u = i / n, p = curve.getPointAt(u), tg = curve.getTangentAt(u); out.push({ x: p.x, z: p.z, tx: tg.x, tz: tg.z, s: u * L }); } return out; };
    const MAIN = sample(mk([[-22.3, -62.5], [-26, -62.5], [-29.5, -62.6], [-34.5, -64.6], [-39.5, -63.6], [-44, -60.6], [-48.8, -61.2], [-52.2, -65.2], [-53.8, -70.5], [-53.2, -75], [-52.25, -78.3]]), 0.5);
    const LEFT = sample(mk([[-47.4, -60.9], [-51.2, -58], [-54.6, -55], [WHO.x + whoDir[0] * 5, WHO.z + whoDir[1] * 5]]), 0.5), HW = 2;
    const dTo = (S, x, z) => { let m = 1e9; for (const p of S) { const d = Math.hypot(x - p.x, z - p.z); if (d < m) m = d; } return m; };
    const pd = (x, z) => Math.min(dTo(MAIN, x, z), dTo(LEFT, x, z));
    const nearest = (x, z) => { let m = 1e9, b = null; for (const S of [MAIN, LEFT]) for (const p of S) { const d = Math.hypot(x - p.x, z - p.z); if (d < m) { m = d; b = p; } } return b; };

    // árboles: [x, z, radio, alto, calidad]  (2 = junto al camino, con enredaderas; 1 = interior; 0 = borde)
    const TREES = [
      [-31, -57.4, 1.5, 15, 2], [-30.4, -68.3, 1.7, 16, 2], [-37, -69.8, 1.4, 14, 2], [-35, -58.4, 1.25, 13, 2], [-42.4, -68, 1.6, 15, 2], [-45.8, -55.6, 1.5, 14, 2],
      [-47.8, -66.8, 1.3, 14, 2], [-54.6, -60.4, 1.1, 13, 2], [-58.6, -66, 1.5, 15, 2], [-49, -71.6, 1.3, 14, 2], [-58.4, -73.4, 1.4, 14, 2], [-50.6, -52.4, 1.3, 13, 2],
      [-33.6, -48.2, 1.2, 13, 1], [-34, -79.4, 1.3, 14, 1], [-41.6, -77, 1.4, 14, 1], [-62, -77.6, 1.3, 14, 1], [-63.4, -60.6, 1.2, 13, 1], [-39.6, -46, 1.1, 12, 1], [-55, -43.6, 1.5, 14, 1],
      [-27.6, -69.8, 1.4, 14, 0], [-28, -76.8, 1.6, 15, 0], [-27.6, -83.4, 1.5, 14, 0], [-33.8, -87.4, 1.7, 16, 0], [-40.2, -87.8, 1.5, 15, 0], [-66, -87, 1.6, 15, 0],
      [-69.2, -80.4, 1.8, 16, 0], [-69.6, -73.2, 1.5, 15, 0], [-69, -66.2, 1.7, 16, 0], [-69.8, -59.4, 1.5, 14, 0], [-69.4, -53.4, 1.4, 14, 0],
      [-67.4, -41.4, 1.6, 15, 0], [-58.6, -39.2, 1.5, 14, 0], [-51.4, -38.8, 1.7, 16, 0], [-44.2, -39.4, 1.4, 14, 0], [-37.2, -39, 1.6, 15, 0], [-30.8, -39.8, 1.5, 14, 0],
      [-27.8, -46.4, 1.5, 15, 0], [-27.4, -53.2, 1.4, 14, 0]
    ];
    const LIVE_L = [-59.8, -85, 2.1, 17], LIVE_R = [-44.6, -85.2, 1.9, 16];
    const TRUNKS = TREES.concat([[WHO.x, WHO.z, WHO.r], LIVE_L, LIVE_R]);

    // ------------------------------------------------------------ terreno: lomas suaves y un montículo bajo cada árbol
    const X0 = -74, X1 = -27.4, Z0 = -92, Z1 = -38, OX0 = -80, OX1 = -23.72, OZ0 = -98, OZ1 = -36, mounds = [];
    for (const t of TREES) mounds.push({ x: t[0], z: t[1], r: t[2] * 3.6, h: 0.16 + t[2] * 0.12 });
    mounds.push({ x: WHO.x, z: WHO.z, r: 11, h: 0.5 }, { x: LIVE_L[0], z: LIVE_L[1], r: 7, h: 0.4 }, { x: LIVE_R[0], z: LIVE_R[1], r: 7, h: 0.4 });
    function hY(x, z) {
      const e = Math.min(smooth(X1, X1 - 7, x), smooth(X0, X0 + 6, x), smooth(Z1, Z1 - 5, z), smooth(Z0, Z0 + 6, z));
      let h = 0.32 * (Math.sin(x * 0.19 + 1.1) * Math.cos(z * 0.16 + 0.5) * 0.5 + 0.5) + 0.3 * vnoise(x * 0.11 + 31, z * 0.11 + 7);
      for (const m of mounds) { const dx = x - m.x, dz = z - m.z, d2 = dx * dx + dz * dz; if (d2 < m.r * m.r) { const k = 1 - Math.sqrt(d2) / m.r; h += m.h * k * k * (3 - 2 * k); } }
      h = lerp(h, 0.14, smooth(8.4, 5.6, Math.hypot(x - LIVE.x, z - LIVE.z)));  // el escenario pide piso parejo
      h = lerp(h, 0.2, smooth(5.2, 3.2, Math.hypot(x - CLOCK.x, z - CLOCK.z))); // y el reloj enterrado también
      return 0.04 + h * e;
    }
    // el motor levanta su pasto con este mismo piso; mientras lo hace se le da plano, para que quede debajo del musgo
    let meshing = false;
    grounds.push({ x0: X0, x1: X1, z0: Z0, z1: Z1, y: (x, z) => (meshing ? 0 : hY(x, z)) });
    const gY = (x, z) => (x >= X0 && x <= X1 && z >= Z0 && z <= Z1 ? hY(x, z) : x >= OX0 && x <= OX1 && z >= OZ0 && z <= OZ1 ? 0.04 : 0);

    // ------------------------------------------------------------ cosas que cuelgan (se decide dónde antes que nada: los faroles alumbran)
    const HANG = [];
    const wide = (kind, s) => (kind === 'watch' ? 1.1 * s : kind === 'lamp' ? 0.45 * s : 0.4 * s), low = (kind, s) => (kind === 'watch' ? 1.05 * s : kind === 'lamp' ? 0.55 * s : 0.7 * s);
    function canHang(kind, x, z, yc, s) {
      const rad = wide(kind, s);
      for (const t of TRUNKS) if (Math.hypot(x - t[0], z - t[1]) < t[2] * 1.3 + rad + 0.35) return false;
      if (Math.hypot(x - LIVE.x, z - LIVE.z) < LIVE.R + 2.5 || Math.hypot(x - BUR.x, z - BUR.z) < 2.8 || Math.hypot(x - CLOCK.x, z - CLOCK.z) < 2.4) return false;
      for (const h of HANG) if (Math.hypot(x - h.x, z - h.z, (yc - h.yc) * 0.6) < rad + wide(h.kind, h.s) + 0.55) return false;
      return true;
    }
    function hang(kind, x, z, yc, s, o = {}) {
      if (!o.free && pd(x, z) < 2.7) yc = Math.max(yc, 5.2 + low(kind, s));        // sobre el camino van altos: la cámara pasa por debajo
      const h = Object.assign({ kind, x, z, yc, s, yaw: HP + rr(-0.6, 0.6), ph: rr(0, TAU), sp: rr(0.5, 1.1), amp: kind === 'watch' ? rr(0.03, 0.07) : rr(0.04, 0.09), top: Math.max(rr(10.6, 12.4), yc + 3.5), rate: rr(0.25, 0.6) * (rnd() < 0.3 ? -1 : 1), t0: rr(0, TAU) }, o);
      HANG.push(h); return h;
    }
    const w2 = (lx, lz) => [WHO.x + lx * Math.cos(WHO.th) + lz * Math.sin(WHO.th), WHO.z - lx * Math.sin(WHO.th) + lz * Math.cos(WHO.th)];   // del hueco (z hacia afuera) al mundo
    hang('watch', -30.8, -60.3, 6.9, 1.25, { yaw: HP });                                                        // el grande de la entrada
    hang('watch', LIVE.x, LIVE.z + 0.5, LIVE.H + 2.35, 1.95, { yaw: LIVE.yaw, amp: 0.014, sp: 0.4, top: 14.4, rate: 0.12, free: true });   // el reloj de Live
    for (const [x, z, y] of [[-28.2, -59.3, 3.5], [-28.4, -65.7, 3.7], [-38.6, -55.4, 3.3], [LIVE.x - 4.9, LIVE.z + 6.6, 3.6], [LIVE.x + 4.9, LIVE.z + 6.4, 3.9]]) hang('lamp', x, z, y, rr(1.1, 1.3), { free: true });
    for (const s of [-1, 1]) { const [x, z] = w2(s * 3.5, 6.2); hang('lamp', x, z, 3.4 + (s > 0 ? 0.4 : 0), 1.2, { free: true }); }
    const PAT = ['watch', 'lamp', 'watch', 'grape', 'watch', 'lamp', 'watch', 'grape'];
    let slot = 0;
    function dress(S, from, to, step, sideFrom) {
      const ds = S[1].s - S[0].s;
      for (let s = from; s <= to; s += step, slot++) {
        const p = S[Math.min(S.length - 1, Math.round(s / ds))], kind = PAT[slot % PAT.length];
        for (let tries = 0; tries < 8; tries++) {
          const side = (slot + tries) % 2 ? 1 : -1, over = s < sideFrom && (slot % 3 === 0) !== (tries > 3), off = over ? rr(0, 1.7) : rr(3, 4.7), j = rr(-0.7, 0.7);
          const x = p.x + p.tz * side * off + p.tx * j, z = p.z - p.tx * side * off + p.tz * j;
          const sz = kind === 'watch' ? pick([0.5, 0.55, 0.62, 0.7, 0.8, 0.95, 1.05]) : kind === 'lamp' ? rr(1.05, 1.35) : rr(0.95, 1.3);
          const yc = over ? 5.2 + low(kind, sz) + rr(0.1, 1.5) : kind === 'watch' ? rr(3.1, 4.6) + sz * 0.4 : kind === 'lamp' ? rr(2.8, 3.9) : rr(2.7, 3.7);
          if (!canHang(kind, x, z, yc, sz)) continue;
          hang(kind, x, z, yc, sz, { yaw: Math.atan2(p.tx, p.tz) + rr(-0.5, 0.5) }); break;
        }
      }
    }
    dress(MAIN, 7, MAIN[MAIN.length - 1].s - 5.5, 1.85, MAIN[MAIN.length - 1].s - 12); dress(LEFT, 2.5, LEFT[LEFT.length - 1].s - 3.5, 1.9, 1e9);
    for (let i = 0, n = 0; i < 60 && n < 10; i++) {          // y unos cuantos entre los árboles, lejos del camino
      const x = rr(-65, -31), z = rr(-84, -43), kind = PAT[i % PAT.length], sz = kind === 'watch' ? pick([0.55, 0.7, 0.85]) : rr(1, 1.3), yc = rr(3.2, 5.6);
      if (pd(x, z) < 5.5 || !canHang(kind, x, z, yc, sz)) continue;
      hang(kind, x, z, yc, sz); n++;
    }

    // ------------------------------------------------------------ luz pintada: faroles, oro de Live, morado de la cueva, hongos
    const LIGHTS = [], STEPS = [[-62.6, -69.8, 0.95, 0.95], [-64.2, -68.2, 1.85, 1], [-63.2, -66.2, 2.75, 1.1]];
    const light = (x, y, z, c, i, rad) => LIGHTS.push({ x, y, z, c, i, rad, r2: rad * rad });
    const liveGy = gY(LIVE.x, LIVE.z), whoGy = gY(WHO.x, WHO.z), whoMouth = w2(0, 5.2);
    for (const h of HANG) if (h.kind === 'lamp') light(h.x, gY(h.x, h.z) + h.yc - 0.17 * h.s, h.z, [1, 0.58, 0.2], 1.05 * h.s, 8.5);
    light(LIVE.x + liveDir[0] * 6.2, liveGy + 1.2, LIVE.z + liveDir[1] * 6.2, [1, 0.66, 0.24], 1.35, 10);
    light(whoMouth[0] + whoDir[0] * 0.6, whoGy + 1.1, whoMouth[1] + whoDir[1] * 0.6, [0.6, 0.25, 1], 1.25, 8.5);
    for (const [x, z, top] of STEPS) light(x, gY(x, z) + top - 0.5, z, [0.25, 1, 0.85], 0.9, 4.6);
    function lightAt(px, py, pz, nx, ny, nz, out, soft) {
      for (let i = 0; i < LIGHTS.length; i++) {
        const L = LIGHTS[i], dx = L.x - px, dy = L.y - py, dz = L.z - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= L.r2) continue;
        const d = Math.sqrt(d2) + 1e-4, f = 1 - d / L.rad, nl = Math.max(0, (nx * dx + ny * dy + nz * dz) / d), k = L.i * f * f * (soft ? 0.35 + 0.65 * nl : 0.12 + 0.88 * nl);
        out[0] += L.c[0] * k; out[1] += L.c[1] * k; out[2] += L.c[2] * k;
      }
      return out;
    }
    // el material suma esa luz (atributo `bake`) como brillo propio, sin gastar luces de verdad
    const lit = (m) => {
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = 'attribute vec3 bake;\nvarying vec3 vBake;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvBake = bake;');
        sh.fragmentShader = 'varying vec3 vBake;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vBake * mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3333 ) ) ), 0.35 );');
      };
      return m;
    };
    const _L = [0, 0, 0];
    function Inst(geo, mat, max, soft = true) {       // muchas copias de una pieza, cada una con su color y su luz pintada
      const g = geo.clone(), im = new T.InstancedMesh(g, mat, max), colA = new Float32Array(max * 3).fill(1), bkA = new Float32Array(max * 3), c = new T.Color();
      im.instanceColor = new T.BufferAttribute(colA, 3); g.setAttribute('bake', new T.InstancedBufferAttribute(bkA, 3)); im.frustumCulled = false; scene.add(im);
      let n = 0;
      return {
        add(m, hex, k = 1) {
          if (n >= max) return; im.setMatrixAt(n, m); if (hex !== undefined) c.set(hex).toArray(colA, n * 3);
          if (k) { const e = m.elements; _L[0] = _L[1] = _L[2] = 0; lightAt(e[12], e[13] + 0.15, e[14], 0, 1, 0, _L, soft); bkA[n * 3] = _L[0] * k; bkA[n * 3 + 1] = _L[1] * k; bkA[n * 3 + 2] = _L[2] * k; }
          n++;
        },
        done() { im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; return im; }
      };
    }

    // ------------------------------------------------------------ mallas a mano: rejilla con normales por diferencias
    await api.respiro();
    const Buf = () => ({ pos: [], nor: [], col: [], uv: [], bk: [], idx: [] });
    const toGeo = (B) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(B.nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(B.col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(B.uv, 2)); g.setAttribute('bake', new T.Float32BufferAttribute(B.bk, 3)); g.setIndex(B.idx); return g; };
    const _a = V3(), _b = V3(), _n = V3();
    // G: posiciones en filas (nv) por columnas (nu); wrap: la última columna repite la primera
    function grid(B, G, nu, nv, wrap, o) {
      const b0 = B.pos.length / 3, at = (i, j) => (i * nu + j) * 3;
      for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) {
        const jl = wrap ? (j === 0 ? nu - 2 : j - 1) : Math.max(0, j - 1), jr = wrap ? (j === nu - 1 ? 1 : j + 1) : Math.min(nu - 1, j + 1);
        const k = at(i, j), kl = at(i, jl), kr = at(i, jr), ku = at(Math.min(nv - 1, i + 1), j), kd = at(Math.max(0, i - 1), j);
        _a.set(G[kr] - G[kl], G[kr + 1] - G[kl + 1], G[kr + 2] - G[kl + 2]); _b.set(G[ku] - G[kd], G[ku + 1] - G[kd + 1], G[ku + 2] - G[kd + 2]);
        _n.crossVectors(_a, _b); const l = _n.length(); if (l > 1e-9) _n.multiplyScalar(1 / l); else _n.set(0, 1, 0);
        B.pos.push(G[k], G[k + 1], G[k + 2]); B.nor.push(_n.x, _n.y, _n.z);
        const c = o.col ? o.col(i, j, G[k], G[k + 1], G[k + 2], _n.x, _n.y, _n.z) : [1, 1, 1]; B.col.push(c[0], c[1], c[2]);
        const uv = o.uv ? o.uv(i, j) : [j / (nu - 1), i / (nv - 1)]; B.uv.push(uv[0], uv[1]);
        if (o.dark) B.bk.push(0, 0, 0); else { _L[0] = _L[1] = _L[2] = 0; lightAt(G[k], G[k + 1], G[k + 2], _n.x, _n.y, _n.z, _L, !!o.soft); B.bk.push(_L[0], _L[1], _L[2]); }
      }
      for (let i = 0; i < nv - 1; i++) for (let j = 0; j < nu - 1; j++) {
        if (o.skip && o.skip(i, j)) continue;
        const a = b0 + i * nu + j, b = a + 1, c = a + nu, d = c + 1; B.idx.push(a, b, c, b, d, c);
      }
    }
    // piel alrededor de una curva: troncos, ramas, raíces, el montículo. rad(t, ángulo, y) da el radio.
    function skin(B, pts, rad, o) {
      const curve = new T.CatmullRomCurve3(pts.map((p) => V3(p[0], p[1], p[2])));
      const rings = o.rings, nu = o.radial + 1, nv = rings + 1, ang = o.angles || null;
      const G = new Float32Array(nu * nv * 3), C = [], F = [], ts = [], vs = [];
      const aOf = (j) => (ang ? ang[j] : j / o.radial * TAU);
      let N = null, prevT = null, len = 0;
      for (let i = 0; i < nv; i++) {
        const t = o.tFn ? o.tFn(i / rings) : Math.pow(i / rings, o.pow || 1), c = curve.getPoint(t), tg = curve.getTangent(t);
        if (!N) { N = V3(1, 0, 0); if (Math.abs(tg.x) > 0.9) N.set(0, 0, 1); }
        else { _a.crossVectors(prevT, tg); const l = _a.length(); if (l > 1e-6) N.applyAxisAngle(_a.multiplyScalar(1 / l), Math.asin(Math.min(1, l))); len += c.distanceTo(C[i - 1]); }
        N.addScaledVector(tg, -N.dot(tg)).normalize();
        const Bn = V3().crossVectors(tg, N); prevT = tg; C.push(c); F.push([N.clone(), Bn]); ts.push(t); vs.push(len);
        for (let j = 0; j < nu; j++) {
          const a = aOf(j === nu - 1 && !ang ? 0 : j), r = rad(t, a, c.y), ca = Math.cos(a) * r, sa = Math.sin(a) * r, k = (i * nu + j) * 3;
          G[k] = c.x + N.x * ca + Bn.x * sa; G[k + 1] = c.y + N.y * ca + Bn.y * sa; G[k + 2] = c.z + N.z * ca + Bn.z * sa;
        }
      }
      const skip = o.hole ? (i, j) => o.hole((ts[i] + ts[i + 1]) / 2, (aOf(j) + aOf(j + 1)) / 2, (C[i].y + C[i + 1].y) / 2) : null;
      grid(B, G, nu, nv, true, { col: o.col ? (i, j, x, y, z, nx, ny, nz) => o.col(ts[i], aOf(j), x, y, z, nx, ny, nz) : null, uv: (i, j) => [j / o.radial * (o.uRep || 1), vs[i] * (o.vRep || 0.2)], skip });
      if (o.inner) {            // cáscara interior (se ve por el hueco) y su tapa
        let iCap = nv - 1; for (let i = 0; i < nv; i++) if (C[i].y >= o.inner.yCap) { iCap = i; break; }
        const nv2 = iCap + 1, G2 = new Float32Array(nu * nv2 * 3), k2 = o.inner.k, IB = o.inner.B, ic = o.inner.col || [1, 1, 1];
        for (let i = 0; i < nv2; i++) for (let j = 0; j < nu; j++) { const k = (i * nu + j) * 3; G2[k] = C[i].x + (G[k] - C[i].x) * k2; G2[k + 1] = C[i].y + (G[k + 1] - C[i].y) * k2; G2[k + 2] = C[i].z + (G[k + 2] - C[i].z) * k2; }
        grid(IB, G2, nu, nv2, true, { col: () => ic, skip, dark: true });
        const b0 = IB.pos.length / 3, cc = C[iCap], ring0 = b0 - nu; IB.pos.push(cc.x, cc.y, cc.z); IB.nor.push(0, 1, 0); IB.col.push(ic[0], ic[1], ic[2]); IB.uv.push(0.5, 0.5); IB.bk.push(0, 0, 0);
        for (let j = 0; j < nu - 1; j++) IB.idx.push(b0, ring0 + j, ring0 + j + 1);
      }
      const surf = (t, a, out = 0) => { let i = 0; while (i < nv - 1 && ts[i + 1] <= t) i++; const c = curve.getPoint(t), N1 = F[i][0], B1 = F[i][1], r = rad(t, a, c.y) + out, ca = Math.cos(a) * r, sa = Math.sin(a) * r; return [c.x + N1.x * ca + B1.x * sa, c.y + N1.y * ca + B1.y * sa, c.z + N1.z * ca + B1.z * sa]; };
      return { curve, surf };
    }

    // ------------------------------------------------------------ árboles retorcidos
    const BARK = Buf(), DARK = Buf(), AO = [], OCC = [];
    const leaves = Inst(api.blobGeo, lit(lam(0xffffff, { map: tex.grain })), 260), leavesLo = Inst(new T.IcosahedronGeometry(1, 0), lit(lam(0xffffff)), 900);
    const LEAF = [0x1a443a, 0x1f5244, 0x163a36, 0x255c48, 0x1b4a40, 0x143432];
    const bush = (x, y, z, s, fl = 0.62) => leaves.add(mat4(x, y, z, s * rr(0.85, 1.15), s * fl * rr(0.85, 1.15), s * rr(0.85, 1.15), 0, rnd() * 6, 0), pick(LEAF));
    const leaf = (x, y, z, s, fl = 0.62) => leavesLo.add(mat4(x, y, z, s * rr(0.85, 1.15), s * fl, s * rr(0.85, 1.15), rr(-0.4, 0.4), rnd() * 6, rr(-0.4, 0.4)), pick(LEAF));
    const BASES = [[0.5, 0.43, 0.38], [0.46, 0.41, 0.39], [0.53, 0.45, 0.36], [0.43, 0.4, 0.4]], MOSS = [0.2, 0.4, 0.26];
    const barkCol = (b, shade, m) => [lerp(b[0] * shade, MOSS[0], m), lerp(b[1] * shade, MOSS[1], m), lerp(b[2] * shade, MOSS[2], m)];

    function limb(p0, r0, dx, dz, len, rise, droop, q) {
      const sx = -dz, sz = dx, w1 = rr(-1, 1) * len * 0.1, w2b = rr(-1, 1) * len * 0.12, ph = rnd() * TAU;
      const pts = [[p0.x, p0.y, p0.z], [p0.x + dx * len * 0.3 + sx * w1, p0.y + rise * 0.62, p0.z + dz * len * 0.3 + sz * w1], [p0.x + dx * len * 0.66 + sx * w2b, p0.y + rise, p0.z + dz * len * 0.66 + sz * w2b], [p0.x + dx * len, p0.y + rise - droop, p0.z + dz * len]];
      const sk = skin(BARK, pts, (t, a) => (r0 * Math.pow(1 - t, 0.8) + 0.07) * (1 + 0.1 * Math.sin(3 * a + t * 8 + ph)), { rings: q.rings, radial: q.radial, uRep: 2, vRep: 0.22,
        col: (t, a, x, y, z, nx, ny) => barkCol(q.base, 0.7 + 0.3 * Math.sin(3 * a + t * 8 + ph), smooth(0.2, 0.8, ny) * 0.5) });
      for (let k = 0; k < q.twigs; k++) {
        const t = 0.45 + 0.3 * k + rr(-0.05, 0.05), p = sk.curve.getPoint(t), a = Math.atan2(dz, dx) + (k % 2 ? 1 : -1) * rr(0.6, 1.2), L2 = len * rr(0.28, 0.42);
        const ex = p.x + Math.cos(a) * L2, ey = p.y + rr(0.6, 1.8), ez = p.z + Math.sin(a) * L2, rt = r0 * 0.36 * (1 - t) + 0.05;
        skin(BARK, [[p.x, p.y, p.z], [(p.x + ex) / 2, (p.y + ey) / 2 + 0.4, (p.z + ez) / 2], [ex, ey, ez]], (tt) => rt * (1 - tt) + 0.04, { rings: 4, radial: 4, uRep: 1, vRep: 0.3, col: () => barkCol(q.base, 0.75, 0.15) });
        if (q.leafS) leaf(ex, ey + 0.3, ez, q.leafS * rr(0.7, 0.95));
      }
      if (q.leafS) { const e = sk.curve.getPoint(1), m = sk.curve.getPoint(0.72); leaf(e.x, e.y + 0.4, e.z, q.leafS * rr(0.95, 1.25)); leaf(m.x + rr(-1, 1), m.y + 1 + rr(0, 0.8), m.z + rr(-1, 1), q.leafS * rr(0.8, 1.1)); }
      return sk;
    }

    function tree(x, z, r, h, o = {}) {
      const gy = gY(x, z), q = o.q === undefined ? 1 : o.q, base = pick(BASES), nl = o.lobes || 5 + (rnd() * 2 | 0), tw = rr(0.45, 1.1) * (rnd() < 0.5 ? -1 : 1), ph = rnd() * TAU, ph2 = rnd() * TAU;
      const door = o.door, fl = o.flare || 0.8, y0 = gy - 0.6, hh = h + 0.6, lean = o.lean || [rr(-1.4, 1.4), rr(-1.4, 1.4)], wb = (door ? 0.25 : 0.55) * Math.min(r, 1.7);
      const w1 = [rr(-wb, wb), rr(-wb, wb)], w3 = [rr(-wb, wb), rr(-wb, wb)];
      const pts = [[x, y0, z], [x + w1[0] * 0.25, y0 + hh * 0.25, z + w1[1] * 0.25], [x + lean[0] * 0.4 + w1[0], y0 + hh * 0.5, z + lean[1] * 0.4 + w1[1]], [x + lean[0] * 0.72 + w3[0], y0 + hh * 0.75, z + lean[1] * 0.72 + w3[1]], [x + lean[0], y0 + hh, z + lean[1]]];
      const prof = (t) => (1 - 0.55 * t) * (1 + fl * Math.exp(-t * hh / 1.7));
      const lobe = (t, a) => { const k = door ? smooth(door.w, door.w + 0.6, Math.abs(angDiff(a, door.a))) : 1; return 1 + k * ((0.2 * Math.exp(-t * 6) + 0.07) * Math.sin(nl * a + tw * t * TAU + ph) + 0.045 * Math.sin((2 * nl + 1) * a - tw * t * 4 + ph2)); };
      const rings = door ? 24 : q > 1 ? 14 : q ? 12 : 10, radial = door ? 48 : q > 1 ? 14 : q ? 12 : 10;
      let angles = null;
      if (door) { angles = []; for (let j = 0; j <= radial; j++) { const u = j / radial * 2 - 1; angles.push(door.a + Math.PI * Math.sign(u) * Math.pow(Math.abs(u), 1.4)); } }
      const rad = (t, a) => r * prof(t) * lobe(t, a);
      const sk = skin(BARK, pts, rad, { rings, radial, angles, pow: 1.4, uRep: Math.max(2, Math.round(r * 1.5)), vRep: 0.15,
        col: (t, a, px, py, pz, nx, ny) => { const ridge = 0.5 + 0.5 * Math.sin(nl * a + tw * t * TAU + ph), m = clamp(smooth(0.1, 0.7, ny) * 0.8 + smooth(0.3, 0, t) * 0.5 * vnoise(px * 0.8 + 3, pz * 0.8 + py * 0.5), 0, 0.85);
          return barkCol(base, (0.45 + 0.55 * ridge) * lerp(0.5, 1, smooth(0, 0.07, t)), m); },
        hole: door ? (t, a, y) => { const k = (y - gy) / door.h; return k < 1 && Math.abs(angDiff(a, door.a)) < door.w * Math.sqrt(Math.max(0, 1 - k * Math.abs(k))); } : null,
        inner: door ? { B: DARK, k: 0.93, yCap: gy + door.h + 1.6, col: door.col } : null });
      // ramas: unas al azar, otras tendidas sobre el camino
      const lq = { rings: q ? 7 : 5, radial: q ? 6 : 5, twigs: q > 1 ? 2 : q, leafS: (o.leaf || 2.7) * (0.85 + r * 0.12), base };
      const nL = o.limbs !== undefined ? o.limbs : 3, a0 = rnd() * TAU;
      for (let k = 0; k < nL; k++) { const a = a0 + k * TAU / nL + rr(-0.35, 0.35), t = rr(0.58, 0.9), p = sk.curve.getPoint(t); limb(p, r * prof(t) * 0.62, Math.cos(a), Math.sin(a), rr(4.5, 7.5) * (0.8 + r * 0.15), rr(1.6, 4.2), rr(0, 1.4), lq); }
      for (const A of o.arch || []) {
        const t = A.t || 7.4 / hh + rr(0, 0.08), p = sk.curve.getPoint(t), dx = A.x - p.x, dz = A.z - p.z, d = Math.hypot(dx, dz) || 1;
        limb(p, r * prof(t) * 0.72, dx / d, dz / d, d / 0.8 + (A.over || 0), gY(A.x, A.z) + A.y - p.y, A.droop === undefined ? 0.7 : A.droop, Object.assign({}, lq, { leafS: A.bare ? 0 : lq.leafS }));
      }
      const top = sk.curve.getPoint(1); leaf(top.x, top.y + 0.6, top.z, lq.leafS * 1.25); leaf(top.x + rr(-2, 2), top.y - 1.2, top.z + rr(-2, 2), lq.leafS);
      // raíces que salen de cada costilla del tronco
      const rootR = Math.min(r * 0.36, 0.85);
      for (let k = 0; k < nl; k++) {
        const a = (HP - ph + TAU * k) / nl + rr(-0.12, 0.12);
        if (door && Math.abs(angDiff(a, door.a)) < door.w + 0.55) continue;
        const dx = Math.cos(a), dz = -Math.sin(a), L = r * rr(2.9, 4.1), wg = rr(-0.5, 0.5) * r;
        const P = (d, up, s) => { const px = x + dx * d - dz * s, pz = z + dz * d + dx * s; return [px, gY(px, pz) + up, pz]; };
        const rp = door ? [P(r * 1.1, r * 0.5, 0), P(r * 1.4, r * 0.32, 0), P(r * 1.9, r * 0.12 + 0.1, wg * 0.25), P(L * 0.74, 0.08, wg), P(L, -0.45, wg * 1.5)]      // en el árbol hueco nacen en la pared, no en el centro
          : [P(r * 0.4, r * 0.85, 0), P(r * 1.05, r * 0.6, 0), P(r * 1.75, r * 0.2 + 0.1, wg * 0.25), P(L * 0.74, 0.08, wg), P(L, -0.45, wg * 1.5)];
        if (pd(rp[4][0], rp[4][2]) < HW + 0.5 || pd(rp[3][0], rp[3][2]) < HW + 0.25) continue;
        skin(BARK, rp, (t) => rootR * (door ? Math.min(1, 0.25 + t * 4) : 1) * Math.pow(1 - t, 1.1) + 0.06, { rings: q ? 7 : 5, radial: 5, uRep: 1, vRep: 0.3, col: (t, aa, px, py, pz, nx, ny) => barkCol(base, 0.62, smooth(0.1, 0.8, ny) * 0.7) });
      }
      // enredaderas que suben en espiral
      if (q > 1 || door) for (let v = 0; v < 2; v++) {
        const a1 = rnd() * TAU, turns = rr(0.7, 1.3) * (v ? -1 : 1), t0 = 0.05, t1 = rr(0.4, 0.58), n = 9, vp = [];
        for (let s = 0; s <= n; s++) { const a = a1 + turns * TAU * s / n; if (door && Math.abs(angDiff(a, door.a)) < door.w + 0.4 && lerp(t0, t1, s / n) < 0.34) { vp.length = 0; break; } vp.push(sk.surf(lerp(t0, t1, s / n), a, 0.02)); }
        if (vp.length) skin(BARK, vp, () => 0.1 + r * 0.03, { rings: 22, radial: 4, uRep: 1, vRep: 0.4, col: () => [0.2, 0.3, 0.2] });
      }
      if (!door) colliders.push({ x, z, r: r * 1.5 });
      AO.push({ x, z, r: r * 3.4 }); OCC.push({ c: sk.curve, x, z, r, y0, hh, prof, top: gy + h, hollow: !!door });
      return { sk, gy, y0, hh, prof };
    }

    for (const [x, z, r, h, q] of TREES) {
      const o = { q };
      if (q === 2) { const p = nearest(x, z); o.arch = [{ x: p.x + rr(-0.6, 0.6), z: p.z + rr(-0.6, 0.6), y: rr(7.7, 9.2) }]; }
      tree(x, z, r, h, o);
      if (pd(x, z) < HW + 1.55 * r + 0.1) console.warn('relojes: árbol muy cerca del camino', x, z);
    }
    // el árbol de la cueva de los espejos: el más grande, con el hueco hacia el camino
    const whoDoor = { a: WHO.th - HP, w: 0.44, h: 4.3, col: [0.1, 0.07, 0.13] };
    const whoT = tree(WHO.x, WHO.z, WHO.r, WHO.h, { q: 2, door: whoDoor, lean: [0.5, 0.4], flare: 0.7, limbs: 5, leaf: 3.2, lobes: 7, arch: [{ x: -56.2, z: -53.6, y: 8.8, t: 0.47 }] });
    // los dos árboles que abrazan el montículo de Live; uno tiende la rama de la que cuelga el gran reloj
    tree(LIVE_L[0], LIVE_L[1], LIVE_L[2], LIVE_L[3], { q: 2, lean: [1.4, 1], limbs: 3, leaf: 3, arch: [{ x: LIVE.x, z: LIVE.z + 0.5, y: 13.4, t: 0.62, over: 1.5, droop: 0.2, bare: true }] });
    tree(LIVE_R[0], LIVE_R[1], LIVE_R[2], LIVE_R[3], { q: 2, lean: [-1.2, 1], limbs: 3, leaf: 3, arch: [{ x: LIVE.x + 1, z: LIVE.z - 1, y: 12.6, t: 0.64, droop: 0.4, bare: true }] });

    // marco de raíces alrededor del hueco de la cueva, y sus paredes
    (() => {
      const { sk, gy, y0, hh } = whoT, d = whoDoor;
      for (const s of [-1, 1]) {
        const pts = []; for (const k of [-0.1, 0.22, 0.5, 0.76, 0.94, 1.03]) pts.push(sk.surf(clamp((gy + k * d.h - y0) / hh, 0, 1), d.a + s * d.w * 1.1 * Math.sqrt(Math.max(0.02, 1 - k * Math.abs(k))), 0.1));
        skin(BARK, pts, (t) => 0.4 - 0.16 * t, { rings: 14, radial: 6, uRep: 1, vRep: 0.3, col: (t, a, x, y, z, nx, ny) => barkCol(BASES[0], 0.6, smooth(0.2, 0.8, ny) * 0.6) });
      }
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; if (Math.abs(angDiff(a, d.a)) < d.w + 0.06) continue; colliders.push({ x: WHO.x + Math.cos(a) * 4.4, z: WHO.z - Math.sin(a) * 4.4, r: 0.85 }); }
    })();

    // ------------------------------------------------------------ Live: montículo de raíces, escenario, telón rojo
    await api.respiro();
    const liveDoorA = LIVE.yaw - HP, liveW = 0.6, liveHk = 3.3 / LIVE.H;
    const domeR = (k, a) => LIVE.R * Math.sqrt(Math.max(1e-4, 1 - k * k)) * (1 + 0.05 * Math.sin(7 * a + 1) + 0.035 * Math.sin(12 * a + 4));
    const domeP = (k, a, f, lift = 0) => { const r = domeR(k, a) * f; return [LIVE.x + Math.cos(a) * r, liveGy + k * LIVE.H * (f < 1 ? Math.min(1, f + 0.03) : 1) + lift, LIVE.z - Math.sin(a) * r]; };
    const inLiveDoor = (k, a, pad = 0) => k < liveHk + pad && Math.abs(angDiff(a, liveDoorA)) < liveW * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, k) / (liveHk + pad), 2))) + pad;
    (() => {
      const H = LIVE.H, radial = 44, angles = [];
      for (let j = 0; j <= radial; j++) { const u = j / radial * 2 - 1; angles.push(liveDoorA + Math.PI * Math.sign(u) * Math.pow(Math.abs(u), 1.35)); }
      skin(BARK, [[LIVE.x, liveGy - 0.5, LIVE.z], [LIVE.x, liveGy + H * 0.5, LIVE.z], [LIVE.x, liveGy + H, LIVE.z]], (t, a, y) => domeR(clamp((y - liveGy) / H, 0, 1), a), {
        rings: 18, radial, angles, tFn: (u) => (H * Math.sin(-0.09 + (HP + 0.09) * u) + 0.5) / (H + 0.5), uRep: 8, vRep: 0.2,
        col: (t, a, x, y, z, nx, ny) => { const n = vnoise(x * 0.7 + 9, z * 0.7 + y), m = clamp(smooth(0.25, 0.85, ny) * (0.3 + 0.6 * n), 0, 0.85); return barkCol([0.44, 0.37, 0.31], 0.5 + 0.5 * n, m); },
        hole: (t, a, y) => inLiveDoor((y - liveGy) / H, a), inner: { B: DARK, k: 0.93, yCap: 1e9, col: [0.62, 0.42, 0.24] } });
      // raíces tejidas por encima
      for (let i = 0; i < 15; i++) {
        const a0 = i / 15 * TAU + rr(-0.2, 0.2), sw = rr(0.5, 1.3) * (i % 2 ? 1 : -1), pts = []; let bad = false;
        for (const s of [0, 0.18, 0.38, 0.58, 0.78, 0.95]) { const k = 0.97 * (1 - s), a = a0 + sw * s; if (inLiveDoor(k, a, 0.14)) bad = true; pts.push(domeP(k, a, 1.015, 0.04)); }
        if (bad) continue;
        const ae = a0 + sw * 1.08, re = LIVE.R + rr(1.2, 2.4); pts.push([LIVE.x + Math.cos(ae) * re, gY(LIVE.x + Math.cos(ae) * re, LIVE.z - Math.sin(ae) * re) - 0.35, LIVE.z - Math.sin(ae) * re]);
        const fat = rr(0.2, 0.34);
        skin(BARK, pts, (t) => 0.14 + fat * Math.sin(Math.min(1, t * 1.15) * Math.PI) * (0.6 + 0.4 * t), { rings: 16, radial: 5, uRep: 1, vRep: 0.3, col: (t, a, x, y, z, nx, ny) => barkCol(BASES[i % 4], 0.8, smooth(0.3, 0.9, ny) * 0.5) });
      }
      // marco del arco
      for (const s of [-1, 1]) {
        const pts = []; for (const kk of [-0.03, 0.2, 0.45, 0.7, 0.9, 1.0, 1.03]) { const k = kk * liveHk, a = liveDoorA + s * liveW * 1.07 * Math.sqrt(Math.max(0.015, 1 - kk * kk)); pts.push(domeP(Math.max(-0.02, k), a, 1.01, kk < 0 ? -0.3 : 0.05)); }
        skin(BARK, pts, (t) => 0.42 - 0.15 * t, { rings: 14, radial: 6, uRep: 1, vRep: 0.3, col: (t, a, x, y, z, nx, ny) => barkCol(BASES[2], 0.75, smooth(0.25, 0.85, ny) * 0.55) });
      }
      for (let i = 0; i < 9; i++) { const a = rr(0, TAU), k = rr(0.7, 0.97), p = domeP(k, a, 1.05); if (!inLiveDoor(k, a, 0.25)) bush(p[0], p[1] + 0.2, p[2], rr(0.9, 1.5), 0.5); }
      // paredes: el conejo solo entra por el arco, y atrás lo frena el telón de fondo
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, da = Math.abs(angDiff(a, liveDoorA)), rc = da > 1.3 ? 4.25 : LIVE.R - 0.35; if (da < liveW - 0.08) continue; colliders.push({ x: LIVE.x + Math.cos(a) * rc, z: LIVE.z - Math.sin(a) * rc, r: 0.72 }); }
      AO.push({ x: LIVE.x, z: LIVE.z, r: LIVE.R + 3 });
    })();
    // escenario y telones
    const CURT = Buf(), BACKC = Buf();
    function drape(B, top, bot, nrm, cols, rows, pleats, depth) {
      const G = new Float32Array((cols + 1) * (rows + 1) * 3), fold = [];
      for (let j = 0; j <= cols; j++) {
        const u = j / cols, f = Math.sin(u * pleats * TAU), a = top(u), b = bot(u), n = nrm(u); fold.push(f);
        for (let i = 0; i <= rows; i++) { const v = i / rows, k = (i * (cols + 1) + j) * 3, d = depth * f * (0.35 + 0.65 * v); G[k] = lerp(a[0], b[0], v) + n[0] * d; G[k + 1] = lerp(a[1], b[1], v); G[k + 2] = lerp(a[2], b[2], v) + n[1] * d; }
      }
      grid(B, G, cols + 1, rows + 1, false, { dark: true, col: (i, j) => { const s = (0.3 + 0.7 * (0.5 + 0.5 * fold[j])) * lerp(0.78, 1, i / rows); return [0.74 * s, 0.075 * s, 0.1 * s]; } });
    }
    (() => {
      const y0 = liveGy, yS = y0 + 0.3, st = add(scene, new T.CylinderGeometry(4.3, 4.3, 0.5, 36), lam(0xa37650, { map: tex.wood }), LIVE.x, yS - 0.25, LIVE.z);
      st.rotation.y = LIVE.yaw; platforms.push({ x: LIVE.x, z: LIVE.z, r: 4.25, top: yS });
      const dirOf = (phi) => [Math.sin(LIVE.yaw + phi), Math.cos(LIVE.yaw + phi)];
      // telón de fondo: solo se ve de frente, así no tapa al conejo si la cámara queda detrás
      drape(BACKC, (u) => { const d = dirOf(Math.PI + lerp(-1.9, 1.9, u)); return [LIVE.x + d[0] * 3.8, y0 + 3.15, LIVE.z + d[1] * 3.8]; }, (u) => { const d = dirOf(Math.PI + lerp(-1.9, 1.9, u)); return [LIVE.x + d[0] * 3.8, yS, LIVE.z + d[1] * 3.8]; },
        (u) => { const d = dirOf(Math.PI + lerp(-1.9, 1.9, u)); return [-d[0], -d[1]]; }, 132, 5, 33, 0.11);
      // cenefa de ondas sobre la boca del escenario (borde de abajo parejo: la cámara pasa por debajo) y caídas recogidas a los lados
      const edge = (da, f, drop) => { const k = liveHk * Math.sqrt(Math.max(0, 1 - Math.pow(da / liveW, 2))), p = domeP(Math.max(0.07, k * 0.97), liveDoorA + da, f); return [p[0], Math.max(yS, p[1] - drop), p[2]]; };
      const inward = (da) => { const a = liveDoorA + da; return [-Math.cos(a), Math.sin(a)]; };
      drape(CURT, (u) => edge(lerp(-liveW, liveW, u) * 0.97, 0.885, 0), (u) => { const p = edge(lerp(-liveW, liveW, u) * 0.97, 0.87, 0.14); p[1] = Math.max(yS, Math.min(p[1], y0 + 2.64 - 0.26 * Math.abs(Math.sin(u * Math.PI * 5)))); return p; }, (u) => inward(lerp(-liveW, liveW, u)), 80, 3, 20, 0.06);
      for (const s of [-1, 1]) drape(CURT, (u) => edge(s * liveW * lerp(0.6, 0.985, u), 0.875, 0.25), (u) => { const p = edge(s * liveW * lerp(0.86, 0.985, u), 0.875, 0); return [p[0], yS, p[2]]; }, (u) => inward(s * liveW * lerp(0.7, 0.98, u)), 30, 6, 6, 0.09);
      add(scene, toGeo(CURT), lam(0xffffff, { vertexColors: true, side: T.DoubleSide, emissive: 0x2a0407 }));
      add(scene, toGeo(BACKC), lam(0xffffff, { vertexColors: true, emissive: 0x2a0407 }));
      // candilejas al borde del escenario
      const bulbs = Inst(new T.SphereGeometry(0.09, 8, 6), basic(0xffe6a0), 12);
      for (let i = 0; i < 9; i++) { const d = dirOf((i - 4) * 0.115); bulbs.add(mat4(LIVE.x + d[0] * 4.12, yS + 0.06, LIVE.z + d[1] * 4.12, 1, 1, 1), undefined, 0); }
      noShadow(bulbs.done());
      const pl = new T.PointLight(0xffb040, 1.4, 18); pl.position.set(LIVE.x + liveDir[0] * 1.2, y0 + 2.9, LIVE.z + liveDir[1] * 1.2); scene.add(pl); LIVE.light = pl;
      LIVE.glow = noShadow(glow(scene, 0xffb347, 10, LIVE.x + liveDir[0] * 4.2, y0 + 1.7, LIVE.z + liveDir[1] * 4.2, 0.42));
    })();

    // ------------------------------------------------------------ madriguera (antes del suelo, para pintarle su sombra)
    api.burrow(BUR.x, BUR.z, BUR.yaw, 'relojesMadriguera', 'hongosMadriguera', 'El bosque de hongos');
    AO.push({ x: BUR.x - Math.sin(BUR.yaw) * 0.8, z: BUR.z - Math.cos(BUR.yaw) * 0.8, r: 3.8 }, { x: CLOCK.x, z: CLOCK.z, r: 4.4 });

    add(scene, toGeo(BARK), lit(lam(0xffffff, { map: tex.bark, vertexColors: true })));
    add(scene, toGeo(DARK), lam(0xffffff, { vertexColors: true, side: T.BackSide }));

    // ------------------------------------------------------------ suelo de musgo (tapa el pasto del motor) y falda lejana
    await api.respiro();
    const mossTex = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#a2a2a2'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { const v = 120 + (rnd() * 90 | 0); g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.35)'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 5 + rnd() * 14, 0, 7); g.fill(); }
      for (let i = 0; i < 1500; i++) { const v = 105 + (rnd() * 140 | 0); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 3); }
    });
    (() => {
      const nx = Math.round(OX1 - OX0), nz = Math.round(OZ1 - OZ0), geo = new T.PlaneGeometry(OX1 - OX0, OZ1 - OZ0, nx, nz); geo.rotateX(-HP); geo.translate((OX0 + OX1) / 2, 0, (OZ0 + OZ1) / 2);
      const p = geo.attributes.position, col = new Float32Array(p.count * 3), bk = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), y = gY(x, z); p.setY(i, y);
        const n = vnoise(x * 0.16 + 5, z * 0.16 + 2), n2 = vnoise(x * 0.55 + 11, z * 0.55), dap = smooth(0.56, 0.8, vnoise(x * 0.09 + 40, z * 0.09 + 13));
        const r = lerp(0.2, 0.3, n) + dap * 0.12, g = lerp(0.44, 0.6, n) + dap * 0.16, b = lerp(0.36, 0.44, n) - dap * 0.06; let ao = 0.86 + 0.2 * n2;
        for (const o of AO) { const d = Math.hypot(x - o.x, z - o.z); if (d < o.r) ao = Math.min(ao, lerp(0.42, 1, d / o.r)); }
        ao *= 1 - 0.22 * smooth(3.6, 2.1, pd(x, z));
        col[i * 3] = r * ao; col[i * 3 + 1] = g * ao; col[i * 3 + 2] = b * ao;
        _L[0] = _L[1] = _L[2] = 0; lightAt(x, y, z, 0, 1, 0, _L, false); bk[i * 3] = _L[0]; bk[i * 3 + 1] = _L[1]; bk[i * 3 + 2] = _L[2];
      }
      geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setAttribute('bake', new T.BufferAttribute(bk, 3)); geo.computeVertexNormals();
      add(scene, api.tile(geo, 14, 15), lit(lam(0xffffff, { vertexColors: true, map: mossTex })));
      const far = lam(0x1c4a40, { map: mossTex });
      for (const [x0, x1, z0, z1] of [[-140, OX0, -135, -5], [OX0, -27, -135, OZ0], [OX0, -64, OZ1, -5]]) { const m = add(scene, api.tile(new T.PlaneGeometry(x1 - x0, z1 - z0), (x1 - x0) / 4, (z1 - z0) / 4), far, (x0 + x1) / 2, 0.03, (z0 + z1) / 2); m.rotation.x = -HP; }
    })();

    // ------------------------------------------------------------ camino de cuadros rosa y negro con bordillo de piedra
    await api.respiro();
    const checkTex = canvasTex(128, 128, (g) => {
      const cell = (x, y, a, b) => { const gr = g.createLinearGradient(x, y, x + 64, y + 64); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(x, y, 64, 64); };
      cell(0, 0, '#f6a6e2', '#dc74c4'); cell(64, 64, '#f2a0dc', '#d86cbe'); cell(64, 0, '#1d1524', '#100b17'); cell(0, 64, '#1b1322', '#120c19');
      g.lineWidth = 1;
      for (let i = 0; i < 14; i++) { g.strokeStyle = i % 2 ? 'rgba(255,225,250,.28)' : 'rgba(120,40,110,.25)'; g.beginPath(); let x = rnd() * 128, y = rnd() * 128; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rr(-16, 16); y += rr(6, 18); g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = 'rgba(14,8,18,.7)'; g.lineWidth = 2.5; for (const v of [0, 64, 128]) { g.beginPath(); g.moveTo(v, 0); g.lineTo(v, 128); g.stroke(); g.beginPath(); g.moveTo(0, v); g.lineTo(128, v); g.stroke(); }
    });
    (() => {
      const B = Buf(), A = [-1, -0.5, 0, 0.5, 1];
      const ribbon = (S, lift) => {
        const b0 = B.pos.length / 3;
        S.forEach((p, i) => {
          for (const a of A) { const x = p.x + p.tz * a * HW, z = p.z - p.tx * a * HW, y = gY(x, z) + lift, e = Math.abs(a) === 1 ? 0.78 : 1; B.pos.push(x, y, z); B.nor.push(0, 1, 0); B.col.push(e, e, e); B.uv.push((a * 0.5 + 0.5) * 2, p.s / 2); _L[0] = _L[1] = _L[2] = 0; lightAt(x, y, z, 0, 1, 0, _L, false); B.bk.push(_L[0] * 0.8, _L[1] * 0.8, _L[2] * 0.8); }
          if (i < S.length - 1) for (let j = 0; j < 4; j++) { const k = b0 + i * 5 + j; B.idx.push(k, k + 5, k + 1, k + 1, k + 5, k + 6); }
        });
      };
      ribbon(LEFT, 0.055); ribbon(MAIN, 0.07);
      add(scene, toGeo(B), lit(lam(0xffffff, { map: checkTex, vertexColors: true, emissive: 0xffffff, emissiveMap: checkTex, emissiveIntensity: 0.26, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
      const cob = Inst(new T.IcosahedronGeometry(1, 0), lit(lam(0xffffff, { map: tex.rock })), 300, false);
      const edge = (S, other) => { for (let i = 0; i < S.length; i++) for (const s of [-1, 1]) { const p = S[i], x = p.x + p.tz * s * (HW + 0.13) + rr(-0.04, 0.04), z = p.z - p.tx * s * (HW + 0.13) + rr(-0.04, 0.04); if (dTo(other, x, z) < HW + 0.05 || x > -24.4) continue;
        cob.add(mat4(x, gY(x, z) + 0.06, z, rr(0.17, 0.27), rr(0.1, 0.16), rr(0.17, 0.27), rnd(), rnd() * 6, rnd()), pick([0x7f8f8c, 0x6d7d7c, 0x93a09a, 0x5c6c6e]), 0.55); } };
      edge(MAIN, LEFT); edge(LEFT, MAIN); cob.done();
    })();

    // ------------------------------------------------------------ relojes, faroles y uvas: piezas y vaivén
    await api.respiro();
    const faceTex = canvasTex(256, 256, (g, w) => {
      const c = w / 2, gr = g.createRadialGradient(c, c * 0.9, 10, c, c, c);
      gr.addColorStop(0, '#fbf0d4'); gr.addColorStop(0.7, '#f0dfb6'); gr.addColorStop(1, '#c9a972'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 240; i++) { g.fillStyle = 'rgba(120,90,50,' + (0.03 + rnd() * 0.07).toFixed(3) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * w, 1 + rnd() * 5, 0, 7); g.fill(); }
      g.strokeStyle = '#3a2817'; g.lineWidth = 2; g.beginPath(); g.arc(c, c, c * 0.93, 0, 7); g.stroke(); g.beginPath(); g.arc(c, c, c * 0.85, 0, 7); g.stroke();
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; g.lineWidth = i % 5 ? 1 : 2.5; g.beginPath(); g.moveTo(c + Math.sin(a) * c * 0.85, c - Math.cos(a) * c * 0.85); g.lineTo(c + Math.sin(a) * c * 0.93, c - Math.cos(a) * c * 0.93); g.stroke(); }
      g.fillStyle = '#2a1a10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 28px Georgia, "Times New Roman", serif';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((s, i) => { const a = i / 12 * TAU; g.save(); g.translate(c + Math.sin(a) * c * 0.67, c - Math.cos(a) * c * 0.67); g.rotate(a); g.fillText(s, 0, 0); g.restore(); });
      g.beginPath(); g.arc(c, c, 6, 0, 7); g.fill();
    }, false);
    const flameTex = canvasTex(64, 96, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h * 0.52, 2, w / 2, h * 0.52, h * 0.62); gr.addColorStop(0, '#fff0b8'); gr.addColorStop(0.3, '#ffbf55'); gr.addColorStop(1, '#a04a0c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f3e2b8'; g.fillRect(w / 2 - 5, h * 0.62, 10, h * 0.3); g.fillStyle = '#fffbe0'; g.beginPath(); g.ellipse(w / 2, h * 0.5, 5.5, 12, 0, 0, 7); g.fill();
    }, false);
    function merge(parts, glowOf) {
      const pos = [], nor = [], uv = [], col = []; let hasCol = false;
      for (const [g0, m, c] of parts) {
        const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; if (c) hasCol = true;
        for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); const cc = c || [1, 1, 1]; col.push(cc[0], cc[1], cc[2]); }
      }
      const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      if (hasCol) out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      if (glowOf) { const bk = []; for (let i = 0; i < col.length; i += 3) { const k = glowOf(col[i], col[i + 1], col[i + 2]); bk.push(k, k, k); } out.setAttribute('bake', new T.Float32BufferAttribute(bk, 3)); }
      return out;
    }
    const watchGeo = merge([[new T.TorusGeometry(1, 0.11, 6, 28)], [new T.CylinderGeometry(0.1, 0.14, 0.24, 8), M(0, 1.14, 0)], [new T.CylinderGeometry(0.17, 0.17, 0.12, 10), M(0, 1.3, 0)], [new T.TorusGeometry(0.2, 0.042, 5, 12), M(0, 1.5, 0)]]);
    const faceGeo = merge([[new T.CircleGeometry(0.95, 28), M(0, 0, 0.05)], [new T.CircleGeometry(0.95, 28), M(0, 0, -0.05, 1, 1, 1, 0, Math.PI, 0)]]);
    const handGeo = new T.BoxGeometry(1, 1, 0.02); handGeo.translate(0, 0.38, 0);
    const chainGeo = new T.CylinderGeometry(0.016, 0.016, 1, 5); chainGeo.translate(0, -0.5, 0);
    const lampGeo = merge([[new T.TorusGeometry(0.07, 0.018, 5, 10), M(0, -0.07, 0)], [new T.ConeGeometry(0.34, 0.27, 4), M(0, -0.28, 0, 1, 1, 1, 0, Math.PI / 4, 0)], [new T.BoxGeometry(0.5, 0.035, 0.5), M(0, -0.43, 0)],
      [new T.BoxGeometry(0.04, 0.56, 0.04), M(0.21, -0.72, 0.21)], [new T.BoxGeometry(0.04, 0.56, 0.04), M(-0.21, -0.72, 0.21)], [new T.BoxGeometry(0.04, 0.56, 0.04), M(0.21, -0.72, -0.21)], [new T.BoxGeometry(0.04, 0.56, 0.04), M(-0.21, -0.72, -0.21)],
      [new T.BoxGeometry(0.46, 0.045, 0.46), M(0, -1.01, 0)], [new T.SphereGeometry(0.06, 6, 5), M(0, -1.07, 0)]]);
    const glassGeo = new T.BoxGeometry(0.38, 0.54, 0.38); glassGeo.translate(0, -0.72, 0);
    const grapeGeo = (() => {
      const parts = [[new T.CylinderGeometry(0.02, 0.02, 0.34, 4), M(0, -0.17, 0), [0.3, 0.34, 0.16]]], s = new T.SphereGeometry(0.135, 6, 4);
      for (const [a, tz] of [[0.6, 0.5], [3.4, -0.4]]) parts.push([new T.SphereGeometry(1, 6, 3), M(Math.cos(a) * 0.2, -0.3, Math.sin(a) * 0.2, 0.3, 0.03, 0.2, 0, -a, tz), [0.22, 0.52, 0.28]]);
      [[5, 0.21, -0.45], [4, 0.17, -0.65], [3, 0.12, -0.83], [1, 0, -0.5], [1, 0, -0.72], [2, 0.07, -0.99], [1, 0, -1.12]].forEach(([n, rad, y], row) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + row, v = rr(0.85, 1.15); parts.push([s, M(Math.cos(a) * rad, y + rr(-0.03, 0.03), Math.sin(a) * rad), [0.56 * v, 0.24 * v, 0.9 * v]]); } });
      return merge(parts, (r, g, b) => (b > 0.6 ? 0.34 : 0));       // solo las uvas brillan un poco; las hojas no
    })();
    // reloj gigante medio enterrado en el claro: se puede subir a él
    const clockGy = gY(CLOCK.x, CLOCK.z);
    HANG.push({ kind: 'watch', fixed: new T.Matrix4().compose(V3(CLOCK.x, clockGy + 0.42, CLOCK.z), new T.Quaternion().setFromEuler(new T.Euler(-HP + 0.1, 0.9, 0.05, 'YXZ')), V3(CLOCK.s, CLOCK.s, CLOCK.s)), rate: 0.2, t0: 1 });
    platforms.push({ x: CLOCK.x, z: CLOCK.z, r: CLOCK.s * 0.88, top: clockGy + 0.58 }); colliders.push({ x: CLOCK.x, z: CLOCK.z, r: CLOCK.s * 0.72, top: clockGy + 0.58 });

    const inst = (geo, mat, n) => { const im = new T.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(im); return im; };
    const nW = HANG.filter((h) => h.kind === 'watch').length, lamps = HANG.filter((h) => h.kind === 'lamp'), nG = HANG.filter((h) => h.kind === 'grape').length;
    const iBody = inst(watchGeo, lam(0xffffff, { emissive: 0x2c1707 }), nW), iFace = inst(faceGeo, lam(0xffffff, { map: faceTex, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: 0.5 }), nW), iHand = inst(handGeo, basic(0x1c120c), nW * 4);
    const iChain = inst(chainGeo, lam(0x8a6a3c, { emissive: 0x1c1206 }), HANG.length), iLamp = inst(lampGeo, lam(0x23232a), lamps.length), iGlass = noShadow(inst(glassGeo, basic(0xffffff, { map: flameTex }), lamps.length));
    const iGrape = inst(grapeGeo, lit(lam(0xffffff, { vertexColors: true })), Math.max(1, nG));
    const _col = new T.Color(); let cw = 0, cl = 0, cg = 0;
    HANG.forEach((h, i) => {
      h.i = i;
      if (h.kind === 'watch') { h.k = cw++; iBody.setColorAt(h.k, _col.set(pick([0xb07a3c, 0xa8703a, 0xc08a48, 0x9a6a36]))); }
      if (h.kind === 'lamp') { h.k = cl++; h.glow = noShadow(glow(scene, 0xffa040, 3.4 * h.s, h.x, 4, h.z, 0.5)); }
      if (h.kind === 'grape') h.k = cg++;
      if (h.fixed) return;
      const drop = h.kind === 'watch' ? 1.7 * h.s : h.kind === 'lamp' ? 0.55 * h.s : 0.6 * h.s;
      h.yTop = gY(h.x, h.z) + h.top; h.len = h.top - h.yc - drop; h.cy = h.yTop - h.top + h.yc; h.wr = wide(h.kind, h.s);
      leaf(h.x + rr(-0.6, 0.6), h.yTop + 0.9, h.z + rr(-0.6, 0.6), rr(2.2, 3), 0.55);      // el follaje del que cuelga
    });
    iBody.instanceColor.needsUpdate = true;
    const mB = new T.Matrix4(), mX = new T.Matrix4(), mH = new T.Matrix4(), mT = new T.Matrix4(), mR = new T.Matrix4(), mS = new T.Matrix4(), mF = new T.Matrix4().makeRotationY(Math.PI), eu = new T.Euler(), qt = new T.Quaternion(), v1 = V3(), one = V3(1, 1, 1), zero = new T.Matrix4().makeScale(0, 0, 0);
    function swing(t, cx = 1e6, cy = 0, cz = 1e6) {
      for (const h of HANG) {
        let f = 1;
        if (h.fixed) { mX.copy(h.fixed); iChain.setMatrixAt(h.i, zero); }
        else {
          f = smooth(1.2, 3.2, Math.hypot(h.x - cx, h.cy - cy, h.z - cz) - h.wr);       // lo que queda pegado a la cámara se encoge para no taparla
          eu.set(h.amp * 0.7 * Math.sin(t * h.sp * 0.83 + h.ph * 1.7), h.yaw, h.amp * Math.sin(t * h.sp + h.ph), 'YXZ'); qt.setFromEuler(eu); mB.compose(v1.set(h.x, h.yTop, h.z), qt, one);
          const ck = (h.kind === 'watch' ? Math.max(1, h.s * 1.3) : 0.8) * f; iChain.setMatrixAt(h.i, mX.copy(mB).multiply(mS.makeScale(ck, h.len, ck)));
          mX.copy(mB).multiply(mT.makeTranslation(0, -h.len - (h.kind === 'watch' ? 1.7 * h.s : 0), 0)).multiply(mS.makeScale(h.s * f, h.s * f, h.s * f));
        }
        if (h.kind === 'watch') {
          iBody.setMatrixAt(h.k, mX); iFace.setMatrixAt(h.k, mX);
          const ah = h.t0 + t * h.rate * 0.12, am = ah * 12;
          for (let f = 0; f < 2; f++) {
            mH.copy(mX); if (f) mH.multiply(mF);
            iHand.setMatrixAt(h.k * 4 + f * 2, mB.copy(mH).multiply(mT.makeTranslation(0, 0, 0.075)).multiply(mR.makeRotationZ(-ah)).multiply(mS.makeScale(0.085, 0.56, 1)));
            iHand.setMatrixAt(h.k * 4 + f * 2 + 1, mB.copy(mH).multiply(mT.makeTranslation(0, 0, 0.1)).multiply(mR.makeRotationZ(-am)).multiply(mS.makeScale(0.055, 0.86, 1)));
          }
        } else if (h.kind === 'lamp') { iLamp.setMatrixAt(h.k, mX); iGlass.setMatrixAt(h.k, mX); h.glow.position.copy(v1.set(0, -0.72, 0).applyMatrix4(mX)); h.glow.scale.setScalar(3.4 * h.s * f); }
        else iGrape.setMatrixAt(h.k, mX);
      }
      for (const im of [iBody, iFace, iHand, iChain, iLamp, iGlass, iGrape]) im.instanceMatrix.needsUpdate = true;
    }
    swing(0);

    // ------------------------------------------------------------ la cueva de los espejos, por dentro
    await api.respiro();
    const whoG = new T.Group(); whoG.position.set(WHO.x, whoGy, WHO.z); whoG.rotation.y = WHO.th; scene.add(whoG);
    const eyes = new T.Group(); eyes.position.set(0, 1.75, 1); whoG.add(eyes);
    const eyeMat = basic(0xf6dcff, { transparent: true }), eyeGlow = [];
    for (const s of [-1, 1]) { const e = add(eyes, api.sphGeo, eyeMat, s * 0.46, 0, 0); e.scale.set(0.4, 0.14, 0.05); e.rotation.z = s * 0.36; noShadow(e); eyeGlow.push(noShadow(glow(eyes, 0xb026ff, 1.9, s * 0.46, 0, 0.1, 0.8))); }
    const mirrorTex = canvasTex(128, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a1a5a'); gr.addColorStop(0.45, '#3d6f9a'); gr.addColorStop(0.75, '#7a4fd0'); gr.addColorStop(1, '#e9baff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const v = g.createRadialGradient(w / 2, h * 0.55, 8, w / 2, h * 0.55, h * 0.6); v.addColorStop(0, 'rgba(230,210,255,.55)'); v.addColorStop(1, 'rgba(20,8,40,.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) { g.fillStyle = 'rgba(255,255,255,' + rr(0.25, 0.9).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, rr(0.6, 1.8), 0, 7); g.fill(); }
    }, false);
    const glassMat = basic(0xffffff, { map: mirrorTex });
    (() => {
      const mz = -2.1, ms = 1.25, gold = lam(0xd9a63c, { emissive: 0x3a2206 });
      const frame = add(whoG, merge([[new T.BoxGeometry(0.15, 2.05, 0.15), M(0.66, 1.3, 0)], [new T.BoxGeometry(0.15, 2.05, 0.15), M(-0.66, 1.3, 0)], [new T.BoxGeometry(1.5, 0.16, 0.18), M(0, 0.3, 0)], [new T.TorusGeometry(0.66, 0.085, 6, 18, Math.PI), M(0, 2.3, 0)],
        [new T.SphereGeometry(0.14, 8, 6), M(0, 3.1, 0)], [new T.SphereGeometry(0.09, 8, 6), M(0.66, 2.36, 0)], [new T.SphereGeometry(0.09, 8, 6), M(-0.66, 2.36, 0)], [new T.TorusGeometry(0.16, 0.035, 5, 10), M(0.28, 2.98, 0)], [new T.TorusGeometry(0.16, 0.035, 5, 10), M(-0.28, 2.98, 0)],
        [new T.SphereGeometry(0.1, 8, 6), M(0.72, 0.3, 0)], [new T.SphereGeometry(0.1, 8, 6), M(-0.72, 0.3, 0)]]), gold, 0, 0.12, mz);
      frame.scale.setScalar(ms);
      const sh = new T.Shape(); sh.moveTo(-0.6, 0.36); sh.lineTo(0.6, 0.36); sh.lineTo(0.6, 2.3); sh.absarc(0, 2.3, 0.6, 0, Math.PI, false); sh.lineTo(-0.6, 0.36);
      const gg = new T.ShapeGeometry(sh, 10), uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 0.6) / 1.2, (uv.getY(i) - 0.36) / 2.54);
      noShadow(add(whoG, gg, glassMat, 0, 0.12, mz + 0.03)).scale.setScalar(ms);
      add(whoG, new T.CylinderGeometry(1.25, 1.5, 0.3, 10), lam(0x6c6474, { map: tex.rock }), 0, 0.12, mz);
      WHO.halo = noShadow(glow(whoG, 0xb026ff, 7.5, 0, 2, mz + 0.6, 0.5));
      const pl = new T.PointLight(0xb45cff, 1, 15); pl.position.set(0, 2.5, 0.2); whoG.add(pl); WHO.light = pl;
      // cristales morados y velas, dentro y a la entrada
      const cry = Inst(new T.ConeGeometry(0.5, 1, 5), lam(0xc79aff, { emissive: 0x5a1aa8 }), 60), wax = Inst(new T.CylinderGeometry(0.5, 0.56, 1, 6), lam(0xf3e6c8, { emissive: 0x4a3a20 }), 24), fl = Inst(new T.SphereGeometry(0.5, 6, 5), basic(0xffe9a0), 24);
      const crystal = (lx, lz, s) => { const [x, z] = w2(lx, lz), y = gY(x, z); for (let i = 0; i < 3; i++) { const h = s * rr(0.5, 1.1); cry.add(mat4(x + rr(-0.2, 0.2) * s, y + h * 0.4, z + rr(-0.2, 0.2) * s, s * rr(0.2, 0.34), h, s * rr(0.2, 0.34), rr(-0.3, 0.3), rnd() * 6, rr(-0.3, 0.3)), pick([0xffffff, 0xe0c0ff, 0xc9a0ff]), 0); } };
      const candle = (lx, lz, h) => { const [x, z] = w2(lx, lz), y = gY(x, z); wax.add(mat4(x, y + h / 2, z, 0.11, h, 0.11), undefined, 0); fl.add(mat4(x, y + h + 0.07, z, 0.08, 0.15, 0.08), undefined, 0); };
      [[-1.6, -1.7, 1], [1.65, -1.6, 0.9], [-2.3, -0.4, 0.7], [2.35, -0.2, 0.8], [-2.9, 5.5, 0.8], [2.95, 5.4, 0.9], [-3.5, 6.5, 0.6], [3.6, 6.7, 0.55]].forEach(([x, z, s]) => crystal(x, z, s));
      [[-1.2, -1.2, 0.5], [1.25, -1.25, 0.38], [-1.9, 0.3, 0.3], [1.95, 0.45, 0.44], [-0.85, -1, 0.26], [0.8, -0.95, 0.3], [-2.5, 5.9, 0.34], [2.55, 5.95, 0.3]].forEach(([x, z, h]) => candle(x, z, h));
      cry.done(); wax.done(); noShadow(fl.done());
      const [bx, bz] = w2(0, mz); colliders.push({ x: bx, z: bz, r: 1.15 });
    })();

    // ------------------------------------------------------------ hongos de luz, flores, piedras, maleza del borde
    await api.respiro();
    const shStem = Inst(new T.CylinderGeometry(0.75, 1, 1, 6), lam(0xbfe9df, { emissive: 0x16403c }), 90), shCap = Inst(new T.SphereGeometry(1, 9, 4, 0, TAU, 0, HP), lam(0x9ffff0, { emissive: 0x1f9c8c }), 90);
    const shGill = Inst(new T.CircleGeometry(1, 9), basic(0xd8fff6), 90);
    function shroom(x, z, top, Rc, solid) {
      const y = gY(x, z), ch = Rc * 0.45, sh = top - ch;
      shStem.add(mat4(x, y + sh / 2 - 0.05, z, Rc * 0.2, sh + 0.1, Rc * 0.2), undefined, 0); shCap.add(mat4(x, y + sh, z, Rc, ch, Rc), pick([0xffffff, 0xd0fff4, 0xb8f4ff]), 0); shGill.add(mat4(x, y + sh - 0.01, z, Rc * 0.97, Rc * 0.97, 1, HP, 0, 0), undefined, 0);
      if (solid) { platforms.push({ x, z, r: Rc * 0.95, top: y + top }); colliders.push({ x, z, r: Rc * 0.8, top: y + top }); noShadow(glow(scene, 0x5ff5e0, Rc * 3.4, x, y + sh - 0.1, z, 0.3)); }
    }
    for (const [x, z, top, Rc] of STEPS) shroom(x, z, top, Rc, true);
    const free = (x, z, m = 0) => { if (pd(x, z) < HW + 0.5 + m) return false; for (const t of TRUNKS) if (Math.hypot(x - t[0], z - t[1]) < t[2] * 1.6 + m) return false; if (Math.hypot(x - LIVE.x, z - LIVE.z) < LIVE.R + 0.6 + m || Math.hypot(x - CLOCK.x, z - CLOCK.z) < 3 + m || Math.hypot(x - BUR.x, z - BUR.z) < 3.4 + m) return false; return true; };
    for (let i = 0; i < 26; i++) {       // racimos de hongos chicos al pie de los árboles
      const t = pick(TREES), a = rnd() * TAU, d = t[2] * rr(1.9, 2.8), cx = t[0] + Math.cos(a) * d, cz = t[1] + Math.sin(a) * d;
      if (pd(cx, cz) < HW + 0.6 || cx > -29 || cx < -68 || cz > -40 || cz < -86) continue;
      for (let k = 0; k < 3; k++) shroom(cx + rr(-0.4, 0.4), cz + rr(-0.4, 0.4), rr(0.22, 0.5), rr(0.13, 0.26), false);
    }
    shStem.done(); shCap.done(); noShadow(shGill.done());
    const tuftGeo = (() => {
      const pos = [], col = [], nor = [];
      for (let b = 0; b < 5; b++) { const a = b / 5 * TAU + 0.3, ca = Math.cos(a), sa = Math.sin(a), w = 0.05, h = 0.4 + 0.15 * (b % 3), o = 0.06, l = 0.17; pos.push(ca * o - sa * w, 0, sa * o + ca * w, ca * o + sa * w, 0, sa * o - ca * w, ca * (o + l), h, sa * (o + l)); col.push(0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 1.2, 1.2, 1.2); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return g;
    })();
    const flow = Inst(new T.OctahedronGeometry(0.1, 0), lit(lam(0xc79aff, { emissive: 0x4a1a8a })), 460, false), tuft = Inst(tuftGeo, lit(lam(0xffffff, { vertexColors: true, side: T.DoubleSide })), 620, false), rock = Inst(new T.DodecahedronGeometry(0.3, 0), lit(lam(0xffffff, { map: tex.rock })), 130, false);
    const bloom = (x, z) => { const y = gY(x, z), n = 2 + (rnd() * 3 | 0); for (let k = 0; k < n; k++) flow.add(mat4(x + rr(-0.3, 0.3), y + rr(0.12, 0.34), z + rr(-0.3, 0.3), rr(0.7, 1.3), rr(0.6, 1), rr(0.7, 1.3), 0, rnd() * 6, 0), pick([0xffffff, 0xd9b0ff, 0xb98cff, 0xf0c8ff])); };
    for (let i = 0; i < 170; i++) { const x = rr(-68, -28.5), z = rr(-87, -40); if (free(x, z, -0.3)) bloom(x, z); }
    for (let i = 0; i < 16; i++) { const a = rr(-1, 1), d = rr(5.6, 7.4); bloom(WHO.x + Math.sin(WHO.th + a) * d, WHO.z + Math.cos(WHO.th + a) * d); bloom(LIVE.x + Math.sin(LIVE.yaw + a * 1.3) * (LIVE.R + rr(0.4, 1.6)), LIVE.z + Math.cos(LIVE.yaw + a * 1.3) * (LIVE.R + rr(0.4, 1.6))); }
    for (let i = 0; i < 620; i++) { const x = rr(-70, -26.5), z = rr(-89, -38.5); if (pd(x, z) < HW + 0.35 || Math.hypot(x - LIVE.x, z - LIVE.z) < LIVE.R || Math.hypot(x - WHO.x, z - WHO.z) < 4.6) continue; const s = rr(0.8, 1.7); tuft.add(mat4(x, gY(x, z), z, s, s * rr(0.8, 1.3), s, 0, rnd() * 6, 0), pick([0x2f6f52, 0x3a8262, 0x286350, 0x448f66])); }
    const boulder = (x, z, s) => { rock.add(mat4(x, gY(x, z) + s * 0.12, z, s * rr(0.8, 1.3), s * rr(0.5, 0.85), s * rr(0.8, 1.3), rnd(), rnd() * 6, rnd()), pick([0x7c8c88, 0x6a7a7a, 0x8d9a94, 0x5b6b6c]), 0.55); if (s > 2.2) colliders.push({ x, z, r: s * 0.3 }); };
    for (let i = 0; i < 44; i++) { const p = pick(i % 3 ? MAIN : LEFT), s = rnd() < 0.5 ? -1 : 1, off = rr(2.6, 4.2), x = p.x + p.tz * s * off, z = p.z - p.tx * s * off; if (free(x, z, -0.2) && x < -25.5) boulder(x, z, rr(0.6, 1.5)); }
    for (let i = 0; i < 6; i++) { const a = 2.2 + i * 0.5, x = CLOCK.x + Math.cos(a) * CLOCK.s * rr(0.95, 1.1), z = CLOCK.z + Math.sin(a) * CLOCK.s * rr(0.95, 1.1); boulder(x, z, rr(1.2, 2)); if (i % 2) bush(x + rr(-0.4, 0.4), gY(x, z) + 0.3, z + rr(-0.4, 0.4), rr(0.8, 1.2), 0.6); }
    // el borde: maleza baja, piedras y troncos lejanos que se pierden en la niebla
    const edgePts = []; for (let x = -68; x <= -28.6; x += 2.1) edgePts.push([x, -39.6], [x, -87.2]); for (let z = -85; z <= -42; z += 2.1) { edgePts.push([-68.8, z]); if (z < -66.5 || z > -58.5) edgePts.push([-28, z]); }
    for (const [x0, z0] of edgePts) {
      const x = x0 + rr(-0.6, 0.6), z = z0 + rr(-0.6, 0.6), s = rr(1.2, 2.1); if (Math.hypot(x - LIVE.x, z - LIVE.z) < LIVE.R + 1) continue;
      bush(x, gY(x, z) + s * 0.35, z, s, 0.7);
      if (rnd() < 0.4) boulder(x + rr(-1, 1), z + rr(-1, 1), rr(1.6, 3.2));
    }
    const farT = Inst(api.tile(new T.CylinderGeometry(0.55, 1.35, 18, 7), 2, 3), lam(0xffffff, { map: tex.bark }), 80);
    for (let i = 0; i < 74; i++) {
      const side = i % 4, d = rr(4, 26), x = side === 0 ? -69.5 - d : side === 3 ? rr(-66, -30) : rr(-80, -30), z = side === 0 ? rr(-96, -36) : side === 1 ? -88 - d : side === 2 ? -88 - d * 0.6 : -38 + d * 0.45;
      if (side === 3 && (x > -41 || z > -27)) continue;
      const s = rr(0.9, 1.5); farT.add(mat4(x, 8 * s - 0.5, z, s, s, s, 0, rnd() * 6, rr(-0.06, 0.06)), pick([0x4f453c, 0x463f3a, 0x554a3e]), 0);
      leaf(x + rr(-2, 2), rr(11, 15) * s, z + rr(-2, 2), rr(4, 6) * s, 0.6); leaf(x + rr(-3, 3), rr(13, 17) * s, z + rr(-3, 3), rr(3.5, 5) * s, 0.6);
    }
    farT.done(); flow.done(); tuft.done(); rock.done();
    // techo de hojas donde las ramas dejan claros (menos sobre el reloj de Live)
    for (let i = 0; i < 46; i++) { const x = rr(-68, -29), z = rr(-87, -40); if (Math.hypot(x - LIVE.x, z - LIVE.z) < 6.5) continue; leaf(x, rr(11.5, 14.5), z, rr(3.2, 4.8), 0.5); }
    leaves.done(); leavesLo.done();

    // hongo rosado que rebota, bajo una nota alta
    api.mushroom(-36.6, -74.6, 0.95, 1.35, 'pink', { bouncy: true, flat: 0.4 });

    // ------------------------------------------------------------ luciérnagas y las dos luces que acompañan al conejo de farol en farol
    const FN = 46, fBase = [], fPos = new Float32Array(FN * 3), fGeo = new T.BufferGeometry();
    for (let i = 0; i < FN; i++) fBase.push([rr(-66, -30), rr(0.7, 5), rr(-84, -42), rnd() * TAU, rr(0.3, 0.8)]);
    fGeo.setAttribute('position', new T.BufferAttribute(fPos, 3));
    const flies = new T.Points(fGeo, new T.PointsMaterial({ size: 0.34, map: tex.glow, color: 0xffd27a, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    flies.frustumCulled = false; noShadow(flies); scene.add(flies);
    const roam = [0, 1].map(() => { const pl = new T.PointLight(0xffa64a, 0, 16); scene.add(pl); return { pl, cur: null, k: 0 }; });

    // ------------------------------------------------------------ acciones, letreros, notas
    pois.push({ x: LIVE.x + liveDir[0] * 2.8, z: LIVE.z + liveDir[1] * 2.8, r: 5.6, verb: 'Entrar a', label: 'Live', kicker: 'Cuando el reloj marque la hora', title: 'Live',
      body: 'El conejo ya miró su reloj… muy pronto.', link: 'https://haad.world/#section-live', view: 'section-live' });
    label('Live', LIVE.x + liveDir[0] * 5.6, liveGy + 4.3, LIVE.z + liveDir[1] * 5.6);
    pois.push({ x: WHO.x + whoDir[0] * 4.4, z: WHO.z + whoDir[1] * 4.4, r: 3.7, verb: 'Entrar a', label: 'Who is Haad?', kicker: 'En la cueva de los espejos', title: 'Who is Haad?',
      body: 'Dos ojos morados vigilan desde la sombra; detrás, un espejo encendido espera a quien se asome.', link: 'https://haad.world/#section-who', view: 'section-who' });
    label('Who is Haad?', whoMouth[0] + whoDir[0] * 0.3, whoGy + 5.6, whoMouth[1] + whoDir[1] * 0.3);
    api.addNote(-33.6, -64.1, 0);                                   // sobre el camino, al entrar
    api.addNote(CLOCK.x, CLOCK.z, 0.85);                            // encima del reloj enterrado
    api.addNote(-36.6, -74.6, 3.4);                                 // arriba del hongo que rebota
    api.addNote(STEPS[2][0], STEPS[2][1], STEPS[2][2] + 0.25);      // al final de la escalera de hongos

    // ------------------------------------------------------------ la cámara no atraviesa troncos: se acerca al conejo
    const _v = V3();
    function camLimit(P, cam) {
      const tx = P.x, tz = P.z, ty = cam.ty + 1.35, cp = Math.max(0.25, Math.cos(cam.pitch)), sp = Math.sin(cam.pitch), hx = Math.sin(cam.yaw), hz = Math.cos(cam.yaw);
      const dl = Math.hypot(tx - LIVE.x, tz - LIVE.z), dw = Math.hypot(tx - WHO.x, tz - WHO.z), inLive = dl < LIVE.R - 0.6, inWho = dw < 4.3;
      let lim = CAM_D, tight = inLive || inWho;       // tight: junto a un hueco la cámara puede pegarse más al conejo
      if (inLive) {                                   // dentro del montículo: bajo la bóveda, o afuera mirando por la boca del escenario
        const lip = dl > 3.7, wDa = lip ? 0.37 : 0.28, wY = liveGy + (lip ? 2.6 : 2.18);          // en la boca solo estorba el marco; adentro, cenefa y caídas
        for (let s = 0.6; s <= lim; s += 0.2) {
          const px = tx + hx * cp * s - LIVE.x, pz = tz + hz * cp * s - LIVE.z, rho = Math.hypot(px, pz), y = Math.min(ty + sp * s, ZONE.cam.maxY), k = clamp((y - liveGy) / LIVE.H, 0, 0.99), sq = Math.sqrt(1 - k * k);
          if (rho > LIVE.R * sq + 0.8) break;                                                       // ya salió del todo por la boca
          const da = Math.abs(angDiff(Math.atan2(-pz, px), liveDoorA));
          if (rho > (da < liveW + 0.12 ? 3.3 : 0.93 * LIVE.R * sq - 0.45) && !(da < wDa && y < wY)) { lim = s - 0.3; break; }
        }
      } else if (LIVE.H + liveGy > ty) {             // y desde fuera no se mete en él
        const k = clamp((ty + 0.8 - liveGy) / LIVE.H, 0, 0.98), Rd = LIVE.R * Math.sqrt(1 - k * k) + 0.5, ox = LIVE.x - tx, oz = LIVE.z - tz, pr = ox * hx + oz * hz, perp2 = ox * ox + oz * oz - pr * pr;
        if (pr > 0 && perp2 < Rd * Rd) { const l = (pr - Math.sqrt(Rd * Rd - perp2)) / cp - 0.2; if (l < lim) { lim = l; tight = true; } }
      }
      if (inWho) {                                    // dentro del árbol hueco, igual; salvo mirando por la puerta
        const o = whoT, out = Math.abs(angDiff(Math.atan2(hx, hz), WHO.th)) < whoDoor.w * 0.6;
        for (let s = 0.6; s <= lim; s += 0.2) { const y = ty + sp * s, rho = Math.hypot(tx + hx * cp * s - WHO.x, tz + hz * cp * s - WHO.z), Rin = 0.8 * WHO.r * o.prof(clamp((y - o.y0) / o.hh, 0, 1)) - 0.35; if (y > whoGy + whoDoor.h + 1.2 || (rho > Rin && !(out && y < whoGy + whoDoor.h * 0.75))) { lim = s - 0.3; break; } }
      }
      for (const o of OCC) {
        if (o.hollow && inWho) continue;
        const ox0 = o.x - tx, oz0 = o.z - tz, pr0 = ox0 * hx + oz0 * hz; if (pr0 < -5 || pr0 > lim + 5 || Math.abs(ox0 * hz - oz0 * hx) > o.r * 2 + 2.5) continue;
        const yc = ty + sp * Math.max(0, pr0) / cp; if (yc > o.top) continue;
        const t = clamp((yc - o.y0) / o.hh, 0, 1), c = o.c.getPoint(t, _v), Rt = o.r * o.prof(t) * 1.12, ox = c.x - tx, oz = c.z - tz, pr = ox * hx + oz * hz, perp2 = ox * ox + oz * oz - pr * pr, Rm = Rt + 0.55;
        if (pr <= 0 || perp2 >= (Rt + 0.2) * (Rt + 0.2)) continue;
        const l = (pr - Math.sqrt(Rm * Rm - perp2)) / cp - 0.2; if (l < lim) { lim = l; if (o.hollow) tight = true; }
      }
      return Math.max(tight ? 1.4 : 2.4, lim);
    }

    // ------------------------------------------------------------ lo que se mueve
    const HILL = new T.Color(FOG), CLOUD = new T.Color(0x24505c);
    let lastW = -1, blink = 3, blinkT = 0;
    tickers.push((t, dt) => {
      meshing = false;
      const P = api.P, cam = api.cam, w = W(P.x, P.z);
      if (w !== lastW) { lastW = w; for (const b of back) b.m.color.copy(b.c).lerp(b.soft ? CLOUD : HILL, w); }
      if (P.x > -8 || P.z > -22) { roam[0].pl.intensity = roam[1].pl.intensity = 0; return; }      // lejos del bosque no hace falta moverlo
      const cpc = Math.cos(cam.pitch) * cam.cur;
      swing(t, P.x + Math.sin(cam.yaw) * cpc, Math.min(ZONE.cam.maxY, cam.ty + 1.35 + Math.sin(cam.pitch) * cam.cur), P.z + Math.cos(cam.yaw) * cpc);
      for (let i = 0; i < FN; i++) { const b = fBase[i]; fPos[i * 3] = b[0] + Math.sin(t * b[4] + b[3]) * 1.7; fPos[i * 3 + 1] = b[1] + 0.5 + Math.sin(t * 0.7 + b[3] * 2) * 0.6; fPos[i * 3 + 2] = b[2] + Math.cos(t * b[4] * 0.8 + b[3]) * 1.7; }
      fGeo.attributes.position.needsUpdate = true;
      // dos luces de verdad saltan a los faroles más cercanos, para que el conejo se dore al pasar
      let b1 = null, b2 = null, d1 = 1e9, d2 = 1e9;
      for (const h of lamps) { const d = Math.hypot(h.x - P.x, h.z - P.z); if (d < d1) { b2 = b1; d2 = d1; b1 = h; d1 = d; } else if (d < d2) { b2 = h; d2 = d; } }
      for (let i = 0; i < 2; i++) {
        const L = roam[i], other = roam[1 - i].cur, want = L.cur && (L.cur === b1 || L.cur === b2);
        L.k = clamp(L.k + (want ? dt : -dt) * 3.5, 0, 1); if (L.k === 0) L.cur = b1 !== other ? b1 : b2;
        if (L.cur) { L.pl.position.copy(L.cur.glow.position); L.pl.intensity = L.k * 1.05 * smooth(15, 7, Math.hypot(L.cur.x - P.x, L.cur.z - P.z)) * (1 + 0.06 * Math.sin(t * 9 + i * 2)); }
      }
      // los ojos vigilan de lejos; al acercarse se apagan y queda el espejo encendido
      const d = Math.hypot(P.x - whoMouth[0], P.z - whoMouth[1]), k = smooth(10.5, 5.2, d);
      blink -= dt; if (blink < 0) { blinkT = 0.16; blink = rr(1.8, 5); if (rnd() < 0.25) blink = 0.32; }
      blinkT = Math.max(0, blinkT - dt);
      const lid = blinkT > 0 ? 0.08 : 1, lx = (P.x - WHO.x) * Math.cos(WHO.th) - (P.z - WHO.z) * Math.sin(WHO.th);
      eyes.scale.y = lerp(eyes.scale.y, lid * (1 - 0.6 * k), Math.min(1, dt * 30)); eyes.position.x = lerp(eyes.position.x, clamp(lx * 0.06, -0.3, 0.3), Math.min(1, dt * 3));
      eyeMat.opacity = 1 - k; eyes.visible = k < 0.98; for (const g of eyeGlow) g.material.opacity = 0.8 * (1 - k) * (blinkT > 0 ? 0.3 : 1);
      glassMat.color.setScalar(lerp(0.12, 1, k)); WHO.halo.material.opacity = 0.06 + 0.5 * k + 0.05 * Math.sin(t * 2.1); WHO.light.intensity = lerp(0.3, 1.6, k) + 0.06 * Math.sin(t * 7.3);
      LIVE.light.intensity = 1.4 + 0.08 * Math.sin(t * 5.1) + 0.05 * Math.sin(t * 13.7); LIVE.glow.material.opacity = 0.4 + 0.05 * Math.sin(t * 1.7);
      // al entrar al escenario la cámara baja para mirar por debajo de la cenefa, como desde la platea
      const dl = Math.hypot(P.x - LIVE.x, P.z - LIVE.z), front = dl < LIVE.R ? 1 : smooth(0.9, 0.55, Math.abs(angDiff(Math.atan2(LIVE.z - P.z, P.x - LIVE.x), liveDoorA)));
      ZONE.cam.maxY = lerp(CAM_Y, liveGy + 2.1, smooth(LIVE.R + 1.6, LIVE.R - 1, dl) * front);
      ZONE.cam.maxDist = camLimit(P, cam);
    });

    // desde aquí y hasta que termine de armarse el jardín, el piso propio se entrega plano (ver `grounds` arriba)
    meshing = true; api.alArmar(() => { meshing = false; });
  }
})();
