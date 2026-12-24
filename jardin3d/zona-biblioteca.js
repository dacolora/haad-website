/* La biblioteca secreta — interior añadido al jardín 3D (se registra y game.js lo construye).
   Según la pintura de Hat: sala de madera en penumbra con estanterías hasta la bóveda, puerta redonda en un muro de
   piedra (a la izquierda), arco de enredadera con flores moradas (al centro) que da a un rincón con sofá rojo y
   candelabro, piso de cuadros en diagonal, libros que vuelan y el poemario morado que brilla sobre el atril (a la derecha).
   Coordenadas locales del cuarto: origen en (100, 0, 100); -z es el fondo (el arco) y +z la ventana.
   Las dos esquinas del fondo están en chaflán: en la del oeste va la puerta y en la del este una estantería. */
(window.JARDIN_ZONAS = window.JARDIN_ZONAS || []).push({
  id: 'biblioteca', name: 'La biblioteca secreta',
  cam: { maxDist: 6, maxPitch: 0.6, maxY: 4.8 },
  test: (x, z) => x > 80 && x < 120 && z > 80 && z < 120,
  async build(api) {
    const { T, scene, add, lam, basic, tile, glow, mat4, makeInst, canvasTex, photo, tex, lerp } = api;
    const OX = 100, OZ = 100;
    const HW = 8, Z0 = -8, Z1 = 10, WH = 6.2, VR = 3.4;      // sala: medio ancho, fondo, frente, alto del muro, flecha de la bóveda
    const AR = 3.5, AS = 1.8, TR = 4.2, AZ = -13.6;           // arco: radio y arranque; rincón: radio del túnel y pared del fondo
    const CAZ = -3.75, CBX = 4.6;                             // chaflán: de (±HW, CAZ) a (±CBX, Z0)
    const CL = Math.hypot(HW - CBX, CAZ - Z0), CDX = (HW - CBX) / CL, CDZ = (CAZ - Z0) / CL;
    const CMX = (HW + CBX) / 2, CMZ = (CAZ + Z0) / 2, CYAW = Math.atan2(CDZ, CDX);   // centro y giro del chaflán oeste (el este es su espejo)
    const cham = (x, z) => (HW - Math.abs(x)) * CDZ + (z - CAZ) * CDX;               // distancia al chaflán (positiva hacia adentro)
    // azar propio (no toca la secuencia del resto del juego)
    let sd = 40717;
    const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const rr = (a, b) => a + (b - a) * rnd(), pick = (arr) => arr[(rnd() * arr.length) | 0];
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const shade = (hex, f) => (Math.min(255, ((hex >> 16) & 255) * f * 1.05) << 16) | (Math.min(255, ((hex >> 8) & 255) * f) << 8) | Math.min(255, (hex & 255) * f * 0.92);

    const room = new T.Group(); room.position.set(OX, 0, OZ); scene.add(room);
    const insts = [];
    const mk = (geo, mat, max) => { const h = makeInst(geo, mat, max), im = scene.children[scene.children.length - 1]; if (im && im.isInstancedMesh) { insts.push(im); h.im = im; } return h; };
    const M = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => mat4(OX + x, y, OZ + z, sx, sy, sz, rx, ry, rz);
    // marco local girado (estanterías, atril, pilas): L(...) da la matriz de una pieza dentro del marco
    const frameM = new T.Matrix4(), out = new T.Matrix4(), v3 = new T.Vector3();
    const frame = (cx, cz, rot, y = 0, s = 1) => { frameM.makeRotationY(rot); frameM.scale(v3.set(s, s, s)); frameM.setPosition(OX + cx, y, OZ + cz); };
    const L = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => out.multiplyMatrices(frameM, mat4(x, y, z, sx, sy, sz, rx, ry, rz));
    // geometría colocada (para fundir varias en una sola malla)
    const G = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => geo.applyMatrix4(mat4(x, y, z, sx, sy, sz, rx, ry, rz));
    function merge(geos) {
      const pos = [], nor = [], uv = [], idx = []; let base = 0;
      for (const g of geos) {
        const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
        for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
        if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i);
        base += p.count;
      }
      const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); o.setIndex(idx);
      return o;
    }

    // ---------------------------------------------------------------- registro: piso, límites, ambiente
    api.grounds.push({ x0: 80, x1: 120, z0: 80, z1: 120, y: () => 0 });
    api.regions.push({ x0: OX - 6.3, x1: OX + 6.3, z0: OZ - 6.4, z1: OZ + 8.3 },          // sala
      { x0: OX - 2.9, x1: OX + 2.9, z0: OZ - 8.8, z1: OZ - 6.2 },                          // paso bajo el arco
      { x0: OX - 3.4, x1: OX + 3.4, z0: OZ - 12.3, z1: OZ - 8.6 });                        // rincón del sofá
    // dónde puede estar la cámara: la sala sin los chaflanes y, en el rincón, nunca detrás del sofá
    const camIn = (x, z) => { x -= OX; z -= OZ; return (Math.abs(x) <= 7 && z >= -7.1 && z <= 9 && cham(x, z) >= 1.15) || (Math.abs(x) <= 2.5 && z >= -10.5 && z <= -6.9); };
    api.camRegions.push({ fn: camIn });
    api.ambiences.push({ w: (x, z) => (x > 80 && x < 120 && z > 80 && z < 120 ? 1 : 0), fog: 0x140b06, near: 12, far: 62, top: 0x0a0604, bot: 0x140b06,
      hemi: 0.36, hemiSky: 0xe8c8a0, hemiGnd: 0x3a2618, sun: 0 });

    // ---------------------------------------------------------------- texturas dibujadas
    const planks = photo('brown_planks_03');
    const floorTex = canvasTex(256, 256, (g) => {
      const sq = (x, y, base, vein, hi) => {
        g.fillStyle = base; g.fillRect(x, y, 128, 128);
        const gr = g.createLinearGradient(x, y, x + 128, y + 128); gr.addColorStop(0, hi); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, y, 128, 128);
        g.save(); g.beginPath(); g.rect(x, y, 128, 128); g.clip(); g.lineWidth = 1.1;
        for (let i = 0; i < 6; i++) { g.strokeStyle = vein; g.beginPath(); let px = x + rnd() * 128, py = y - 4; g.moveTo(px, py); for (let k = 0; k < 6; k++) { px += rr(-26, 26); py += rr(14, 34); g.lineTo(px, py); } g.stroke(); }
        for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(x + rnd() * 128, y + rnd() * 128, 2, 2); }
        g.restore();
        g.strokeStyle = 'rgba(16,10,6,.7)'; g.lineWidth = 2.5; g.strokeRect(x + 1, y + 1, 126, 126);
      };
      sq(0, 0, '#d6c9a8', 'rgba(120,96,70,.36)', 'rgba(255,250,235,.22)'); sq(128, 128, '#cdbf9c', 'rgba(120,96,70,.36)', 'rgba(255,250,235,.16)');
      sq(128, 0, '#19151c', 'rgba(140,130,160,.22)', 'rgba(80,70,100,.22)'); sq(0, 128, '#1d1820', 'rgba(140,130,160,.22)', 'rgba(80,70,100,.16)');
    });
    floorTex.anisotropy = 8;
    const spineTex = canvasTex(32, 64, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,.48)'); gr.addColorStop(0.3, 'rgba(0,0,0,0)'); gr.addColorStop(0.72, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.52)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, false);
    const bandTex = canvasTex(32, 64, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e0a84a'; g.fillRect(0, 7, w, 2); g.fillRect(0, 12, w, 1); g.fillRect(0, 50, w, 2); g.fillRect(0, 55, w, 1);
      g.fillStyle = '#8a6426'; g.fillRect(9, 22, 14, 8);
    }, false);
    const coverTex = canvasTex(256, 320, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 215); gr.addColorStop(0, '#8a48e6'); gr.addColorStop(0.55, '#5c26b4'); gr.addColorStop(1, '#3a1580');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1100; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
      const gold = '#f3cc6a'; g.strokeStyle = gold; g.fillStyle = gold;
      g.lineWidth = 6; g.strokeRect(11, 11, w - 22, h - 22); g.lineWidth = 1.8; g.strokeRect(23, 23, w - 46, h - 46);
      for (const [cx, cy, sx, sy] of [[23, 23, 1, 1], [w - 23, 23, -1, 1], [23, h - 23, 1, -1], [w - 23, h - 23, -1, -1]]) {
        g.save(); g.translate(cx, cy); g.scale(sx, sy); g.lineWidth = 2.6;
        g.beginPath(); g.moveTo(0, 54); g.quadraticCurveTo(4, 6, 54, 0); g.stroke();
        g.beginPath(); g.arc(19, 19, 9, 0, 6.3); g.stroke();
        g.beginPath(); g.moveTo(8, 70); g.quadraticCurveTo(30, 46, 15, 31); g.stroke();
        g.beginPath(); g.moveTo(70, 8); g.quadraticCurveTo(46, 30, 31, 15); g.stroke();
        g.beginPath(); g.arc(19, 19, 3, 0, 6.3); g.fill();
        g.restore();
      }
      g.save(); g.translate(w / 2, h / 2);
      g.lineWidth = 2.2; g.beginPath(); g.arc(0, 0, 52, 0, 6.3); g.stroke();
      for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, -52); g.bezierCurveTo(26, -78, 34, -44, 12, -40); g.stroke(); g.beginPath(); g.moveTo(0, -52); g.bezierCurveTo(-26, -78, -34, -44, -12, -40); g.stroke(); g.restore(); }
      g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 15 : 62; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r * 1.12); } g.closePath(); g.fill();
      g.fillStyle = '#4a1a98'; g.beginPath(); g.arc(0, 0, 14, 0, 6.3); g.fill(); g.strokeStyle = '#fff2c4'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#e6c8ff'; g.beginPath(); g.arc(-4, -5, 4.5, 0, 6.3); g.fill();
      g.restore();
    }, false);
    const doorTex = canvasTex(256, 256, (g, w, h) => {
      for (let x = 0; x < w; x += 32) {
        g.fillStyle = pick(['#8a5c32', '#7c512b', '#946539', '#84582f']); g.fillRect(x, 0, 32, h); g.fillStyle = 'rgba(30,14,6,.8)'; g.fillRect(x + 30, 0, 2, h);
        for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(40,20,8,.28)'; g.fillRect(x + rnd() * 28, rnd() * h, 1.5, rr(10, 40)); }
      }
      g.fillStyle = '#1d1611'; g.fillRect(0, 70, w, 13); g.fillRect(0, 174, w, 13);
      for (let x = 16; x < w; x += 32) for (const y of [76.5, 180.5]) { g.fillStyle = '#54443a'; g.beginPath(); g.arc(x, y, 3.4, 0, 6.3); g.fill(); }
      g.strokeStyle = 'rgba(28,15,7,.9)'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 122, 0, 6.3); g.stroke();
      for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; g.fillStyle = '#231a15'; g.beginPath(); g.arc(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106, 5.5, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,220,160,.4)'; g.beginPath(); g.arc(127 + Math.cos(a) * 106, 126.5 + Math.sin(a) * 106, 1.8, 0, 6.3); g.fill(); }
    }, false);
    const gardenTex = canvasTex(128, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fdfbd8'); gr.addColorStop(0.42, '#e3f0a0'); gr.addColorStop(0.62, '#9fcf62'); gr.addColorStop(1, '#4f9a3a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) { g.fillStyle = pick(['rgba(70,140,60,.55)', 'rgba(96,165,72,.5)', 'rgba(52,118,52,.5)']); g.beginPath(); g.arc(rr(0, w), rr(50, 66), rr(9, 17), 0, 6.3); g.fill(); }
      g.fillStyle = 'rgba(244,236,190,.75)'; g.beginPath(); g.moveTo(52, 128); g.lineTo(60, 70); g.lineTo(68, 70); g.lineTo(86, 128); g.fill();
      for (let i = 0; i < 30; i++) { const a = rr(0, 6.28), r = rr(48, 66); g.fillStyle = pick(['rgba(34,96,40,.82)', 'rgba(50,120,48,.76)', 'rgba(28,80,36,.82)']); g.beginPath(); g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.95, rr(7, 13), rr(4, 7), rnd() * 3, 0, 6.3); g.fill(); }
      const hz = g.createRadialGradient(64, 46, 2, 64, 56, 60); hz.addColorStop(0, 'rgba(255,255,236,.85)'); hz.addColorStop(1, 'rgba(255,255,236,0)'); g.fillStyle = hz; g.fillRect(0, 0, w, h);
    }, false);
    const duskTex = canvasTex(128, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff0c4'); gr.addColorStop(0.5, '#ffcf82'); gr.addColorStop(1, '#ea9a52');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 22; i++) { g.fillStyle = pick(['rgba(70,120,50,.4)', 'rgba(40,90,40,.36)', 'rgba(255,250,210,.35)']); g.beginPath(); g.ellipse(rnd() * w, rr(60, 128), rr(6, 18), rr(4, 10), rnd() * 3, 0, 6.3); g.fill(); }
    }, false);
    const rugTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#4a0a10'; g.fillRect(0, 0, w, h);
      const c = 128, ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, 6.3); g.fill(); };
      ring(128, '#3e080e'); ring(121, '#8a6a34'); ring(118, '#5e0c16'); ring(100, '#8a6a34'); ring(98, '#7a1420'); ring(54, '#6a101a');
      for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,180,160,.05)' : 'rgba(0,0,0,.09)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
      g.strokeStyle = 'rgba(214,176,98,.42)'; g.lineWidth = 2;
      for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; g.beginPath(); g.arc(c + Math.cos(a) * 109, c + Math.sin(a) * 109, 5, 0, 6.3); g.stroke(); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.beginPath(); g.moveTo(c + Math.cos(a) * 22, c + Math.sin(a) * 22); g.quadraticCurveTo(c + Math.cos(a + 0.45) * 62, c + Math.sin(a + 0.45) * 62, c + Math.cos(a) * 90, c + Math.sin(a) * 90); g.stroke();
        g.beginPath(); g.moveTo(c + Math.cos(a) * 22, c + Math.sin(a) * 22); g.quadraticCurveTo(c + Math.cos(a - 0.45) * 62, c + Math.sin(a - 0.45) * 62, c + Math.cos(a) * 90, c + Math.sin(a) * 90); g.stroke(); }
      g.beginPath(); g.arc(c, c, 22, 0, 6.3); g.stroke(); g.beginPath(); g.arc(c, c, 54, 0, 6.3); g.stroke();
      g.fillStyle = 'rgba(214,176,98,.5)'; g.beginPath(); g.arc(c, c, 7, 0, 6.3); g.fill();
    }, false);
    const stoneTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#4e463c'; g.fillRect(0, 0, w, h);
      let y = 0;
      for (const rh of [44, 40, 46, 42, 44, 40]) {
        let x = -rr(0, 60);
        while (x < w) {
          const bw = rr(44, 92), c = pick(['#a99d88', '#9c907c', '#b3a791', '#948a78', '#a3967f', '#8c8272']);
          for (const ox of [0, w]) {
            g.fillStyle = c; g.fillRect(x + ox + 2, y + 2, bw - 4, rh - 4);
            g.fillStyle = 'rgba(255,248,230,.16)'; g.fillRect(x + ox + 2, y + 2, bw - 4, 3); g.fillRect(x + ox + 2, y + 2, 3, rh - 4);
            g.fillStyle = 'rgba(30,22,14,.22)'; g.fillRect(x + ox + 2, y + rh - 5, bw - 4, 3); g.fillRect(x + ox + bw - 5, y + 2, 3, rh - 4);
          }
          x += bw;
        }
        y += rh;
      }
      for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,250,235,.06)' : 'rgba(20,14,8,.09)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    });
    const glassTex = canvasTex(8, 32, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff7a1e'); gr.addColorStop(0.3, '#ffb14a'); gr.addColorStop(0.55, '#fff0b8'); gr.addColorStop(0.8, '#ffb14a'); gr.addColorStop(1, '#ff7a1e');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, false);
    const tuftTex = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      for (const [cx, cy] of [[0, 0], [64, 0], [0, 64], [64, 64], [32, 32]]) { const gr = g.createRadialGradient(cx, cy, 1, cx, cy, 30); gr.addColorStop(0, 'rgba(0,0,0,.66)'); gr.addColorStop(0.3, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
      g.strokeStyle = 'rgba(0,0,0,.24)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
    });
    const globeTex = canvasTex(128, 64, (g, w, h) => {
      g.fillStyle = '#356e78'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { g.fillStyle = pick(['#b89a60', '#a88650', '#c8ad78', '#8a7c44']); g.beginPath(); g.ellipse(rnd() * w, rr(8, 56), rr(6, 20), rr(4, 12), rnd() * 3, 0, 6.3); g.fill(); }
      g.strokeStyle = 'rgba(255,240,200,.25)'; g.lineWidth = 1; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 8; y < h; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    });

    // ---------------------------------------------------------------- materiales
    await api.respiro();
    const wallMat = lam(0x6e4426, { map: planks }), vaultMat = lam(0x4a2c18, { map: planks }), stoneMat = lam(0xd8ccb8, { map: stoneTex });
    const floorMat = lam(0xffffff, { map: floorTex, vertexColors: true });
    const woodA = lam(0x7a4a2a, { map: tex.grain }), woodD = lam(0x40260f, { map: tex.grain }), iron = lam(0x1c1612), brass = lam(0xb8892a, { emissive: 0x2a1b00 });
    const VEL = 0x8e1522, VELD = 0x640e18, IRON = 0x1c1612, CREAM = 0xe6d8b0;
    const velvet = lam(VEL), velvetT = lam(VEL, { map: tuftTex });
    const noSh = (m) => { m.userData.noShadow = true; return m; };
    const pool = (x, z, sx, sz, color, op, rot = 0) => { // charco de luz pintado en el piso
      const m = add(room, new T.PlaneGeometry(1, 1), basic(color, { map: tex.glow, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, fog: false }), x, 0.035, z);
      m.rotation.set(-Math.PI / 2, 0, rot); m.scale.set(sx, sz, 1); m.renderOrder = 2; return noSh(m);
    };
    function points(list, size, color, opacity = 1) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([].concat(...list), 3));
      const p = new T.Points(g, new T.PointsMaterial({ size, map: tex.glow, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
      p.frustumCulled = false; room.add(p); return noSh(p);
    }

    // ---------------------------------------------------------------- cascarón: piso, muros, bóveda (caras solo hacia adentro)
    // malla en rejilla desde una función (u,v) -> [x,y,z]; `inward(p)` da la dirección a la que debe mirar la cara
    function grid(nu, nv, fn, uvFn, inward) {
      const pos = [], uv = [], idx = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = fn(u, v), q = uvFn(u, v, p); pos.push(p[0], p[1], p[2]); uv.push(q[0], q[1]); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const k = (nv >> 1) * (nu + 1) + (nu >> 1), n = g.attributes.normal, w = inward([pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]);
      if (n.getX(k) * w[0] + n.getY(k) * w[1] + n.getZ(k) * w[2] < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
      return g;
    }
    const vaultY = (x) => WH + VR * Math.sqrt(Math.max(0, 1 - (x / HW) * (x / HW)));
    const uvW = (u, v, p) => [(p[0] + p[2]) / 3, p[1] / 3];
    // piso de cuadros en diagonal (sala y rincón comparten el dibujo), oscurecido junto a los muros
    (() => {
      const fa = new T.PlaneGeometry(2 * HW, Z1 - Z0, 32, 36); fa.rotateX(-Math.PI / 2); fa.translate(0, 0, (Z0 + Z1) / 2);
      const fb = new T.PlaneGeometry(2 * TR, Z0 - AZ, 17, 11); fb.rotateX(-Math.PI / 2); fb.translate(0, 0, (Z0 + AZ) / 2);
      const geo = merge([fa, fb]), p = geo.attributes.position, uv = geo.attributes.uv, col = [], S = 4.2;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i); uv.setXY(i, (x + z) / S, (x - z) / S);
        let d;
        if (z < Z0 - 0.01) d = Math.min(TR - 0.25 - Math.abs(x), z - AZ - 0.7);
        else { d = Math.min(HW - 0.8 - Math.abs(x), Z1 - 0.8 - z, cham(x, z) - 0.8); if (Math.abs(x) > AR - 0.15) d = Math.min(d, z - Z0); }
        let k = lerp(0.36, 1, smooth(0, 1.8, d));
        if (Math.abs(x) < 2.7 && z < -10.5 && z > -12.4) k *= 0.5;                       // bajo el sofá
        col.push(k, k * 0.97, k * 0.93);
      }
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      add(room, geo, floorMat);
    })();
    (() => {
      const walls = [], vaults = [];
      for (const s of [-1, 1]) {
        walls.push(grid(8, 4, (u, v) => [s * HW, v * WH, lerp(CAZ, Z1, u)], (u, v, p) => [p[2] / 3, p[1] / 3], () => [-s, 0, 0]));                                             // muros largos
        walls.push(grid(6, 8, (u, v) => { const x = s * lerp(HW, CBX, u); return [x, v * vaultY(x), lerp(CAZ, Z0, u)]; }, (u, v, p) => [u * CL / 3, p[1] / 3], () => [-s * CDZ, 0, CDX])); // chaflanes
        walls.push(grid(2, 8, (u, v) => { const x = s * lerp(AR, CBX + 0.05, u); return [x, v * vaultY(x), Z0]; }, uvW, () => [0, 0, 1]));                                    // franjas junto al arco
        walls.push(grid(1, 2, (u, v) => [s * lerp(AR, TR + 0.02, u), AS * v, Z0 - 0.02], uvW, () => [0, 0, -1]));                                                           // jambas vistas desde el rincón
      }
      walls.push(grid(16, 8, (u, v) => { const x = -HW + 2 * HW * u; return [x, v * vaultY(x), Z1]; }, uvW, () => [0, 0, -1]));                                               // muro de la ventana
      walls.push(grid(22, 4, (u, v) => { const a = Math.PI * u, x = -AR * Math.cos(a); return [x, lerp(AS + AR * Math.sin(a), vaultY(x), v), Z0]; }, uvW, () => [0, 0, 1])); // corona sobre el arco
      walls.push(grid(22, 1, (u, v) => { const a = Math.PI * u, r = lerp(AR, TR + 0.02, v); return [-r * Math.cos(a), AS + r * Math.sin(a), Z0 - 0.02]; }, uvW, () => [0, 0, -1]));   // aro entre arco y túnel
      walls.push(grid(14, 6, (u, v) => { const a = Math.PI * u, x = -TR * Math.cos(a); return [x, v * (AS + TR * Math.sin(a)), AZ]; }, uvW, () => [0, 0, 1]));                // fondo del rincón
      add(room, merge(walls), wallMat);
      vaults.push(grid(20, 9, (u, v) => { const a = Math.PI * u; return [-HW * Math.cos(a), WH + VR * Math.sin(a), lerp(Z0, Z1, v)]; }, (u, v) => [u * 7, v * 5], () => [0, -1, 0]));
      const tunnelPt = (u) => { const Lp = AS, La = Math.PI * TR, d = u * (2 * Lp + La); if (d < Lp) return [-TR, d]; if (d > Lp + La) return [TR, Lp - (d - Lp - La)]; const a = (d - Lp) / TR; return [-TR * Math.cos(a), AS + TR * Math.sin(a)]; };
      vaults.push(grid(28, 4, (u, v) => { const p = tunnelPt(u); return [p[0], p[1], lerp(AZ, Z0, v)]; }, (u, v) => [u * 7, v * 2], () => [0, -1, 0]));
      add(room, merge(vaults), vaultMat);
    })();

    // ---------------------------------------------------------------- piezas repetidas (instancias)
    await api.respiro();
    const wood = mk(new T.BoxGeometry(1, 1, 1), lam(0xffffff, { map: tex.grain }), 1000);
    const cols = mk(new T.CylinderGeometry(1, 1, 1, 10), lam(0xffffff, { map: tex.grain }), 240);
    const box = mk(new T.BoxGeometry(1, 1, 1), lam(0xffffff), 460);
    const books = mk(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff, map: spineTex, emissive: 0xffffff, emissiveMap: bandTex, emissiveIntensity: 0.3 }), 5200);
    const vs = new T.Shape(); vs.moveTo(-0.5, 0); vs.lineTo(-0.5, 0.62); vs.lineTo(0.5, 0.62); vs.lineTo(0.5, 0); vs.quadraticCurveTo(0, 0.86, -0.5, 0);
    const valance = mk(new T.ExtrudeGeometry(vs, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }), lam(0xffffff, { map: tex.grain }), 30);
    const glass = mk(new T.CylinderGeometry(0.85, 1, 1, 8), basic(0xffffff, { map: glassTex, fog: false }), 24);
    const caps = mk(new T.ConeGeometry(1, 1, 8), lam(0xffffff), 60);
    const hearts = mk(new T.SphereGeometry(1, 6, 4), basic(0xffffff, { fog: false }), 220);
    const WOOD = { back: 0x2a1a0c, plinth: 0x4f2f18, top: 0x6e4424, shelf: 0x4e3018, post: 0x5e3a1e, col: 0x70462a, dark: 0x34200f };
    const BOOKS = [0x8a2420, 0x9a3226, 0x6e1a18, 0x7a2430, 0x6a4426, 0x86582e, 0x4e3220, 0x9a6a38, 0x7a5030, 0xa07c34, 0xb08a42, 0x2f5434, 0x3d6a40, 0x4a5a2a, 0x27406a, 0x1f3050, 0x55306e, 0x2a5e62, 0xa89468, 0x8a2420, 0x86582e];   // cueros: rojos, pardos, ocres, verdes y algún azul
    const spots = [], candles = [];   // lucecitas bajo el remate de cada estantería y velitas entre los libros
    // fila de libros sobre una tabla: de x0 a x1 (en el marco actual), apoyados en yb; `f` aclara u oscurece la fila
    function bookRow(x0, x1, yb, zf, f) {
      let x = x0;
      const tone = () => shade(pick(BOOKS), f * rr(0.82, 1.16));
      while (x < x1 - 0.08) {
        const u = rnd();
        if (u < 0.04) { x += rr(0.1, 0.3); continue; }
        if (u < 0.1 && x1 - x > 0.52) {                                        // pila acostada
          const n = 2 + (rnd() * 3 | 0), len = rr(0.36, 0.46); let yy = yb;
          for (let i = 0; i < n; i++) { const th = rr(0.07, 0.11); books.add(L(x + len / 2 + rr(-0.02, 0.02), yy + th / 2, zf - 0.2, th, len, 0.32, 0, rr(-0.08, 0.08), Math.PI / 2), tone()); yy += th; }
          x += len + 0.03; continue;
        }
        const bw = u > 0.9 ? rr(0.16, 0.22) : rr(0.07, 0.14), bh = rr(0.36, 0.55), fr = zf - rr(0, 0.05);
        if (x + bw > x1) break;
        const lean = rnd() < 0.05 ? rr(0.1, 0.2) * (rnd() < 0.5 ? -1 : 1) : 0;
        books.add(L(x + bw / 2 + Math.abs(lean) * bh * 0.5, yb + bh / 2, (fr + 0.09) / 2, bw, bh, fr - 0.09, 0, 0, lean), tone());
        x += bw + 0.004 + Math.abs(lean) * bh;
      }
    }
    // estantería: mira hacia +z de su marco; el zócalo sobresale (ahí se detiene el conejo). Con `base` es una repisa alta sin zócalo.
    function bay(cx, cz, rot, w, o = {}) {
      const rows = o.rows || 8, base = o.base || 0, y0 = base ? base + 0.1 : 0.34, st = 0.69, H = y0 + rows * st + 0.08, nd = o.div || 0;
      frame(cx, cz, rot);
      wood.add(L(0, (base + H) / 2, 0.04, w, H - base, 0.08), WOOD.back);
      if (base) wood.add(L(0, base + 0.05, 0.44, w + 0.06, 0.1, 0.88), WOOD.top);
      else { wood.add(L(0, 0.17, 0.575, w, 0.34, 1.15), WOOD.plinth); wood.add(L(0, 0.36, 0.6, w + 0.04, 0.05, 1.2), WOOD.top); }
      for (let k = 1; k < rows; k++) wood.add(L(0, y0 + k * st - 0.035, 0.42, w, 0.07, 0.76), WOOD.shelf);
      wood.add(L(0, H - 0.03, 0.43, w, 0.1, 0.86), WOOD.post);
      valance.add(L(0, H - 0.6, 0.77, w, 1, 1), WOOD.top);
      const xs = [-w / 2];
      for (let i = 1; i <= nd; i++) { const xd = -w / 2 + w * i / (nd + 1); wood.add(L(xd, (y0 + H) / 2, 0.41, 0.07, H - y0, 0.74), WOOD.post); xs.push(xd); }
      xs.push(w / 2);
      for (let k = 0; k < rows; k++) {
        const f = 0.8 + 0.62 * Math.pow(k / Math.max(1, rows - 1), 1.8);
        for (let i = 0; i < xs.length - 1; i++) bookRow(xs[i] + 0.05, xs[i + 1] - 0.05, k || base ? y0 + k * st : 0.385, 0.7, f);
      }
      const c = Math.cos(rot), s = Math.sin(rot); spots.push([cx + s * 0.62, H - 0.42, cz + c * 0.62]);
      for (let i = o.candles === undefined ? (w > 2.5 ? 2 : 1) : o.candles; i > 0; i--) {   // velitas entre los libros
        const k = base ? 1 + (rnd() * (rows - 1) | 0) : 1 + (rnd() * 5 | 0), x = rr(-w / 2 + 0.3, w / 2 - 0.3), y = y0 + k * st;
        cols.add(L(x, y + 0.012, 0.74, 0.05, 0.024, 0.05), 0xb8892a); cols.add(L(x, y + 0.085, 0.74, 0.022, 0.13, 0.022), CREAM);
        hearts.add(L(x, y + 0.185, 0.74, 0.022, 0.042, 0.022), 0xffe2a0);
        candles.push([cx + c * x + s * 0.74, y + 0.19, cz - s * x + c * 0.74]);
      }
      return H;
    }
    // columna con base y capitel entre estanterías; `dx,dz` apunta hacia el muro para el poste de atrás
    function column(x, z, dx, dz) {
      cols.add(M(x, WH / 2, z, 0.17, WH, 0.17), WOOD.col);
      wood.add(M(x, 0.16, z, 0.5, 0.32, 0.5), WOOD.post); wood.add(M(x, 0.36, z, 0.42, 0.08, 0.42), WOOD.top);
      wood.add(M(x + dx * 0.2, WH - 0.14, z + dz * 0.2, 0.5 + Math.abs(dx) * 0.5, 0.28, 0.5 + Math.abs(dz) * 0.5), WOOD.top);
      wood.add(M(x + dx * 0.42, WH / 2, z + dz * 0.42, Math.abs(dx) * 0.76 + Math.abs(dz) * 0.34, WH, Math.abs(dz) * 0.76 + Math.abs(dx) * 0.34), WOOD.dark);
    }
    const ZS = [-3.92, -0.64, 2.64, 5.92, 9.2];                               // tramos de los muros largos
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) column(s * 7.2, ZS[i], s, 0);
      wood.add(M(s * 7.6, WH / 2, Z1 - 0.4, 0.8, WH, 0.8), WOOD.dark); cols.add(M(s * 7.2, WH / 2, Z1 - 0.8, 0.17, WH, 0.17), WOOD.col);
      wood.add(M(s * 7.58, WH - 0.06, (ZS[0] + ZS[4]) / 2, 0.84, 0.16, ZS[4] - ZS[0]), WOOD.post);       // cornisa
      for (let i = 0; i < 4; i++) bay(s * HW, (ZS[i] + ZS[i + 1]) / 2, -s * Math.PI / 2, ZS[i + 1] - ZS[i] - 0.36);
      // muro de la ventana: dos estanterías a cada lado
      column(s * 2.7, 9.2, 0, 1); column(s * 4.95, 9.2, 0, 1); bay(s * 3.825, Z1, Math.PI, 1.9); bay(s * 6.075, Z1, Math.PI, 1.9);
      // chaflán: columna junto al arco y cornisa
      column(s * (CBX + 0.06), Z0 + 0.59, 0, -1);
      if (s > 0) { frame(CMX, CMZ, -CYAW); wood.add(L(0, WH - 0.06, 0.42, CL - 0.5, 0.16, 0.84), WOOD.post); }
    }
    bay(CMX, CMZ, -CYAW, CL - 1.15, { div: 1 });                              // la estantería del chaflán este (detrás del atril)
    // costillas y vigas de la bóveda
    (() => {
      const ribs = [];
      for (let i = 0; i < 4; i++) {
        const pts = []; for (let k = 0; k <= 14; k++) { const a = Math.PI * k / 14; pts.push(new T.Vector3(-7.72 * Math.cos(a), WH + 3.22 * Math.sin(a), ZS[i])); }
        ribs.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 28, 0.2, 6));
      }
      add(room, merge(ribs), woodA);
      for (const a of [0.5, 1.05, Math.PI - 1.05, Math.PI - 0.5]) wood.add(M(-7.8 * Math.cos(a), WH + 3.3 * Math.sin(a), (Z0 + Z1) / 2, 0.36, 0.2, Z1 - Z0, 0, 0, Math.atan2(3.3 * Math.cos(a), 7.8 * Math.sin(a))), WOOD.dark);
      wood.add(M(0, WH + VR - 0.16, (Z0 + Z1) / 2, 0.3, 0.26, Z1 - Z0), WOOD.dark);
    })();

    // ---------------------------------------------------------------- faroles: vidrio encendido + tapa + remate (instancias) y su resplandor
    const cores = [];
    function lantern(x, y, z, s) {
      glass.add(M(x, y, z, 0.12 * s, 0.26 * s, 0.12 * s), 0xffffff);
      caps.add(M(x, y + 0.2 * s, z, 0.17 * s, 0.14 * s, 0.17 * s), 0x241a12);
      caps.add(M(x, y - 0.18 * s, z, 0.13 * s, 0.1 * s, 0.13 * s, Math.PI, 0, 0), 0x241a12);
      cores.push([x, y, z]);
    }

    // ---------------------------------------------------------------- el rincón: estantería en arco, sofá, alfombra, candelabro
    await api.respiro();
    const SZ = -11.4, chand = { x: 0, y: 4.5, z: -10.3 };
    (() => {
      const D = 0.62, y0 = 0.34, st = 0.69;
      frame(0, AZ, 0);
      const half = (y) => (y <= AS ? TR : Math.sqrt(Math.max(0.01, TR * TR - (y - AS) * (y - AS)))) - 0.12;
      wood.add(L(0, 0.17, 0.4, 2 * TR - 0.2, 0.34, 0.8), WOOD.plinth);
      let top = 0;
      for (let k = 0; k < 8; k++) {
        const yb = y0 + k * st, hw = Math.min(half(yb), half(yb + 0.58));
        if (hw < 1) break;
        if (k) wood.add(L(0, yb - 0.035, D / 2, 2 * half(yb - 0.04), 0.07, D), WOOD.shelf);
        const xs = [-hw, -1.4, 1.4, hw].filter((x) => Math.abs(x) <= hw), f = 0.8 + 0.4 * (k / 7);
        for (let i = 0; i < xs.length - 1; i++) bookRow(xs[i] + 0.06, xs[i + 1] - 0.06, k ? yb : 0.345, D - 0.06, f);
        top = yb + st;
      }
      for (const x of [-1.4, 1.4]) wood.add(L(x, (0.34 + top) / 2, D / 2, 0.1, top - 0.34, D), WOOD.post);
      // sofá de terciopelo rojo, capitoné en el respaldo
      box.add(M(0, 0.38, SZ, 4.1, 0.44, 1.55), VELD);
      add(room, merge([-1.02, 1.02].map((x) => G(new T.SphereGeometry(1, 14, 8), x, 0.68, SZ + 0.06, 0, 0, 0, 1.04, 0.2, 0.74))), velvet);
      const back = add(room, tile(new T.BoxGeometry(4.1, 1.2, 0.4), 7, 2), velvetT, 0, 1.25, SZ - 0.66); back.rotation.x = -0.13;
      cols.add(M(0, 1.86, SZ - 0.76, 0.24, 4.1, 0.24, 0, 0, Math.PI / 2), VEL);
      for (const s of [-1, 1]) {
        box.add(M(s * 2.25, 0.58, SZ, 0.5, 0.86, 1.55), VEL);
        cols.add(M(s * 2.25, 1.06, SZ, 0.34, 1.6, 0.34, Math.PI / 2, 0, 0), VEL);
        cols.add(M(s * 2.25, 1.06, SZ + 0.8, 0.2, 0.05, 0.2, Math.PI / 2, 0, 0), VELD); cols.add(M(s * 2.25, 1.06, SZ + 0.82, 0.06, 0.05, 0.06, Math.PI / 2, 0, 0), 0xb8892a);
        for (const z of [-0.6, 0.6]) cols.add(M(s * 2.2, 0.09, SZ + z, 0.08, 0.18, 0.08), WOOD.dark);
        api.colliders.push({ x: OX + s * 2.25, z: OZ + SZ, r: 0.62 }, { x: OX + s * 3.15, z: OZ + SZ - 0.3, r: 0.5 });
      }
      for (const x of [-1.15, 0, 1.15]) { api.colliders.push({ x: OX + x, z: OZ + SZ + 0.05, r: 0.62, top: 0.82 }); api.platforms.push({ x: OX + x, z: OZ + SZ + 0.05, r: 0.84, top: 0.82 }); }
      for (const x of [-1.7, -0.57, 0.57, 1.7]) api.colliders.push({ x: OX + x, z: OZ + SZ - 0.9, r: 0.45 });
      // alfombra redonda
      const rug = add(room, new T.CircleGeometry(2.35, 40), lam(0xffffff, { map: rugTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0, 0.02, -9.3); rug.rotation.x = -Math.PI / 2;
      // candelabro: aro de hierro con seis faroles y uno grande al centro
      const cx = chand.x, cy = chand.y, cz = chand.z, topY = AS + TR - 0.05;
      add(room, merge([G(new T.TorusGeometry(0.98, 0.045, 6, 28), cx, cy, cz, Math.PI / 2), G(new T.TorusGeometry(0.5, 0.03, 6, 20), cx, cy + 0.26, cz, Math.PI / 2), G(new T.SphereGeometry(0.09, 8, 6), cx, cy + 0.55, cz)]), iron);
      cols.add(M(cx, (cy + 0.55 + topY) / 2, cz, 0.022, topY - cy - 0.55, 0.022), IRON);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283 + 0.3, x = Math.cos(a) * 0.98, z = Math.sin(a) * 0.98;
        cols.add(M(cx + x / 2, cy + 0.275, cz + z / 2, 0.014, 1.124, 0.014, 0, -a, Math.atan2(0.98, 0.55)), IRON);
        cols.add(M(cx + x, cy - 0.15, cz + z, 0.012, 0.3, 0.012), IRON);
        lantern(cx + x, cy - 0.5, cz + z, 1.15);
      }
      cols.add(M(cx, cy + 0.12, cz, 0.014, 0.86, 0.014), IRON);
      lantern(cx, cy - 0.9, cz, 1.7);
      // apliques a los lados del sofá
      for (const s of [-1, 1]) { lantern(s * 3.92, 2.75, -10.9, 1.3); wood.add(M(s * 4.06, 3.05, -10.9, 0.26, 0.06, 0.06), IRON); }
    })();
    noSh(glow(room, 0xff9a3c, 6.4, chand.x, chand.y - 0.6, chand.z, 0.55));
    // dos faroles colgados de la bóveda de la sala
    for (const z of [ZS[1], ZS[3]]) { cols.add(M(0, (5.95 + WH + VR) / 2, z, 0.02, WH + VR - 5.95, 0.02), IRON); lantern(0, 5.4, z, 2.3); noSh(glow(room, 0xffa64a, 3.8, 0, 5.4, z, 0.5)); }

    // ---------------------------------------------------------------- el arco de enredadera con flores moradas
    const AP = AR + 0.15, AZF = Z0 + 0.3;
    const archPt = (s, off) => { const Lp = AS, La = Math.PI * AP, d = s * (2 * Lp + La); if (d < Lp) return [-(AP + off), d]; if (d > Lp + La) return [AP + off, Lp - (d - Lp - La)]; const a = (d - Lp) / AP; return [-(AP + off) * Math.cos(a), AS + (AP + off) * Math.sin(a)]; };
    (() => {
      const pts = []; for (let k = 0; k <= 18; k++) { const a = Math.PI * k / 18; pts.push(new T.Vector3(-AP * Math.cos(a), AS + AP * Math.sin(a), AZF)); }
      add(room, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 36, 0.3, 8), woodA);
      for (const s of [-1, 1]) { cols.add(M(s * AP, AS / 2, AZF, 0.3, AS, 0.3), WOOD.col); wood.add(M(s * AP, 0.14, AZF, 0.84, 0.28, 0.84), WOOD.post); wood.add(M(s * AP, AS, AZF, 0.76, 0.16, 0.76), WOOD.top); }
      // tallos leñosos que se trenzan
      const stems = [[], []];
      for (let v = 0; v < 7; v++) {
        const p = [], ph = rr(0, 6), f = rr(9, 15), b = [0.1, -0.22, 0.3, 0, -0.34, 0.36, 0.2][v], zb = [0.36, 0.26, 0.2, 0.42, 0.1, 0.05, 0.3][v];
        for (let i = 0; i <= 46; i++) { const s = i / 46, q = archPt(s, b + 0.16 * Math.sin(s * f + ph)); p.push(new T.Vector3(q[0], Math.max(0.03, q[1]), AZF + zb + 0.07 * Math.sin(s * f * 1.7 + ph * 2))); }
        stems[v % 2].push(new T.TubeGeometry(new T.CatmullRomCurve3(p), 90, v < 2 ? 0.1 : v < 4 ? 0.06 : 0.04, 5));
      }
      add(room, merge(stems[0]), lam(0x3e2e18)); add(room, merge(stems[1]), lam(0x2e4a20));
      // hojas de hiedra (seis triángulos) y flores de cinco pétalos
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute([0, -0.04, 0.45, 0, 0, 0, -0.55, 0.1, 0.35, -0.2, 0.03, 0.6, 0, 0, 1.1, 0.2, 0.03, 0.6, 0.55, 0.1, 0.35], 3));
      lg.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 1]); lg.computeVertexNormals();
      const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute([0.5, 0, -0.03, 0, 0, 0, 0.55, 0.32, 0.07, 1, 0, 0.18, 0.55, -0.32, 0.07], 3));
      pg.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]); pg.computeVertexNormals();
      const leaves = mk(lg, lam(0xffffff, { side: T.DoubleSide, emissive: 0x070f06 }), 2700);
      const petals = mk(pg, lam(0xffffff, { side: T.DoubleSide, emissive: 0x1c0c34 }), 1000);
      const LEAF = [0x1f4a22, 0x2a5a2a, 0x24502a, 0x356b33, 0x1a3d1e, 0x3f7a3a, 0x2f6230, 0x47823c], PURP = [0x7a3fd8, 0x9156ee, 0x6a30c8, 0xa877f6, 0x8446e2, 0x5f2ab8];
      const fm = new T.Matrix4(), pm = new T.Matrix4(), rz = new T.Matrix4(), tq = new T.Quaternion(), te = new T.Euler(), tv = new T.Vector3(), one = new T.Vector3(1, 1, 1);
      const leaf = (x, y, z, s, back) => leaves.add(M(x, y, z, s * rr(0.8, 1.1), s, s * rr(0.85, 1.15), Math.PI / 2 + rr(-0.75, 0.75) + (back ? Math.PI : 0), rr(-1.5, 1.5), rr(-0.6, 0.6)), pick(LEAF));
      function flower(x, y, z, s) {
        te.set(rr(-0.5, 0.5), rr(-0.6, 0.6), rr(0, 6.28)); tq.setFromEuler(te); fm.compose(tv.set(OX + x, y, OZ + z), tq, one);
        const col = pick(PURP);
        for (let i = 0; i < 5; i++) { rz.makeRotationZ(i * 1.2566); pm.multiplyMatrices(fm, rz).multiply(mat4(0.012 * s, 0, 0, 0.15 * s, 0.15 * s, 0.15 * s, 0, -0.32, 0)); petals.add(pm, col); }
        pm.multiplyMatrices(fm, mat4(0, 0, 0.03 * s, 0.03 * s, 0.03 * s, 0.026 * s)); hearts.add(pm, 0xffdc6a);
      }
      const around = (s, spread) => { const phi = rr(-2.2, 2.2), front = phi > -1.6 && phi < 1.6, q = archPt(s, 0.46 * Math.sin(phi) * spread + rr(-0.1, 0.1)); return [q[0], Math.max(0.06, q[1]), AZF + 0.42 * Math.cos(phi) * (front ? 1 : 0.5) + rr(0, 0.14), !front]; };
      for (let i = 0; i < 1650; i++) { const p = around(rnd(), 1); leaf(p[0], p[1], p[2], rr(0.15, 0.27), p[3]); }
      for (let i = 0; i < 330; i++) { const s = rr(0.18, 0.82), q = archPt(s, rr(0.3, 1.0)); leaf(q[0], q[1], AZF + rr(-0.12, 0.3), rr(0.16, 0.27)); }       // corona más ancha arriba
      for (const sx of [-1, 1]) for (let i = 0; i < 95; i++) leaf(sx * (AP + rr(-0.75, 0.85)), rr(0.04, 1.1) * rr(0.3, 1), AZF + rr(0, 0.8), rr(0.15, 0.27)); // matas al pie
      for (let i = 0; i < 124; i++) { const p = around(i / 124 + rr(-0.006, 0.006), 0.95); flower(p[0], p[1], p[2] + (p[3] ? -0.14 : 0.14), rr(0.65, 1.15)); }
      // guías que cuelgan del arco
      for (let k = 0; k < 11; k++) {
        const s = rr(0.24, 0.76), q = archPt(s, -0.42), len = rr(0.4, 1.3), ph = rr(0, 6); let x = q[0], y = q[1];
        for (let d = 0; d < len; d += 0.1) { x += Math.sin(d * 4 + ph) * 0.03; leaf(x, y - d, AZF + 0.05 + Math.sin(d * 3 + ph) * 0.05, rr(0.12, 0.2)); }
        if (rnd() < 0.75) flower(x, y - len - 0.05, AZF + 0.12, 0.9);
      }
      leaves.done(); petals.done();
    })();

    // ---------------------------------------------------------------- la puerta redonda en el muro de piedra (chaflán oeste; salida al jardín)
    const DY = 1.62, DR = 1.25;
    const dPt = (u, w) => [-CMX + CDX * u + CDZ * w, CMZ - CDZ * u + CDX * w];     // punto del cuarto a `u` a lo largo del muro (hacia el arco) y `w` hacia adentro
    (() => {
      const g = new T.Group(); g.position.set(-CMX, 0, CMZ); g.rotation.y = CYAW; room.add(g);
      add(g, tile(new T.PlaneGeometry(CL - 0.5, 3.95, 6, 5), 2.1, 1.6), stoneMat, 0, 1.975, 0.03);
      add(g, new T.TorusGeometry(DR + 0.2, 0.22, 8, 30), woodA, 0, DY, 0.12);
      add(g, new T.TorusGeometry(DR + 0.01, 0.075, 6, 30), woodD, 0, DY, 0.26);
      noSh(add(g, new T.CircleGeometry(DR, 30), basic(0xffffff, { map: gardenTex, fog: false }), 0, DY, 0.05));
      // hoja de tablones abierta hacia adentro, con las bisagras del lado del arco
      const hinge = new T.Group(); hinge.position.set(DR, DY, 0.2); hinge.rotation.y = 1.2; g.add(hinge);
      const leafGeo = new T.CylinderGeometry(DR - 0.02, DR - 0.02, 0.14, 30); leafGeo.rotateY(Math.PI / 2); leafGeo.rotateX(Math.PI / 2);
      const dm = lam(0xffffff, { map: doorTex });
      add(hinge, leafGeo, [woodD, dm, dm], -DR, 0, 0);
      const ring = add(hinge, new T.TorusGeometry(0.15, 0.03, 6, 14), iron, -DR * 1.62, -0.05, -0.1); ring.rotation.x = 0.25;
      const st = add(g, new T.CylinderGeometry(1.5, 1.62, 0.26, 14), lam(0xb8ac98, { map: stoneTex }), 0, 0.13, 0.3); st.scale.z = 0.42;
      // marco de madera en arco sobre el muro de piedra y repisa alta con libros
      frame(-CMX, CMZ, CYAW);
      valance.add(L(0, 3.02, 0.03, CL - 0.5, 1.5, 3), WOOD.top);
      wood.add(L(0, 3.98, 0.3, CL - 0.5, 0.12, 0.6), WOOD.post);
      for (let i = 0; i < 3; i++) { const p = dPt(DR - 0.91 * (0.3 + i * 0.3), 0.2 + 2.33 * (0.3 + i * 0.3)); api.colliders.push({ x: OX + p[0], z: OZ + p[1], r: 0.26 }); }      // la hoja abierta
    })();
    bay(-CMX, CMZ, CYAW, CL - 1.15, { base: 4.02, rows: 3, div: 1 });
    // el conejo no atraviesa los chaflanes
    for (let u = -CL / 2 + 0.3; u < CL / 2; u += 0.85) { const a = dPt(u, 0); api.colliders.push({ x: OX + a[0], z: OZ + a[1], r: 0.72 }, { x: OX - a[0], z: OZ + a[1], r: 0.98 }); }
    const dGlow = dPt(0, 0.9), dPool = dPt(0, 2.2), dLight = dPt(0, 1.5);
    noSh(glow(room, 0xdff0a0, 4.8, dGlow[0], DY + 0.1, dGlow[1], 0.36));
    pool(dPool[0], dPool[1], 3.8, 5, 0xc8e890, 0.3, CYAW);

    // ---------------------------------------------------------------- el atril tallado y el poemario
    const LX = 2.3, LZ = -3.7, LYAW = -0.62, LS = 1;
    const fx = Math.sin(LYAW), fz = Math.cos(LYAW);                              // hacia donde mira el atril
    const bookGlow = noSh(glow(room, 0xa860ff, 4.6, LX + fx * 0.5, 2.6, LZ + fz * 0.5, 0.5));
    let coverMat = null;
    (() => {
      const g = new T.Group(); g.position.set(LX, 0, LZ); g.rotation.y = LYAW; g.scale.setScalar(LS); room.add(g);
      frame(LX, LZ, LYAW, 0, LS);
      // base de dos escalones con patas de voluta
      wood.add(L(0, 0.08, 0, 1.6, 0.16, 1.12), WOOD.dark); wood.add(L(0, 0.23, 0, 1.3, 0.14, 0.9), WOOD.col);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) cols.add(L(sx * 0.78, 0.12, sz * 0.46, 0.12, 0.26, 0.12, Math.PI / 2, 0, 0), WOOD.top);
      // pedestal: silueta de copa, con un tablero rehundido y volutas
      const prof = [[0.5, 0.3], [0.53, 0.4], [0.42, 0.54], [0.3, 0.77], [0.26, 0.98], [0.3, 1.18], [0.42, 1.35], [0.52, 1.47], [0.5, 1.56]], n = prof.length;
      const sh = new T.Shape(); sh.moveTo(-prof[0][0], prof[0][1]); sh.lineTo(prof[0][0], prof[0][1]);
      sh.splineThru(prof.slice(1).map(([x, y]) => new T.Vector2(x, y)));
      sh.lineTo(-prof[n - 1][0], prof[n - 1][1]);
      sh.splineThru(prof.slice(0, n - 1).reverse().map(([x, y]) => new T.Vector2(-x, y)));
      const ped = new T.ExtrudeGeometry(sh, { depth: 0.56, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 14 }); ped.translate(0, 0, -0.28);
      add(g, ped, woodA);
      const pan = ped.clone(); pan.scale(0.7, 0.8, 1.08); pan.translate(0, 0.186, 0); add(g, pan, woodD);
      for (const s of [-1, 1]) for (const z of [-1, 1]) {
        cols.add(L(s * 0.36, 0.52, z * 0.31, 0.15, 0.08, 0.15, Math.PI / 2, 0, 0), WOOD.top); cols.add(L(s * 0.36, 0.52, z * 0.35, 0.06, 0.06, 0.06, Math.PI / 2, 0, 0), WOOD.dark);
        cols.add(L(s * 0.38, 1.36, z * 0.31, 0.12, 0.08, 0.12, Math.PI / 2, 0, 0), WOOD.top); cols.add(L(s * 0.38, 1.36, z * 0.35, 0.05, 0.06, 0.05, Math.PI / 2, 0, 0), WOOD.dark);
      }
      wood.add(L(0, 1.62, 0, 1.2, 0.12, 0.8), WOOD.top);
      // cuña que sostiene el tablero inclinado
      const tilt = 0.9, ws = new T.Shape(); ws.moveTo(0.4, 1.68); ws.lineTo(0.4, 1.74); ws.lineTo(-0.4, 2.748); ws.lineTo(-0.4, 1.68); ws.lineTo(0.4, 1.68);
      const wedge = new T.ExtrudeGeometry(ws, { depth: 1.1, bevelEnabled: false }); wedge.rotateY(-Math.PI / 2); wedge.translate(0.55, 0, 0);
      add(g, wedge, woodD);
      // tablero con su pestaña y, encima, el libro: tapas moradas con oro, hojas crema
      frameM.multiply(mat4(0, 2.317, 0, 1, 1, 1, tilt, 0, 0));
      wood.add(L(0, 0, 0, 1.56, 0.1, 1.5), WOOD.col); wood.add(L(0, 0.1, 0.72, 1.56, 0.2, 0.1), WOOD.top);
      box.add(L(0, 0.075, -0.02, 1.26, 0.05, 1.36), 0x4a1c96); box.add(L(0.02, 0.215, -0.02, 1.16, 0.24, 1.27), 0xf0deb0); box.add(L(-0.63, 0.215, -0.02, 0.06, 0.34, 1.36), 0x4a1c96);
      coverMat = basic(0xffffff, { map: coverTex, fog: false });
      const side = lam(0x4a1c96, { emissive: 0x1c0840 });
      const desk = new T.Group(); desk.position.set(0, 2.317, 0); desk.rotation.x = tilt; g.add(desk);
      add(desk, new T.BoxGeometry(1.26, 0.05, 1.36), [side, side, coverMat, side, side, side], 0, 0.36, -0.02);
      api.colliders.push({ x: OX + LX, z: OZ + LZ, r: 0.72 });
    })();
    pool(LX + fx * 0.8, LZ + fz * 0.8, 5, 5, 0x9048ff, 0.24);
    api.pois.push({ x: OX + LX + fx * 1.6, z: OZ + LZ + fz * 1.6, r: 2.3, verb: 'Abrir', label: 'el poemario', kicker: 'La biblioteca secreta', title: 'Donde el amor se desviste',
      body: 'El poemario de Haad, página por página.', link: 'https://haad.world/#section-poemario', linkText: 'Abrir el poemario', view: 'section-poemario', book: true });
    api.label('El poemario', OX + LX, 3.8, OZ + LZ, 0.9);

    // ---------------------------------------------------------------- muro de la ventana: ventana redonda, rayos y escritorio
    await api.respiro();
    let shaft;
    (() => {
      const wy = 4.1, zw = Z1 - 0.04;
      const disc = noSh(add(room, new T.CircleGeometry(1.5, 30), basic(0xffffff, { map: duskTex, fog: false }), 0, wy, zw)); disc.rotation.y = Math.PI;
      add(room, G(new T.TorusGeometry(1.58, 0.16, 8, 30), 0, wy, zw - 0.06), woodA);
      for (let i = 0; i < 4; i++) wood.add(M(0, wy, zw - 0.06, 3.1, 0.085, 0.07, 0, 0, i * Math.PI / 4), WOOD.dark);
      for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; wood.add(M(Math.cos(a) * 0.62, wy + Math.sin(a) * 0.62, zw - 0.06, 0.2, 0.07, 0.07, 0, 0, a + Math.PI / 2), WOOD.dark); }
      noSh(glow(room, 0xffd9a0, 6.5, 0, wy, Z1 - 0.6, 0.3));
      // rayos de luz con polvo: tres planos cruzados que bajan hasta el piso
      const dir = new T.Vector3(0, wy - 0.1, Z1 - 0.2 - 4.2), len = dir.length();
      shaft = add(room, merge([0.5, -0.6, 1.5].map((ry) => G(new T.PlaneGeometry(3.0, len), 0, 0, 0, 0, ry, 0))), basic(0xffe6b8, { map: tex.ray, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), 0, (wy + 0.1) / 2, (Z1 - 0.2 + 4.2) / 2);
      shaft.rotation.x = Math.atan2(dir.z, dir.y); shaft.renderOrder = 3; noSh(shaft);
      pool(0, 4.3, 4.6, 6.4, 0xffdfae, 0.26);
      // escritorio con libro abierto, vela, tintero y pluma
      wood.add(M(0, 1.02, 9.02, 3.3, 0.1, 1.15), WOOD.col);
      for (const sx of [-1, 1]) wood.add(M(sx * 1.5, 0.49, 9.02, 0.12, 0.98, 1), WOOD.dark);
      wood.add(M(0, 0.7, 9.5, 2.9, 0.5, 0.06), WOOD.dark);
      for (const s of [-1, 1]) box.add(M(-0.5 + s * 0.215, 1.1, 8.95, 0.42, 0.04, 0.58, 0, 0, -s * 0.13), CREAM);
      cols.add(M(1.05, 1.095, 9.1, 0.16, 0.05, 0.16), 0xb8892a); cols.add(M(1.05, 1.29, 9.1, 0.05, 0.34, 0.05), CREAM);
      hearts.add(M(1.05, 1.53, 9.1, 0.05, 0.095, 0.05), 0xffe09a);
      cols.add(M(0.35, 1.13, 9.25, 0.08, 0.12, 0.08), IRON);
      caps.add(M(0.42, 1.42, 9.2, 0.035, 0.62, 0.035, 0.25, 0, -0.5), 0xf0ece0);
      // banqueta
      cols.add(M(0.5, 0.66, 7.75, 0.45, 0.14, 0.45), VEL);
      for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.4; cols.add(M(0.5 + Math.cos(a) * 0.28, 0.3, 7.75 + Math.sin(a) * 0.28, 0.04, 0.62, 0.04, Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18), WOOD.dark); }
      api.colliders.push({ x: OX + 0.5, z: OZ + 7.75, r: 0.44, top: 0.73 }); api.platforms.push({ x: OX + 0.5, z: OZ + 7.75, r: 0.5, top: 0.73 });
    })();

    // ---------------------------------------------------------------- escalera de biblioteca, globo y pilas de tomos para trepar
    (() => {
      // escalera apoyada en la estantería del este
      const zc = (ZS[1] + ZS[2]) / 2 - 0.2, x0 = 6.3, x1 = 7.12, h = 5.7, ang = Math.atan2(x1 - x0, h), len = Math.hypot(x1 - x0, h);
      for (const dz of [-0.3, 0.3]) wood.add(M((x0 + x1) / 2, h / 2, zc + dz, 0.08, len, 0.1, 0, 0, -ang), WOOD.col);
      for (let y = 0.42; y < h - 0.2; y += 0.44) wood.add(M(x0 + (x1 - x0) * y / h, y, zc, 0.07, 0.05, 0.62, 0, 0, -ang), WOOD.top);
      // globo terráqueo
      const gx = -4.9, gz = 6.9;
      cols.add(M(gx, 0.05, gz, 0.46, 0.1, 0.46), WOOD.dark); cols.add(M(gx, 0.55, gz, 0.07, 0.95, 0.07), WOOD.col);
      add(room, G(new T.TorusGeometry(0.66, 0.035, 6, 24, Math.PI * 1.1), gx, 1.62, gz, 0, 0, -Math.PI / 2 - 0.15), brass);
      const ball = add(room, new T.SphereGeometry(0.58, 18, 12), lam(0xffffff, { map: globeTex }), gx, 1.62, gz); ball.rotation.z = 0.4;
      api.colliders.push({ x: OX + gx, z: OZ + gz, r: 0.62 });
      api.tickers.push((t) => { ball.rotation.y = t * 0.25; });
      // tomos gigantes apilados: cuatro escalones hasta la nota de arriba
      const TOME = [0x7a1c1c, 0x24452c, 0x1f2f55, 0x5a3a22, 0x4a2468, 0x8a6a2a, 0x6b1f2a, 0x1f5560];
      [[3.9, 7.35, 3], [5.35, 7.2, 6], [5.5, 5.55, 9], [5.4, 3.9, 12]].forEach(([x, z, n]) => {
        let y = 0;
        for (let i = 0; i < n; i++) {
          const th = 0.23, w = rr(1.36, 1.56), d = rr(1.04, 1.18), col = pick(TOME);
          frame(x + rr(-0.07, 0.07), z + rr(-0.07, 0.07), rr(-0.5, 0.5), y);
          box.add(L(0, th / 2, 0, w - 0.08, th - 0.07, d - 0.08), 0xd8cba6);
          box.add(L(0, 0.0175, 0, w, 0.035, d), col); box.add(L(0, th - 0.0175, 0, w, 0.035, d), col); box.add(L(-w / 2 + 0.02, th / 2, 0, 0.04, th, d), col);
          y += th;
        }
        api.colliders.push({ x: OX + x, z: OZ + z, r: 0.74, top: y }); api.platforms.push({ x: OX + x, z: OZ + z, r: 0.84, top: y });
      });
      // algunos libros sueltos por el piso
      [[-5.6, 3.4, 0.4], [-5.2, 3.9, -0.9], [1.9, 7.9, 0.2], [-2.6, -5.6, 1.1], [4.3, -1.9, -0.4]].forEach(([x, z, r]) => { frame(x, z, r); const c = pick(TOME); box.add(L(0, 0.07, 0, 0.62, 0.14, 0.46), c); box.add(L(0.02, 0.07, 0, 0.6, 0.1, 0.42), 0xd8cba6); });
    })();

    // ---------------------------------------------------------------- libros que vuelan (instancias animadas)
    const fly = mk(new T.BoxGeometry(1, 1, 1), lam(0xffffff, { emissive: 0x241a10 }), 40), flock = [];
    (() => {
      const COVER = [0x7a1c1c, 0x24452c, 0x1f2f55, 0x4a2468, 0x8a5a2e, 0x6b1f2a, 0x1f5560, 0x8a6a2a];
      const defs = [  // [cx, cz, rx, rz, y, velocidad, fase, tamaño]  (los tres primeros rondan el arco, como en la pintura)
        [-4.3, -5.5, 0.5, 0.4, 4.2, 0.5, 0.0, 1.15], [4.3, -5.9, 0.5, 0.5, 4.5, 0.45, 2.1, 1.15], [3.2, -6.5, 0.4, 0.4, 3.5, 0.4, 4.4, 0.9],
        [0, 1.2, 5.2, 5.6, 4.6, 0.24, 0.6, 1.0], [0, 0.6, 3.6, 6.4, 5.7, -0.2, 2.4, 0.9], [0.4, 2.2, 4.6, 3.4, 6.3, 0.3, 4.0, 1.1],
        [-1, -1.5, 2.6, 3.2, 4.2, -0.33, 1.3, 0.85], [0, 3.4, 5.6, 3.0, 5.2, 0.17, 5.1, 1.0]];
      defs.forEach((d, i) => {
        const root = new T.Object3D(), parts = [];
        for (const s of [-1, 1]) {
          const wing = new T.Object3D(); root.add(wing);
          const pg = new T.Object3D(); pg.position.set(s * 0.25, 0.03, 0); pg.scale.set(0.46, 0.07, 0.66); wing.add(pg);
          const cv = new T.Object3D(); cv.position.set(s * 0.26, -0.015, 0); cv.scale.set(0.52, 0.025, 0.72); wing.add(cv);
          parts.push({ o: pg, wing, s }, { o: cv, wing, s });
        }
        const col = COVER[i % COVER.length];
        parts.forEach((p, k) => fly.add(M(0, -50, 0, 0.01, 0.01, 0.01), k % 2 ? col : 0xf2e6c6));
        root.scale.setScalar(d[7] * 1.15); flock.push({ d, root, parts, base: i * 4 });
      });
      fly.done();
    })();

    // ---------------------------------------------------------------- motas de polvo, chispas del libro y resplandores
    const DUST = 70, dustBase = [], dustPos = [];
    for (let i = 0; i < DUST; i++) { const inShaft = i < 28, b = inShaft ? [rr(-1.3, 1.3), rr(0.4, 4), rr(3, 9)] : [rr(-6, 6), rr(0.6, 5.6), rr(-12, 8.5)]; dustBase.push([b[0], b[1], b[2], rnd() * 6.28, rr(0.15, 0.4)]); dustPos.push(b); }
    const dust = points(dustPos, 0.12, 0xffe2b0, 0.7);
    const SPK = 26, spkBase = [], spkPos = [];
    for (let i = 0; i < SPK; i++) { spkBase.push([rr(-0.55, 0.55), rnd(), rr(-0.5, 0.5), rr(0.25, 0.6)]); spkPos.push([LX, 2.6, LZ]); }
    const sparks = points(spkPos, 0.2, 0xd9a8ff, 0.95);
    points(cores, 2.1, 0xff9a40, 0.9);
    points(spots, 1.2, 0xffb860, 0.9);
    points(candles, 0.85, 0xffb050, 0.95);
    points([[1.05, 1.56, 9.1]], 1.1, 0xffc878, 0.9);

    // ---------------------------------------------------------------- luces (cuatro puntos; el resto es pintura y resplandor)
    const light = (color, i, dist, decay, x, y, z) => { const l = new T.PointLight(color, i, dist, decay); l.position.set(OX + x, y, OZ + z); scene.add(l); return l; };
    const lChand = light(0xffb070, 1.35, 18, 1.4, chand.x, chand.y - 1.0, chand.z + 0.7);
    const lBook = light(0xb070ff, 1.1, 8.5, 1.3, LX + fx * 1.0, 2.9, LZ + fz * 1.0);
    const lHall = light(0xffc488, 0.95, 18, 1.3, 0, 4.6, 4.6);
    const lDoor = light(0xdff5b0, 1.0, 9.5, 1.3, dLight[0], 1.9, dLight[1]);

    // ---------------------------------------------------------------- entrada, salida, notas y letreros
    // llega mirando al arco, con la puerta a la izquierda y el atril a la derecha; en pantalla vertical, desde más atrás para que quepan el arco y el atril
    const vert = () => { const el = document.getElementById('j3-game') || document.getElementById('game') || document.documentElement; return el.clientHeight > el.clientWidth; };
    const ENTRY = { get x() { return OX + (vert() ? -0.5 : -1.8); }, get z() { return OZ + (vert() ? 1.6 : -2.4); }, get yaw() { return vert() ? 3.02 : 2.84; }, get cam() { return vert() ? -0.12 : -0.3; }, pitch: 0.16 };
    api.places.bibliotecaDentro = ENTRY;
    const ex = dPt(-0.25, 1.3), exL = dPt(0, 0.35);
    api.pois.push({ x: OX + ex[0], z: OZ + ex[1], r: 1.9, verb: 'Volver', label: 'al jardín', kicker: 'Por la puerta redonda', title: 'El jardín de ajedrez', body: 'La puerta redonda lleva de vuelta al jardín de ajedrez.',
      do: () => api.travel(api.places.bibliotecaFuera) });
    api.label('Salida al jardín', OX + exL[0], 3.55, OZ + exL[1], 0.85);
    api.addNote(OX + 0.3, OZ + 4.5, 0.2);          // en el rayo de luz de la ventana
    api.addNote(OX, OZ + SZ + 0.05, 1.0);          // sobre el sofá (hay que subirse o saltar)
    api.addNote(OX + 5.4, OZ + 3.9, 3.1);          // en lo alto de la pila de tomos

    wood.done(); cols.done(); box.done(); books.done(); valance.done(); glass.done(); caps.done(); hearts.done();
    // nada de este cuarto proyecta sombra del sol (adentro el sol vale 0)
    room.traverse((o) => { o.userData.noShadow = true; }); for (const im of insts) im.userData.noShadow = true;
    // ---------------------------------------------------------------- vida del cuarto
    let shown = true;
    const dpos = dust.geometry.attributes.position, spos = sparks.geometry.attributes.position;
    api.tickers.push((t, dt) => {
      const P = api.P, here = P.x > 80 && P.x < 120 && P.z > 80 && P.z < 120;
      if (here !== shown) { shown = here; room.visible = here; for (const im of insts) im.visible = here; }
      if (!here) return;
      // al llegar por la puerta la cámara baja a la altura de los ojos (el motor la deja siempre en 0.3)
      const cam = api.cam;
      if (P.x === ENTRY.x && P.z === ENTRY.z && cam.pitch === 0.3) cam.pitch = ENTRY.pitch;
      // si detrás del conejo no hay sitio (un muro, una estantería), la cámara gira alrededor de él hasta tenerlo
      const R = 3.2 * Math.cos(cam.pitch), fit = (yaw) => camIn(P.x + Math.sin(yaw) * R, P.z + Math.cos(yaw) * R);
      if (!fit(cam.yaw)) {
        let need = 0;
        for (let a = 0.06; a < 3.2 && !need; a += 0.06) need = fit(cam.yaw + a) ? a : fit(cam.yaw - a) ? -a : 0;
        if (need) {
          let lo = Math.abs(need) - 0.06, hi = Math.abs(need); const sg = Math.sign(need);
          for (let i = 0; i < 5; i++) { const mid = (lo + hi) / 2; if (fit(cam.yaw + sg * mid)) hi = mid; else lo = mid; }
          cam.yaw += sg * Math.min(hi, dt * 4.5); cam.recenter = false;
        }
      }
      // el rayo de la ventana se desvanece cuando la cámara se le mete dentro (de cerca solo sería un velo con el borde a la vista)
      {
        const cur = cam.cur || 6, cp = Math.cos(cam.pitch), cx = P.x - OX + Math.sin(cam.yaw) * cp * cur, cy = P.y + 1.35 + Math.sin(cam.pitch) * cur, cz = P.z - OZ + Math.cos(cam.yaw) * cp * cur;
        const k = Math.min(1, Math.max(0, ((4.1 - cy) * 4.0 + (Z1 - 0.2 - cz) * 5.6) / 47.36)), dy = cy - 4.1 + 4.0 * k, dz = cz - (Z1 - 0.2) + 5.6 * k;
        shaft.material.opacity = 0.3 * smooth(1.7, 3.3, Math.hypot(cx, dy, dz));
      }
      // libros: vuelan en óvalos y aletean
      for (const b of flock) {
        const d = b.d, a = t * d[5] + d[6], x = d[0] + Math.cos(a) * d[2], z = d[1] + Math.sin(a) * d[3], hover = d[2] < 1;
        b.root.position.set(OX + x, d[4] + Math.sin(t * 1.1 + d[6]) * 0.3, OZ + z);
        b.root.rotation.set(Math.sin(t * 0.9 + d[6]) * 0.18, hover ? d[6] + Math.sin(t * 0.4 + d[6]) * 0.6 : Math.atan2(-Math.sin(a) * d[2] * d[5], Math.cos(a) * d[3] * d[5]), Math.sin(t * 0.7 + d[6]) * 0.12, 'YXZ');
        const flap = 0.42 + 0.4 * Math.sin(t * (hover ? 3.2 : 4.6) + d[6] * 3);
        b.parts.forEach((p) => { p.wing.rotation.z = p.s * flap; });
        b.root.updateMatrixWorld(true);
        b.parts.forEach((p, k) => fly.im.setMatrixAt(b.base + k, p.o.matrixWorld));
      }
      fly.im.instanceMatrix.needsUpdate = true;
      // polvo y chispas
      for (let i = 0; i < DUST; i++) { const b = dustBase[i]; dpos.setXYZ(i, b[0] + Math.sin(t * b[4] + b[3]) * 0.5, b[1] + Math.sin(t * b[4] * 0.7 + b[3] * 2) * 0.35, b[2] + Math.cos(t * b[4] * 0.8 + b[3]) * 0.5); }
      dpos.needsUpdate = true;
      for (let i = 0; i < SPK; i++) { const b = spkBase[i], k = (b[1] + t * b[3] * 0.5) % 1; spos.setXYZ(i, LX + fx * 0.3 + b[0] * (1 + k * 0.6) + Math.sin(t * 2 + i) * 0.05, 2.3 + k * 2.2, LZ + fz * 0.3 + b[2] * (1 + k * 0.6)); }
      spos.needsUpdate = true;
      // el poemario respira; las llamas tiemblan
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.7);
      bookGlow.material.opacity = 0.4 + 0.2 * pulse; bookGlow.scale.setScalar(4.3 + 0.7 * pulse); coverMat.color.setScalar(0.86 + 0.14 * pulse); lBook.intensity = 0.95 + 0.3 * pulse;
      lChand.intensity = 1.35 + 0.06 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 14.3); lHall.intensity = 0.95 + 0.03 * Math.sin(t * 7.7 + 1);
    });
  }
});
