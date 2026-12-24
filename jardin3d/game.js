/* El jardín de Haad en 3D.
   Three.js r128. El conejo, los hongos y las piezas se construyen por código; árboles, rocas y faroles son modelos libres (CC0).
   Coordenadas: +x derecha (este), -z al fondo (norte). El conejo arranca al sur y camina hacia -z.
   Vive solo (index.html) o dentro del sitio de Haad (window.JARDIN_CFG.site): allí reemplaza al jardín plano,
   abre las secciones del sitio desde sus puertas y usa su mapa, sus medallas y su libro de poemas. */
(() => {
'use strict';
const CFG = Object.assign({ site: false, base: '', paint: 'assets/', web: 'https://haad.world/', mount: '#j3-root', fallback: '' }, window.JARDIN_CFG || {});
if (window.JARDIN_CFG) window.JARDIN_CFG.vivo = true;      // aviso para index.html: este archivo bajó y el navegador lo entiende
const mount = document.querySelector(CFG.mount);
if (!mount) return;
const TEMPLATE = (site) => `
<div class="j3-stage${site ? ' j3-site' : ''}" id="j3-stage">
  <canvas id="j3-game" tabindex="0" aria-label="El jardín de Haad en tres dimensiones: un conejo morado recorre el bosque de hongos, el jardín de ajedrez, el bosque de los relojes y la biblioteca secreta"></canvas>
  <div class="j3-vig" aria-hidden="true"></div>
  <div class="j3-labels" id="j3-labels" aria-hidden="true"></div>
  ${site ? '' : '<div class="j3-zone" id="j3-zone" aria-live="polite"></div>'}
  <div class="j3-top" id="j3-top">
    <span class="j3-pill j3-notes" id="j3-notes" title="Notas encontradas"><b>&#9834;</b><span id="j3-notesCount">0 / 12</span></span>
    <button type="button" class="j3-pill" id="j3-btnRes" aria-label="Cambiar la calidad de imagen"><span class="j3-lbl">Imagen: </span><span id="j3-resName"></span></button>
    <button type="button" class="j3-pill" id="j3-btnSound" aria-pressed="true"><span class="j3-lbl">Sonido: </span><span id="j3-soundName">sí</span></button>
  </div>
  <button type="button" class="j3-prompt" id="j3-prompt" hidden><kbd id="j3-promptKey">E</kbd><span id="j3-promptText"></span></button>
  ${site ? '' : '<p class="j3-keys" id="j3-keys"><b>WASD</b> o flechas: moverse &nbsp;·&nbsp; <b>Espacio</b>: saltar &nbsp;·&nbsp; <b>E</b>: acción &nbsp;·&nbsp; <b>Q</b>: cámara detrás &nbsp;·&nbsp; arrastra para mirar</p>'}
  <div class="j3-stick" id="j3-stick" hidden><i id="j3-stickKnob"></i></div>
  <div class="j3-touch" id="j3-touch"><button type="button" class="j3-tbtn" id="j3-btnCam">Cámara</button><button type="button" class="j3-tbtn j3-big" id="j3-btnJump">Saltar</button></div>
  ${site ? '' : `<section class="j3-title" id="j3-title">
    <img class="j3-logo" src="${CFG.paint}logo.webp" alt="Haad" width="132" height="47">
    <p class="j3-eyebrow">Vista previa</p>
    <h1>El jardín, ahora en 3D</h1>
    <p class="j3-lead">El conejo morado y los cuatro lugares de haad.world, convertidos en un mundo que se recorre: corre, salta, entra por las puertas y busca las notas doradas.</p>
    <button type="button" class="j3-play" id="j3-btnPlay">Entrar al jardín</button>
    <p class="j3-how" id="j3-how">Teclado: WASD o flechas, Espacio y E. También funciona con control de consola y en el celular.</p>
  </section>`}
  <div class="j3-panel" id="j3-panel" hidden role="dialog" aria-modal="true" aria-labelledby="j3-panelTitle">
    <div class="j3-card" id="j3-card">
      <img id="j3-panelImg" alt="" hidden>
      <p class="j3-kicker" id="j3-panelKicker"></p>
      <h2 id="j3-panelTitle"></h2>
      <p class="j3-body" id="j3-panelBody"></p>
      <div class="j3-row"><a class="j3-btn j3-main" id="j3-panelLink" href="#" target="_blank" rel="noopener" hidden></a><button type="button" class="j3-btn" id="j3-panelClose">Seguir explorando</button></div>
    </div>
  </div>
  <div class="j3-nogl" id="j3-nogl" hidden>Este navegador no pudo abrir los gráficos 3D. Prueba en Chrome, Safari o Edge actualizados.</div>
</div>`;
// Dentro del sitio, el mundo se arma por partes y entre una y otra la página respira: de un solo tirón, un teléfono dejaba la portada congelada unos tres segundos.
// Con la portada a la vista se usan los ratos libres del navegador; en cuanto alguien toca «Entrar», se sigue casi de corrido. Fuera del sitio se arma de una vez.
const conClase = (id, c) => { const el = document.getElementById(id); return !!el && el.classList.contains(c); };
const apura = () => conClase('view-world', 'active') || conClase('entry', 'leaving');      // ya está en el jardín, o acaba de tocar «Entrar»
let parte0 = 0;
const respiro = !CFG.site ? () => null : () => {
  const ya = apura();
  if (performance.now() - parte0 < (ya ? 45 : 16)) return null;
  return new Promise((r) => { const sigue = () => { parte0 = performance.now(); r(); }; if (!ya && window.requestIdleCallback) requestIdleCallback(sigue, { timeout: 120 }); else setTimeout(sigue, 0); });
};
// los trabajos largos están escritos como generadores: `correr` los hace de un tirón y `porPartes`, con respiros
const correr = (gen) => { let r; while (!(r = gen.next()).done); return r.value; };
const porPartes = async (gen) => { let r; while (!(r = gen.next()).done) { const p = respiro(); if (p) await p; } return r.value; };
// sin gráficos 3D, o si algo del mundo falla al armarse, vuelve el jardín plano de siempre
function jardinPlano() {
  const st = mount.querySelector('#j3-stage'); if (st) st.remove();
  document.documentElement.classList.remove('j3-on');
  if (CFG.fallback) { const s = document.createElement('script'); s.src = CFG.fallback; document.body.appendChild(s); }
}
let booted = false;
async function boot() {
if (booted) return; booted = true; parte0 = performance.now();
const T = window.THREE;
mount.insertAdjacentHTML('beforeend', TEMPLATE(CFG.site));
const $ = (s) => mount.querySelector(s);
const stage = $('#j3-stage'), canvas = $('#j3-game');
let renderer = null;
if (T) { try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; } }
if (!renderer) {
  if (CFG.site) jardinPlano();
  else { $('#j3-nogl').hidden = false; for (const id of ['#j3-title', '#j3-top', '#j3-keys']) { const el = $(id); if (el) el.hidden = true; } }
  return;
}
document.documentElement.classList.add('j3-on');
// piezas del sitio de Haad que el mundo usa cuando vive dentro de él
const SITE = CFG.site ? { view: document.getElementById('view-world'), map: document.getElementById('gardenMap'), libro: document.getElementById('libro'), frame: document.getElementById('libroFrame'),
  title: document.getElementById('gardenTitle'), hint: document.getElementById('gardenHint'), stops: [...document.querySelectorAll('.stops [data-g]')] } : null;
const PLACE_IDS = ['hongos', 'ajedrez', 'relojes', 'biblioteca'];

const QS = new URLSearchParams(location.search);
const isTouch = QS.has('tactil') ? QS.get('tactil') !== '0' : matchMedia('(pointer: coarse)').matches;

// ------------------------------------------------------------------ utilidades
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
let seed = 20261205;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const pick = (arr) => arr[(rnd() * arr.length) | 0];
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v);
}

// ------------------------------------------------------------------ escena
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(55, 16 / 9, 0.2, 520);
scene.fog = new T.Fog(0x8fc4c9, 18, 95);
const hemi = new T.HemisphereLight(0xdcf0e6, 0x44552a, 0.72);
const sun = new T.DirectionalLight(0xfff0d0, 0.55);
sun.position.set(-30, 60, 25);
scene.add(hemi, sun, sun.target);
// en Lambert, la sombra del sol apagaría también la luz de las lámparas: aquí esa luz pasa a la parte que no se sombrea
(() => {
  const ch = T.ShaderChunk.lights_lambert_vertex, a = ch.indexOf('NUM_POINT_LIGHTS'), b = ch.indexOf('NUM_SPOT_LIGHTS');
  if (a >= 0 && b > a) T.ShaderChunk.lights_lambert_vertex = ch.slice(0, a) + ch.slice(a, b).replace(/vLightFront \+=/g, 'vIndirectFront +=').replace(/vLightBack \+=/g, 'vIndirectBack +=') + ch.slice(b);
})();
// en teléfonos el borde de la sombra se suaviza con 4 lecturas por píxel en vez de 17: queda igual de limpio y cuesta la cuarta parte
if (isTouch) (() => {
  const ch = T.ShaderChunk.shadowmap_pars_fragment, a = ch.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), b = ch.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
  if (a >= 0 && b > a) T.ShaderChunk.shadowmap_pars_fragment = ch.slice(0, a) + `#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			vec2 st = shadowCoord.xy * shadowMapSize - 0.5, sf = fract( st ), su = ( floor( st ) + 0.5 ) * texelSize;
			shadow = mix( mix( texture2DCompare( shadowMap, su, shadowCoord.z ), texture2DCompare( shadowMap, su + vec2( texelSize.x, 0.0 ), shadowCoord.z ), sf.x ),
				mix( texture2DCompare( shadowMap, su + vec2( 0.0, texelSize.y ), shadowCoord.z ), texture2DCompare( shadowMap, su + texelSize, shadowCoord.z ), sf.x ), sf.y );
		` + ch.slice(b);
})();
// sombras reales: un solo mapa que sigue al conejo, alineado a su propia cuadrícula para que no tiemble al caminar
const SUN_DIR = new T.Vector3(-30, 60, 25).normalize();
const SHADOW = { half: isTouch ? 30 : 38, size: isTouch ? 1024 : 2048, on: QS.get('sombras') !== '0' };
renderer.shadowMap.enabled = true; renderer.shadowMap.type = isTouch ? T.PCFShadowMap : T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;   // se rehace cuando el bucle lo pide (ver draw)
sun.castShadow = SHADOW.on; sun.shadow.mapSize.set(SHADOW.size, SHADOW.size); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.07; sun.shadow.radius = 1.5;
{ const c = sun.shadow.camera; c.left = c.bottom = -SHADOW.half; c.right = c.top = SHADOW.half; c.near = 1; c.far = 190; c.updateProjectionMatrix(); }
const sunR = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), SUN_DIR).normalize(), sunU = new T.Vector3().crossVectors(SUN_DIR, sunR).normalize(), sunC = new T.Vector3();
function aimSun(x, y, z) {
  const tx = SHADOW.half * 2 / SHADOW.size; sunC.set(x, y, z);
  const a = sunC.dot(sunR), b = sunC.dot(sunU);
  sunC.addScaledVector(sunR, Math.round(a / tx) * tx - a).addScaledVector(sunU, Math.round(b / tx) * tx - b);
  sun.target.position.copy(sunC); sun.position.copy(sunC).addScaledVector(SUN_DIR, 90); sun.target.updateMatrixWorld();
}
// qué proyecta sombra: todo lo sólido; lo marcado con noCast solo la recibe (el suelo, el pasto); lo marcado con noShadow, nada
function shadowize(root) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.noShadow) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.isShaderMaterial || m.isMeshBasicMaterial || m.transparent) return;
    o.receiveShadow = true; if (!o.userData.noCast) o.castShadow = true;
  });
}
// la sombra del sol sobre el conejo se calcula aparte, con las copas, sombreros y piezas grandes (elipsoides) que lo tapan
const shades = [];      // {x,y,z,rx,ry,rz}
function sunVis(x, y, z) {
  let v = 1; const dx = SUN_DIR.x, dy = SUN_DIR.y, dz = SUN_DIR.z;
  for (const s of shades) {
    const ox = (x - s.x) / s.rx, oy = (y - s.y) / s.ry, oz = (z - s.z) / s.rz, ex = dx / s.rx, ey = dy / s.ry, ez = dz / s.rz;
    const t = Math.max(0, -(ox * ex + oy * ey + oz * ez) / (ex * ex + ey * ey + ez * ez));
    const px = ox + ex * t, py = oy + ey * t, pz = oz + ez * t, d = Math.sqrt(px * px + py * py + pz * pz);
    if (d < 1.15) v = Math.min(v, smooth(0.78, 1.15, d));
  }
  return v;
}

// lugares que se suman desde otros archivos (zona-*.js): {id, name, test(x,z), build(api), cam?}
const ZONAS = window.JARDIN_ZONAS || [];
const hasZone = (id) => ZONAS.some((zn) => zn.id === id);
// terreno: lomas suaves en el bosque, plano en el jardín de ajedrez; un lugar nuevo puede fijar su propio piso
const grounds = [];     // {x0,x1,z0,z1,y(x,z)}
function groundY(x, z) {
  for (const g of grounds) if (x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1) return g.y(x, z);
  const k = smooth(-36, -24, z);
  return (Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11) * 0.9 + Math.sin(x * 0.31 + z * 0.23) * 0.35) * 0.6 * k;
}

// registros del mundo
const colliders = [];   // {x,z,r,top?}  círculos; con `top` dejan de estorbar si el conejo está encima
const platforms = [];   // {x,z,r,top,bounce?,cap?}
const aoList = [];      // {x,z,r} sombra pintada en el pasto
const pois = [];        // lugares con acción
const tickers = [];     // funciones (t, dt) de cosas que se mueven
const regions = [{ x0: -27, x1: 27, z0: -30.5, z1: 31 }, { x0: -2.8, x1: 2.8, z0: -38, z1: -30 }, { x0: -21.4, x1: 21.4, z0: -83.6, z1: -37.5 }];      // por dónde camina el conejo
const camRegions = [{ x0: -28.2, x1: 28.2, z0: -30.7, z1: 32.5 }, { x0: -2.9, x1: 2.9, z0: -38, z1: -30 }, { x0: -21.9, x1: 21.9, z0: -86.4, z1: -37.3 }]; // por dónde puede pasar la cámara
const ambiences = [];   // {w(x,z), fog, near, far, top, bot, hemi, hemiSky, hemiGnd, sun, sunC}  luz y niebla de cada lugar añadido
const places = { hongos: { x: 0.4, z: 25, yaw: Math.PI }, ajedrez: { x: 0, z: -46, yaw: Math.PI } };      // puntos con nombre para viajar entre lugares: {x,z,yaw}
const zoneAt = (x, z) => { for (const zn of ZONAS) if (zn.test(x, z)) return zn.id; return z > -34 ? 'hongos' : 'ajedrez'; };
const ZONE_NAME = { hongos: 'El bosque de hongos', ajedrez: 'El jardín de ajedrez' };
for (const zn of ZONAS) ZONE_NAME[zn.id] = zn.name;

// ------------------------------------------------------------------ texturas dibujadas
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
function canvasTexS(w, h, draw, repeat) { const keep = seed; seed = 9173 + w * 31 + h; const t = canvasTex(w, h, draw, repeat); seed = keep; return t; }
// hojas: manchas claras y oscuras que se repiten sin costura
const leafTex = canvasTexS(256, 256, (g, w, h) => {
  g.fillStyle = '#8e8e8e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 560; i++) {
    const x = rnd() * w, y = rnd() * h, s = rr(9, 19), a = rnd() * 6.28, v = (150 + rnd() * 105) | 0;
    for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      if (x + ox < -24 || x + ox > w + 24 || y + oy < -24 || y + oy > h + 24) continue;
      g.save(); g.translate(x + ox, y + oy); g.rotate(a);
      g.fillStyle = 'rgba(40,40,40,.45)'; g.beginPath(); g.ellipse(1.5, 2.5, s, s * 0.5, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.beginPath(); g.ellipse(0, 0, s, s * 0.48, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(70,70,70,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke();
      g.restore();
    }
  }
});
// sombrero de hongo: vetas finas que suben desde el borde; la corona queda limpia
const capTex = canvasTexS(256, 128, (g, w, h) => {
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 110; i++) { const x = rnd() * w, v = (150 + rnd() * 105) | 0; g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',.5)'; g.lineWidth = rr(1, 3.2); g.beginPath(); g.moveTo(x, h); g.lineTo(x + rr(-5, 5), h * rr(0.3, 0.62)); g.stroke(); }
  for (let i = 0; i < 240; i++) { g.fillStyle = pick(['rgba(255,255,255,.4)', 'rgba(150,150,150,.28)']); g.fillRect(rnd() * w, rnd() * h, rr(1, 3), rr(1, 3)); }
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.6)'); gr.addColorStop(0.55, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
capTex.repeat.set(3, 1);
// laminillas bajo el sombrero
const gillTex = canvasTexS(256, 256, (g, w, h) => {
  const gr = g.createRadialGradient(128, 128, 8, 128, 128, 128); gr.addColorStop(0, '#7d6c4c'); gr.addColorStop(0.3, '#d4c399'); gr.addColorStop(1, '#f7edd2');
  g.fillStyle = gr; g.fillRect(0, 0, w, h); g.translate(128, 128);
  for (let i = 0; i < 168; i++) { const a = i / 168 * 6.2832; g.strokeStyle = i % 2 ? 'rgba(92,70,40,.5)' : 'rgba(255,250,235,.42)'; g.lineWidth = i % 2 ? 1.5 : 1; g.beginPath(); g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); g.lineTo(Math.cos(a) * 130, Math.sin(a) * 130); g.stroke(); }
}, false);
const grainTex = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = pick(['#ffffff', '#d2d2d2', '#c0c0c0', '#f4f4f4']); g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 1 + (rnd() * 2 | 0), 1 + (rnd() * 3 | 0)); }
});
const barkProc = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = pick(['#a8a8a8', '#f2f2f2', '#bcbcbc', '#909090']); g.fillRect((rnd() * w) | 0, 0, 1 + (rnd() * 3 | 0), h); }
  for (let i = 0; i < 120; i++) { g.fillStyle = pick(['#8a8a8a', '#ffffff']); g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 1, 3 + (rnd() * 8 | 0)); }
});
const woodProc = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#8a5a2e'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 13) { g.fillStyle = pick(['#7a4d25', '#96633a', '#84552b']); g.fillRect(x, 0, 12, h); g.fillStyle = '#4a2c12'; g.fillRect(x + 12, 0, 1, h); }
  for (let i = 0; i < 80; i++) { g.fillStyle = 'rgba(40,20,5,.35)'; g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 1, 4 + (rnd() * 9 | 0)); }
}, false);
// texturas fotográficas libres (Poly Haven, CC0), reducidas a 256 px
const texLoader = new T.TextureLoader();
// mientras una imagen baja se usa su color promedio: con internet lento, el suelo y los cuadros se veían negros hasta que llegaba
const PROMEDIO = { bark_brown_02: '#d7ca99', brown_planks_03: '#d5c8b5', grass_path_2: '#decfa0', leafy_grass: '#ebd38f', marble_01: '#e9cea0', mossy_rock: '#d1cfab', hongos: '#59543a', ajedrez: '#7b7a6d', relojes: '#242d32', biblioteca: '#37241b' };
function conPromedio(t, name) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 1; g.fillStyle = PROMEDIO[name] || '#cccccc'; g.fillRect(0, 0, 1, 1);
  t.image = c; t.needsUpdate = true; return t;
}
const photo = (name, repeat = true) => { const t = conPromedio(texLoader.load(CFG.base + 'tex/' + name + '.jpg'), name); if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
const barkTex = photo('bark_brown_02'), woodTex = photo('brown_planks_03', false), grassTex = photo('leafy_grass'), pathTex = photo('grass_path_2'), rockTex = photo('mossy_rock'), slabTex = photo('marble_01');
const marbleTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#f2f0f4'; g.fillRect(0, 0, w, h);
  g.lineWidth = 1.2;
  for (let i = 0; i < 16; i++) {
    g.strokeStyle = pick(['rgba(120,118,135,.5)', 'rgba(160,158,172,.5)', 'rgba(90,88,105,.35)']);
    g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += rr(-30, 30); y += rr(8, 30); g.lineTo(x, y); }
    g.stroke();
  }
});
const checkTex = canvasTex(128, 128, (g, w, h) => {
  const sq = (x, y, base, veins) => {
    g.fillStyle = base; g.fillRect(x, y, 64, 64);
    g.save(); g.beginPath(); g.rect(x, y, 64, 64); g.clip(); g.lineWidth = 1;
    for (let i = 0; i < 5; i++) { g.strokeStyle = veins; g.beginPath(); let px = x + rnd() * 64, py = y; g.moveTo(px, py); for (let k = 0; k < 4; k++) { px += rr(-18, 18); py += rr(10, 24); g.lineTo(px, py); } g.stroke(); }
    g.restore();
  };
  sq(0, 0, '#f4ecd8', 'rgba(150,130,100,.45)'); sq(64, 64, '#f4ecd8', 'rgba(150,130,100,.45)');
  sq(64, 0, '#1c1822', 'rgba(140,130,160,.4)'); sq(0, 64, '#1c1822', 'rgba(140,130,160,.4)');
});
const glowTex = canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}, false);
const rayTex = canvasTex(32, 128, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const gx = g.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.fillRect(0, 0, w, h);
}, false);
const cloudTex = canvasTex(256, 128, (g) => {
  for (let i = 0; i < 16; i++) {
    const x = rr(50, 206), y = rr(52, 92), r = rr(22, 46);
    const gr = g.createRadialGradient(x, y - r * 0.2, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.6, 'rgba(250,252,255,.7)'); gr.addColorStop(1, 'rgba(240,246,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  }
}, false);
const portalTex = canvasTex(128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, '#f6dcff'); gr.addColorStop(0.3, '#c95cff'); gr.addColorStop(0.7, '#6a14a8'); gr.addColorStop(1, '#22063a');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,230,255,.5)'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(64, 64, 12 + i * 10, i * 1.3, i * 1.3 + 2.4); g.stroke(); }
}, false);
const clockTex = canvasTex(128, 128, (g) => {
  g.fillStyle = '#f7efd8'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.strokeStyle = '#3a2a1a'; g.lineWidth = 3;
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(64 + Math.sin(a) * 46, 64 - Math.cos(a) * 46); g.lineTo(64 + Math.sin(a) * 56, 64 - Math.cos(a) * 56); g.stroke(); }
  g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 - 20, 64 - 22); g.stroke();
  g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(64, 64, 5, 0, 7); g.fill();
}, false);

// ------------------------------------------------------------------ materiales y piezas base
const lamCache = new Map();
function lam(color, opt) {
  if (opt) return new T.MeshLambertMaterial(Object.assign({ color }, opt));
  if (!lamCache.has(color)) lamCache.set(color, new T.MeshLambertMaterial({ color }));
  return lamCache.get(color);
}
const basic = (color, opt) => new T.MeshBasicMaterial(Object.assign({ color }, opt || {}));
function tile(geo, su, sv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; }
function add(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
// los resplandores se apagan cuando la cámara se les mete dentro (de cerca solo serían un velo sobre toda la pantalla)
function nearFade(sh) {
  sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying float vNearK;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\n\tvNearK = smoothstep( 0.25, 0.7, - mvPosition.z / max( scale.x, 0.001 ) );');
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying float vNearK;\nvoid main() {').replace('#include <fog_fragment>', '#include <fog_fragment>\n\tgl_FragColor.a *= vNearK;');
}
function glow(parent, color, size, x, y, z, opacity = 0.8) {
  const m = new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false }); m.onBeforeCompile = nearFade;
  const s = new T.Sprite(m);
  s.scale.set(size, size, 1); s.position.set(x, y, z); parent.add(s); return s;
}

const _m = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3(), _e = new T.Euler(), _c = new T.Color();
function mat4(x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) { _e.set(rx, ry, rz); _q.setFromEuler(_e); return _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); }
function makeInst(geo, material, max) {
  const im = new T.InstancedMesh(geo, material, max);
  im.instanceColor = new T.BufferAttribute(new Float32Array(max * 3).fill(1), 3);
  im.frustumCulled = false; scene.add(im);
  let n = 0;
  return {
    im,
    add(m, hex) { if (n >= max) return; im.setMatrixAt(n, m); if (hex !== undefined) { _c.set(hex); _c.toArray(im.instanceColor.array, n * 3); } n++; },
    done() { im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  };
}

const sphGeo = new T.SphereGeometry(1, 12, 9);
// copa de hojas: una esfera con bultos (iguales a los dos lados de la costura, para que no se note)
const blobGeo = (() => {
  const g = new T.SphereGeometry(1, 12, 8), p = g.attributes.position, nr = g.attributes.normal, acc = new Map();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.2 * Math.sin(x * 4.1 + y * 2.3 + 1.7) * Math.cos(z * 3.7 - y * 1.9) + 0.1 * Math.sin(x * 7.9 - z * 6.3 + y * 5.1);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  const key = (i) => Math.round(p.getX(i) * 500) + '_' + Math.round(p.getY(i) * 500) + '_' + Math.round(p.getZ(i) * 500);
  for (let i = 0; i < p.count; i++) { const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += nr.getX(i); a[1] += nr.getY(i); a[2] += nr.getZ(i); acc.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; nr.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return tile(g, 4, 2);
})();
// viento: las copas se mecen y el pasto se dobla (y se aparta al paso del conejo); el movimiento va en el sombreador
const windU = { uTime: { value: 0 }, uPush: { value: new T.Vector4(0, -99, 0, 0) } };
function swayMat(mat, code) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windU.uTime; sh.uniforms.uPush = windU.uPush;
    sh.vertexShader = 'uniform float uTime; uniform vec4 uPush;\n' + sh.vertexShader
      .replace('#include <lights_lambert_vertex>', '#include <lights_lambert_vertex>\n#ifdef DOUBLE_SIDED\n\tvLightBack = vLightFront; vIndirectBack = vIndirectFront;\n#endif')
      .replace('#include <project_vertex>', 'vec4 mvPosition = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n\tmvPosition = instanceMatrix * mvPosition;\n#endif\n' + code + '\nmvPosition = modelViewMatrix * mvPosition;\ngl_Position = projectionMatrix * mvPosition;');
  };
  mat.customProgramCacheKey = () => code;
  return mat;
}
const LEAF_SWAY = `float fs = length(instanceMatrix[1].xyz), fp = mvPosition.x * 0.21 + mvPosition.z * 0.17, fy = 1.0 + position.y;
mvPosition.x += (sin(uTime * 0.9 + fp) * 0.02 + sin(uTime * 2.3 + position.y * 5.0 + fp * 3.0) * 0.006) * fs * fy;
mvPosition.z += cos(uTime * 0.7 + fp * 1.3) * 0.015 * fs * fy;`;
const GRASS_SWAY = `float gh = position.y * position.y, gp = mvPosition.x * 0.31 + mvPosition.z * 0.23;
float gw = sin(uTime * 1.6 + gp) * 0.6 + sin(uTime * 2.7 + gp * 2.1 + 1.3) * 0.3 + sin(uTime * 0.6 + gp * 0.3) * 0.5;
vec2 gd = mvPosition.xz - uPush.xz; float gl = length(gd);
float gk = (1.0 - smoothstep(0.2, 1.2, gl)) * uPush.w * (1.0 - smoothstep(0.3, 1.2, abs(mvPosition.y - uPush.y)));
mvPosition.xz += (vec2(0.085, 0.05) * gw + gd / max(gl, 0.05) * gk * 0.42) * gh;
mvPosition.y -= gk * 0.2 * gh;`;
const GREENS = [0x2f6f2c, 0x3a8234, 0x286326, 0x4a9440, 0x35782f];
const LAWN = [0x3f8f3a, 0x4aa044, 0x38853a];
const foliageMat = swayMat(new T.MeshLambertMaterial({ map: leafTex }), LEAF_SWAY); foliageMat.color.setRGB(1.28, 1.28, 1.28);
const blobs = makeInst(blobGeo, foliageMat, 900);
{ // las copas grandes y altas también le dan sombra al conejo
  const add0 = blobs.add;
  blobs.add = (m, hex) => { const e = m.elements, sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]); if (sy > 1.6 && e[13] > 2.5) shades.push({ x: e[12], y: e[13], z: e[14], rx: Math.max(sx, sz), ry: sy, rz: Math.max(sx, sz) }); add0(m, hex); };
}
const spots = makeInst(sphGeo, lam(0xffffff), 500);
const trunks = makeInst(tile(new T.CylinderGeometry(0.72, 1.15, 16, 7), 2, 3), lam(0xffffff, { map: barkTex }), 80);
const stemMat = lam(0xe2d8c0), gillMat = lam(0xd2bd92);
const woodMat = lam(0x8a5a2e), darkWood = lam(0x4f3117), stoneMat = lam(0xb9b4aa, { map: rockTex });
// oro, mármol y barro llevan brillo (se iluminan punto por punto)
const phong = (color, opt) => new T.MeshPhongMaterial(Object.assign({ color }, opt || {}));
const goldMat = phong(0xc9972a, { emissive: 0x2a1b00, specular: 0x5a4a1c, shininess: 38 });
const marbleMat = phong(0xdcd9e2, { map: marbleTex, specular: 0x3c3a48, shininess: 48 });
const terraMat = phong(0xc8643f, { emissive: 0x2a0d05, specular: 0x33201a, shininess: 20 });
const leafMat = lam(0x3f9a44, { map: leafTex });
// degradado vertical pintado en los vértices (tallos, etc.)
function ramp(geo, h, c0, c1, e = 0.4) {
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), a = new T.Color(c0), b = new T.Color(c1);
  for (let i = 0; i < p.count; i++) { const t = Math.pow(clamp(p.getY(i) / h, 0, 1), e); col[i * 3] = lerp(a.r, b.r, t); col[i * 3 + 1] = lerp(a.g, b.g, t); col[i * 3 + 2] = lerp(a.b, b.b, t); }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); return geo;
}
const stemMatV = lam(0xffffff, { vertexColors: true }), skirtMat = lam(0xe9dfc8, { side: T.DoubleSide });
const gillMatT = lam(0xffffff, { map: gillTex, emissive: 0x3a3024 });
const capMats = {};
const capMat = (kind) => capMats[kind] || (capMats[kind] = lam(CAP[kind], { vertexColors: true, map: capTex }));
// sombrero torneado: cúpula con el borde vuelto hacia abajo; más claro en la corona
function capGeo(R) {
  const pr = [[0.9, -0.075], [0.955, -0.07], [0.99, -0.04], [1, 0]];
  for (let i = 1; i <= 9; i++) { const a = i / 9 * Math.PI / 2; pr.push([Math.cos(a), Math.sin(a)]); }
  const geo = new T.LatheGeometry(pr.map(([r, y]) => new T.Vector2(Math.max(0, r) * R, y * R)), 24), p = geo.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / R, k = y < 0 ? 0.6 : 0.78 + 0.34 * Math.pow(clamp(y, 0, 1), 0.7); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  return geo;
}

// ------------------------------------------------------------------ hongos
const CAP = { cream: 0xe6d5ac, gold: 0xe7a62b, red: 0xd9402c, pink: 0xe2569f };
function mushroom(x, z, h, R, kind, o = {}) {
  const y0 = groundY(x, z) - 0.15;
  const g = new T.Group(); g.position.set(x, y0, z);
  if (!o.bouncy && !o.straight) g.rotation.set(rr(-0.06, 0.06), rnd() * 6.28, rr(-0.06, 0.06));
  const r0 = o.stemR || R * 0.26, flat = o.flat || 0.6, capY = h * 0.97;
  const pts = [[1.42, 0], [1.3, 0.03], [1.12, 0.08], [0.96, 0.2], [0.86, 0.4], [0.8, 0.62], [0.78, 0.85], [0.86, 1]].map(([r, y]) => new T.Vector2(r * r0, y * h));
  add(g, ramp(new T.LatheGeometry(pts, 14), h, 0x98a27a, 0xeae0c9, 0.35), stemMatV);
  if (h > 2.6 && !o.bouncy) add(g, new T.CylinderGeometry(r0 * 0.8, r0 * 1.32, h * 0.085, 14, 1, true), skirtMat, 0, h * 0.84, 0);
  const cap = add(g, capGeo(R), capMat(kind), 0, capY, 0);
  cap.scale.y = flat;
  const under = add(g, new T.CircleGeometry(R * 0.955, 28), gillMatT, 0, capY, 0); under.rotation.x = Math.PI / 2;
  if (!o.bouncy) shades.push({ x, y: y0 + capY + R * flat * 0.3, z, rx: R, ry: Math.max(0.5, R * flat * 0.55), rz: R });
  scene.add(g); g.updateMatrixWorld(true);
  if (kind === 'red' || kind === 'pink') {
    const n = o.bouncy ? 7 : 10;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * 6.28 + rr(-0.3, 0.3), ph = rr(0.25, 1.2), s = R * rr(0.07, 0.13), k = 0.97;
      _p.set(R * Math.sin(ph) * Math.cos(th) * k, capY + R * flat * Math.cos(ph) * k, R * Math.sin(ph) * Math.sin(th) * k); g.localToWorld(_p);
      const px = _p.x, py = _p.y, pz = _p.z;
      spots.add(mat4(px, py, pz, s, s * 0.75, s), 0xfff6e6);
    }
  }
  const capTop = y0 + capY + R * flat;
  aoList.push({ x, z, r: Math.max(R * 1.1, r0 * 3) });
  if (o.bouncy || capY < 2.3) {
    colliders.push({ x, z, r: R * 0.82, top: capTop });
    platforms.push({ x, z, r: R * 0.95, top: capTop, bounce: !!o.bouncy, cap, flat, t: 9 });
  } else colliders.push({ x, z, r: r0 * 1.25, tall: true });
  return { g, y0, capTop };
}

// puerta redonda con aro encendido; devuelve la dirección hacia afuera para ubicar la acción
function roundDoor(x, y, z, angle, o = {}) {
  const R = o.radius || 1.2, rim = o.rim === undefined ? 0xffb347 : o.rim;
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = angle;
  const back = add(g, new T.CylinderGeometry(R * 1.22, R * 1.22, 1.4, 14), darkWood, 0, 0, -0.62); back.rotation.x = Math.PI / 2;
  add(g, new T.CircleGeometry(R, 20), lam(0xd9975a, { map: woodTex }), 0, 0, 0.1);
  add(g, new T.TorusGeometry(R * 1.07, R * 0.14, 6, 20), o.glow === false ? goldMat : basic(rim), 0, 0, 0.1);
  add(g, new T.CircleGeometry(R * 0.28, 12), basic(0xfff1a8), 0, R * 0.22, 0.13);
  add(g, new T.BoxGeometry(R * 0.58, 0.05, 0.03), darkWood, 0, R * 0.22, 0.15);
  add(g, new T.BoxGeometry(0.05, R * 0.58, 0.03), darkWood, 0, R * 0.22, 0.15);
  add(g, sphGeo, goldMat, -R * 0.6, -R * 0.1, 0.2).scale.setScalar(0.09);
  if (o.glow !== false) {
    glow(g, rim, R * 5, 0, 0, 0.7, 0.55);
    const pl = new T.PointLight(rim, 0.9, 13); pl.position.set(0, 0.2, 2.2); g.add(pl);
  }
  for (let i = 0; i < 3; i++) { const st = add(g, new T.CylinderGeometry(1.1 + i * 0.35, 1.2 + i * 0.35, 0.2, 9), stoneMat, 0, -R - 0.12 - i * 0.2, 0.7 + i * 0.55); st.scale.z = 0.7; }
  scene.add(g);
  return { ox: Math.sin(angle), oz: Math.cos(angle) };
}

// ------------------------------------------------------------------ árboles y setos
function ringTree(x, z, s = 1) {
  const y = groundY(x, z);
  trunks.add(mat4(x, y + 7 * s, z, s, s, s, 0, rnd() * 6, rr(-0.05, 0.05)), pick([0xa5876a, 0x94775c, 0xb39678]));
  for (let i = 0; i < 3; i++) blobs.add(mat4(x + rr(-2.5, 2.5) * s, y + rr(12, 17) * s, z + rr(-2.5, 2.5) * s, rr(4.5, 6.5) * s, rr(3.4, 4.6) * s, rr(4.5, 6.5) * s, 0, rnd() * 6, 0), pick(GREENS));
  colliders.push({ x, z, r: 1.3 * s, tall: true });
}
function bigTree(x, z, o = {}) {
  const r = o.r || 3, h = o.h || 14, cz = o.canopy || 7, y0 = groundY(x, z);
  const g = new T.Group(); g.position.set(x, y0 - 0.4, z);
  const geo = new T.CylinderGeometry(r * 0.62, r, h, 12, 6, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), a = Math.atan2(vz, vx), t = vy / h + 0.5;
    const k = (1 + Math.pow(1 - t, 3) * 0.55) * (1 + 0.1 * Math.sin(a * 5 + vy * 0.7) + 0.05 * Math.sin(a * 9 - vy * 1.3));
    p.setX(i, vx * k); p.setZ(i, vz * k);
  }
  geo.computeVertexNormals();
  add(g, tile(geo, 3, 2), lam(0xb8956f, { map: barkTex }), 0, h / 2, 0);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28 + 0.3;
    if (o.door !== undefined && Math.abs(angDiff(a, Math.PI / 2 - o.door)) < 0.75) continue;
    const root = add(g, new T.ConeGeometry(r * 0.4, r * 2, 6), lam(0xa5835f, { map: barkTex }), Math.cos(a) * r * 1.2, 0.55, Math.sin(a) * r * 1.2);
    root.rotation.set(0, -a, -Math.PI / 2 - 0.3);
  }
  scene.add(g);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.28, d = i === 7 ? 0 : cz * 0.62;
    blobs.add(mat4(x + Math.cos(a) * d, y0 + h + rr(-1.5, 2.5) + (i === 7 ? 3 : 0), z + Math.sin(a) * d, cz * rr(0.7, 1), cz * rr(0.5, 0.68), cz * rr(0.7, 1), 0, rnd() * 6, 0), pick(GREENS));
  }
  colliders.push({ x, z, r: r * 1.32, tall: true });
  aoList.push({ x, z, r: r * 2.6 });
  shades.push({ x, y: y0 + h * 0.5, z, rx: r, ry: h * 0.6, rz: r });
  return { y0, R: r * 1.36 };
}
function hedge(xc, zc, w, d, h, bushy = true) {
  const y = groundY(xc, zc);
  const geo = new T.BoxGeometry(w, h + 1, d);
  add(scene, tile(geo, Math.max(w, d) / 3, h / 3), leafMat, xc, y + h / 2 - 0.5, zc);
  if (bushy) {
    const along = w >= d, len = along ? w : d, n = Math.max(1, Math.round(len / 2.4));
    for (let i = 0; i < n; i++) {
      const o = (i + 0.5) / n * len - len / 2;
      const thick = (along ? d : w) * 0.62;
      blobs.add(mat4(xc + (along ? o : 0), y + h, zc + (along ? 0 : o), along ? 1.7 : thick, 1.05, along ? thick : 1.7), pick([0x2f7d32, 0x378a39, 0x2a7230]));
    }
  }
}
function topiary(x, z, s = 1) {
  add(scene, new T.CylinderGeometry(0.16 * s, 0.22 * s, 2.2 * s, 6), lam(0x6b4a2f), x, 1.1 * s, z);
  blobs.add(mat4(x, 3 * s, z, 1.5 * s, 1.5 * s, 1.5 * s, 0, rnd() * 6, 0), pick(LAWN));
  blobs.add(mat4(x, 0.35, z, 0.9 * s, 0.5 * s, 0.9 * s, 0, rnd() * 6, 0), pick(LAWN));
  colliders.push({ x, z, r: 0.7 * s }); aoList.push({ x, z, r: 2.2 * s });
}

// ------------------------------------------------------------------ piezas de ajedrez (perfiles torneados)
const PROFILE = {
  pawn: [[0.5, 0], [0.5, 0.06], [0.42, 0.1], [0.3, 0.16], [0.2, 0.3], [0.15, 0.5], [0.24, 0.56], [0.14, 0.6], [0.22, 0.68], [0.27, 0.78], [0.24, 0.9], [0.12, 0.98], [0, 1]],
  rook: [[0.5, 0], [0.5, 0.08], [0.4, 0.13], [0.3, 0.2], [0.27, 0.7], [0.36, 0.76], [0.36, 0.8], [0.39, 0.82], [0.39, 1], [0.29, 1], [0.29, 0.9], [0, 0.9]],
  bishop: [[0.5, 0], [0.5, 0.06], [0.4, 0.1], [0.26, 0.16], [0.16, 0.35], [0.13, 0.58], [0.24, 0.62], [0.13, 0.66], [0.2, 0.74], [0.22, 0.82], [0.14, 0.93], [0.05, 0.97], [0.07, 0.99], [0, 1.02]],
  queen: [[0.5, 0], [0.5, 0.05], [0.42, 0.09], [0.28, 0.14], [0.17, 0.32], [0.13, 0.6], [0.25, 0.64], [0.14, 0.68], [0.18, 0.78], [0.3, 0.9], [0.24, 0.9], [0.2, 0.86], [0, 0.86]],
  king: [[0.5, 0], [0.5, 0.05], [0.42, 0.09], [0.28, 0.14], [0.18, 0.32], [0.14, 0.58], [0.26, 0.62], [0.15, 0.66], [0.2, 0.76], [0.27, 0.86], [0.2, 0.88], [0, 0.9]],
  knight: [[0.5, 0], [0.5, 0.06], [0.42, 0.1], [0.3, 0.16], [0.27, 0.22], [0, 0.22]]
};
function piece(kind, x, z, h, mat, rotY = 0) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
  const pts = PROFILE[kind].map(([r, y]) => new T.Vector2(r * h * 0.5, y * h));
  add(g, tile(new T.LatheGeometry(pts, 24), 2, 2), mat);
  shades.push({ x, y: h * 0.5, z, rx: h * 0.22, ry: h * 0.52, rz: h * 0.22 });
  if (kind === 'rook') for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; const b = add(g, new T.BoxGeometry(0.1 * h, 0.08 * h, 0.06 * h), mat, Math.sin(a) * 0.165 * h, 1.03 * h, Math.cos(a) * 0.165 * h); b.rotation.y = a; }
  if (kind === 'queen') { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; add(g, sphGeo, mat, Math.sin(a) * 0.14 * h, 0.915 * h, Math.cos(a) * 0.14 * h).scale.setScalar(0.035 * h); } add(g, sphGeo, mat, 0, 0.9 * h, 0).scale.setScalar(0.055 * h); }
  if (kind === 'king') { add(g, new T.BoxGeometry(0.045 * h, 0.15 * h, 0.045 * h), mat, 0, 0.965 * h, 0); add(g, new T.BoxGeometry(0.13 * h, 0.04 * h, 0.045 * h), mat, 0, 0.985 * h, 0); }
  if (kind === 'knight') {
    const s = new T.Shape(), k = h * 0.8;
    s.moveTo(-0.22 * k, 0.2 * h); s.lineTo(0.24 * k, 0.2 * h); s.quadraticCurveTo(0.27 * k, 0.34 * h, 0.13 * k, 0.47 * h); s.lineTo(0.1 * k, 0.53 * h);
    s.lineTo(0.3 * k, 0.55 * h); s.lineTo(0.37 * k, 0.62 * h); s.lineTo(0.36 * k, 0.71 * h); s.lineTo(0.17 * k, 0.86 * h); s.lineTo(0.15 * k, 0.99 * h); s.lineTo(0.05 * k, 0.9 * h);
    s.quadraticCurveTo(-0.3 * k, 0.8 * h, -0.29 * k, 0.5 * h); s.quadraticCurveTo(-0.29 * k, 0.3 * h, -0.22 * k, 0.2 * h);
    const geo = new T.ExtrudeGeometry(s, { depth: 0.18 * h, bevelEnabled: true, bevelThickness: 0.035 * h, bevelSize: 0.03 * h, bevelSegments: 2, curveSegments: 8 });
    geo.translate(0, 0, -0.09 * h);
    add(g, tile(geo, 1 / h, 1 / h), mat);
    for (const sz of [-1, 1]) add(g, sphGeo, lam(0x2a2630), 0.19 * k, 0.74 * h, sz * 0.13 * h).scale.setScalar(0.022 * h);
  }
  scene.add(g);
  colliders.push({ x, z, r: h * 0.25, tall: h > 2.4 }); aoList.push({ x, z, r: h * 0.5 });
}

// ------------------------------------------------------------------ letreros flotantes (HTML sobre el juego, nítidos a cualquier resolución)
const labels = [], labelLayer = $('#j3-labels');
function label(text, x, y, z, size = 1) {
  const el = document.createElement('span'); el.className = 'j3-tag'; el.textContent = text; labelLayer.appendChild(el);
  labels.push({ el, v: new T.Vector3(x, y, z), size, o: 0, zone: null });
}

// ------------------------------------------------------------------ mundo: el bosque de hongos
await respiro();
const WEB = CFG.web;
const PATH = [[0, 33], [0.4, 25], [2.5, 17], [5, 10], [5.5, 3], [3, -4], [0, -11], [-1.5, -18], [0, -25], [0, -31], [0, -37.2]];
const curve = new T.CatmullRomCurve3(PATH.map(([x, z]) => new T.Vector3(x, 0, z)));
const pathPts = curve.getSpacedPoints(70);
const pathDist = (x, z) => { let m = 1e9; for (const p of pathPts) { const d = Math.hypot(x - p.x, z - p.z); if (d < m) m = d; } return m; };

// árbol de Haad Files
(() => {
  const x = -10, z = 6, a = 1.02, tr = bigTree(x, z, { r: 3.6, h: 15, canopy: 8.5, door: a });
  const dx = x + Math.sin(a) * tr.R, dz = z + Math.cos(a) * tr.R, dy = groundY(dx, dz) + 1.75;
  const d = roundDoor(dx, dy, dz, a, { radius: 1.25 });
  pois.push({ x: dx + d.ox * 2.4, z: dz + d.oz * 2.4, r: 3.3, verb: 'Entrar a', label: 'Haad Files', kicker: 'En el hueco del árbol', title: 'Haad Files',
    body: 'Detrás de esta puerta vive la música de Haad: Doble Intención, Kitty Kitty, 3D, Pégalo, Psicología, Special Edition y Códigos.', view: 'section-files', linkText: 'Escuchar en haad.world',
    face: Math.atan2(-d.ox, -d.oz), at: new T.Vector3(dx, dy, dz) });
  label('Haad Files', dx + d.ox * 0.6, dy + 2.5, dz + d.oz * 0.6);
})();
// casita del hongo: Diary
(() => {
  const x = -20, z = 15, a = 1.25, m = mushroom(x, z, 4.6, 5, 'cream', { stemR: 1.75, straight: true, flat: 0.55 });
  const R = 1.75 * 0.95, dx = x + Math.sin(a) * R, dz = z + Math.cos(a) * R, dy = m.y0 + 1.45;
  const d = roundDoor(dx, dy, dz, a, { radius: 0.95 });
  colliders.push({ x, z, r: 2.3, tall: true });
  pois.push({ x: dx + d.ox * 2.2, z: dz + d.oz * 2.2, r: 3.1, verb: 'Entrar a', label: 'Diary', kicker: 'En la casita del hongo', title: 'Diary',
    body: 'El diario de Haad: la página de hoy, sus referencias, lo último que vio y lo que suena en repetición.', view: 'section-diary', face: Math.atan2(-d.ox, -d.oz), at: new T.Vector3(dx, dy, dz) });
  label('Diary', dx + d.ox * 0.5, dy + 2.1, dz + d.oz * 0.5);
})();
// arbusto con portal: Behind The Art
(() => {
  const x = 17, z = 6, a = -1.15, y0 = groundY(x, z);
  for (let i = 0; i < 9; i++) { const an = i / 9 * 6.28, d = i === 8 ? 0 : 2.6; blobs.add(mat4(x + Math.cos(an) * d, y0 + (i === 8 ? 3.4 : rr(1, 2.2)), z + Math.sin(an) * d, rr(2.6, 3.4), rr(2.2, 3), rr(2.6, 3.4), 0, rnd() * 6, 0), pick(GREENS)); }
  const g = new T.Group(), R = 4.5; g.position.set(x + Math.sin(a) * R, y0 + 1.8, z + Math.cos(a) * R); g.rotation.y = a;
  const back = add(g, new T.CylinderGeometry(2, 2, 1.6, 12), lam(0x1d4a1f), 0, 0, -0.75); back.rotation.x = Math.PI / 2;
  const disc = add(g, new T.CircleGeometry(1.55, 22), basic(0xffffff, { map: portalTex }), 0, 0, 0.08);
  add(g, new T.TorusGeometry(1.68, 0.24, 6, 18), lam(0x245a26), 0, 0, 0.1);
  glow(g, 0xb026ff, 8, 0, 0, 0.6, 0.6);
  const pl = new T.PointLight(0xb026ff, 1, 14); pl.position.set(0, 0, 2.2); g.add(pl);
  scene.add(g);
  tickers.push((t) => { disc.rotation.z = t * 0.5; });
  colliders.push({ x, z, r: 4.4, tall: true }); aoList.push({ x, z, r: 7 });
  const ox = Math.sin(a), oz = Math.cos(a);
  pois.push({ x: g.position.x + ox * 2.3, z: g.position.z + oz * 2.3, r: 3.3, verb: 'Cruzar a', label: 'Behind The Art', kicker: 'Detrás del arbusto', title: 'Behind The Art',
    body: 'Los vlogs del estudio: cómo nace una canción, quién pasa por la cabina y lo que casi nunca se ve.', view: 'section-behind', face: Math.atan2(-ox, -oz), at: g.position.clone() });
  label('Behind The Art', g.position.x + ox * 0.5, y0 + 4.5, g.position.z + oz * 0.5);
})();

// hongos grandes, como en la pintura de Hat
[[-13, 23, 8, 6.2, 'cream'], [11, -2, 7, 4.6, 'gold'], [-6, -8, 6, 4, 'cream'], [9, -13, 5, 3.2, 'gold'], [22, 19, 5.6, 4.3, 'red'],
 [-22, -4, 4.6, 3.4, 'red'], [-17, 27, 3.2, 2.3, 'gold'], [13, 25, 3.6, 2.7, 'cream'], [20, -21, 6, 4, 'red'], [-14, -23, 7.2, 5, 'cream'],
 [7, -24, 4, 2.6, 'gold'], [24, -6, 3.4, 2.4, 'cream'], [-24, 4, 3, 2, 'gold'], [-4, 17, 1.5, 1.25, 'red'], [15, 14, 2.9, 1.9, 'red'], [-9, -17, 2.7, 1.8, 'gold']]
  .forEach(([x, z, h, R, k]) => mushroom(x, z, h, R, k));
// hongos rosados: rebotan
[[9, 18], [-5, -15], [19, -12]].forEach(([x, z]) => mushroom(x, z, 0.95, 1.35, 'pink', { bouncy: true, flat: 0.4 }));
// hongos pequeños regados
(() => {
  const stems = makeInst(new T.CylinderGeometry(0.5, 0.7, 1, 6), stemMat, 80), caps = makeInst(new T.SphereGeometry(1, 8, 4, 0, 6.3, 0, Math.PI / 2), lam(0xffffff), 80);
  for (let i = 0; i < 70; i++) {
    const x = rr(-26, 26), z = rr(-29, 31); if (pathDist(x, z) < 2.8) continue;
    const s = rr(0.18, 0.42), y = groundY(x, z);
    stems.add(mat4(x, y + s * 0.6, z, s * 0.5, s * 1.4, s * 0.5), 0xf1e7cf);
    caps.add(mat4(x, y + s * 1.2, z, s * 1.25, s * 0.8, s * 1.25, rr(-0.15, 0.15), 0, rr(-0.15, 0.15)), pick([CAP.red, CAP.gold, CAP.cream, CAP.red]));
  }
  stems.done(); caps.done();
})();

// árboles grandes sin puerta y el anillo que cierra el bosque
bigTree(20, -7, { r: 2.6, h: 13, canopy: 7 }); bigTree(-21, -14, { r: 2.9, h: 14, canopy: 7.5 }); bigTree(22, 28, { r: 2.6, h: 13, canopy: 7 });
for (let z = -28; z <= 36; z += 5.5) { ringTree(-31 + rr(-1.5, 1.5), z + rr(-1.5, 1.5), rr(0.9, 1.25)); ringTree(31 + rr(-1.5, 1.5), z + rr(-1.5, 1.5), rr(0.9, 1.25)); ringTree(-38 + rr(-2, 2), z + 2.5, rr(1, 1.4)); ringTree(38 + rr(-2, 2), z + 2.5, rr(1, 1.4)); }
for (let x = -26; x <= 26; x += 5.5) { if (Math.abs(x) > 3.5) ringTree(x + rr(-1.5, 1.5), 35.5 + rr(-1, 1.5), rr(0.9, 1.25)); ringTree(x + 2.5, 42 + rr(-2, 2), rr(1, 1.4)); }
ringTree(-4.5, 37.5, 1); ringTree(4.5, 37.5, 1);
// matorral bajo en el borde, para que el límite se lea
for (let z = -29; z <= 33; z += 2.6) for (const sx of [-1, 1]) blobs.add(mat4(sx * (28.6 + rr(0, 1.2)), groundY(sx * 29, z) + 0.5, z + rr(-0.6, 0.6), rr(1.4, 2.2), rr(1.2, 2), rr(1.4, 2.2), 0, rnd() * 6, 0), pick(GREENS));
for (let x = -28; x <= 28; x += 2.6) if (Math.abs(x) > 2.6) blobs.add(mat4(x + rr(-0.6, 0.6), groundY(x, 33) + 0.5, 32.8 + rr(0, 1.2), rr(1.4, 2.2), rr(1.2, 2), rr(1.4, 2.2), 0, rnd() * 6, 0), pick(GREENS));
// el camino llega desde la espesura: el matorral cierra también el hueco del camino, para que no parezca una salida (el conejo se quedaba saltando contra nada)
[[-1.9, 33.3, 1.9, 1.7, 0.4, 0], [0.1, 33.7, 2.1, 1.9, 2.1, 3], [2, 33.2, 1.8, 1.6, 4.4, 1], [-0.9, 34.6, 2.2, 2.2, 1.2, 4], [1.2, 34.9, 2, 2.1, 5.1, 2]].forEach(([x, z, w, h, r, c]) => blobs.add(mat4(x, groundY(x, 33) + 0.55, z, w, h, w, 0, r, 0), GREENS[c]));

// seto con arco hacia el jardín de ajedrez
hedge(-17.4, -34, 28.4, 6, 6); hedge(17.4, -34, 28.4, 6, 6);
add(scene, tile(new T.BoxGeometry(6.6, 2, 6), 2, 0.7), leafMat, 0, 5.6, -34);
for (const sz of [-30.95, -37.05]) {
  const arch = add(scene, new T.TorusGeometry(3.3, 0.36, 6, 16, Math.PI), lam(0x245a26), 0, 1.5, sz);
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; add(scene, sphGeo, lam(pick([0xb026ff, 0xe9baff, 0xd946ef])), Math.cos(a) * 3.3, 1.5 + Math.sin(a) * 3.3, sz + (sz > -34 ? 0.3 : -0.3)).scale.setScalar(rr(0.2, 0.32)); }
  arch.scale.y = 1;
}
shades.push({ x: 0, y: 5.4, z: -34, rx: 4.6, ry: 2.6, rz: 4 });
label('El jardín de ajedrez', 0, 6.1, -30.4, 1.1);
label('El bosque de hongos', 0, 6.1, -37.6, 1.1);

// frutas moradas colgando de las copas
(() => {
  const group = [], FR = [[-12, 12, 8.5], [-6, 9, 9], [-8, 1, 8], [-14, 0, 9.5], [-4, 4, 10], [18, -3, 8], [23, -9, 8.6], [17, -11, 9], [-18, -12, 8.4], [-23, -17, 9], [20, 24, 8], [25, 30, 8.8], [-15, 9, 10]];
  // todas se dibujan en dos órdenes (hilos y frutas), y aun así cada una se mece por su cuenta
  const threads = makeInst(new T.CylinderGeometry(0.025, 0.025, 2.4, 4).translate(0, -1.2, 0), lam(0x2a3a1a), FR.length), fruits = makeInst(new T.SphereGeometry(1, 12, 9).translate(0, -2.75, 0), lam(0x7b2fd0, { emissive: 0x2a0850 }), FR.length);
  FR.forEach(([x, z, y]) => { const s = rr(0.42, 0.62), b = { x, y: groundY(x, z) + y + 2.4, z, s, p: rnd() * 6 }; group.push(b); threads.add(mat4(b.x, b.y, b.z, 1, 1, 1)); fruits.add(mat4(b.x, b.y, b.z, 1, 1, 1)); });
  threads.done(); fruits.done();
  const fm = new T.Matrix4(), fs = new T.Matrix4(), ft = new T.Matrix4();
  tickers.push((t) => {
    group.forEach((b, i) => {
      mat4(b.x, b.y, b.z, 1, 1, 1, Math.cos(t * 0.7 + b.p) * 0.05, 0, Math.sin(t * 0.9 + b.p) * 0.07); threads.im.setMatrixAt(i, _m);
      // la fruta cuelga a 2.75 del nudo: se agranda alrededor de su propio centro, no del nudo
      fm.copy(_m).multiply(ft.makeTranslation(0, -2.75, 0)).multiply(fs.makeScale(b.s, b.s, b.s)).multiply(ft.makeTranslation(0, 2.75, 0)); fruits.im.setMatrixAt(i, fm);
    });
    threads.im.instanceMatrix.needsUpdate = fruits.im.instanceMatrix.needsUpdate = true;
  });
})();

// flores, pasto y piedras
(() => {
  const small = makeInst(new T.SphereGeometry(0.15, 7, 5), lam(0xffffff), 700);
  const stalk = makeInst(new T.CylinderGeometry(0.02, 0.02, 1, 3), lam(0xffffff), 700);
  const rocks = makeInst(new T.DodecahedronGeometry(0.3, 0), lam(0xffffff), 70);
  const PURP = [0x8b3fe0, 0xa259f0, 0x6f2bc4, 0xc48bff, 0xb026ff];
  for (let i = 0; i < 300; i++) {
    const x = rr(-27, 27), z = rr(-30, 32), d = pathDist(x, z); if (d < 2.6 || (d > 9 && rnd() < 0.55)) continue;
    const y = groundY(x, z), h = rr(0.25, 0.5);
    stalk.add(mat4(x, y + h / 2, z, 1, h, 1), 0x3d7a2e); small.add(mat4(x, y + h, z, 1, 0.7, 1, 0, rnd() * 6, 0), pick(PURP));
  }
  for (let i = 0; i < 600; i++) {
    const x = rr(-28, 28), z = rr(-30, 33); if (pathDist(x, z) < 2.3) continue;
    rnd(); rnd(); rnd(); rnd(); rnd();   // (aquí iban los conos de pasto: el pasto nuevo se siembra al final)
  }
  for (let i = 0; i < 60; i++) {
    const t = rnd(), p = curve.getPointAt(t), side = rnd() < 0.5 ? -1 : 1, off = rr(2.4, 3.6), tg = curve.getTangentAt(t);
    const x = p.x + tg.z * side * off, z = p.z - tg.x * side * off; if (z < -30) continue;
    rocks.add(mat4(x, groundY(x, z) + 0.08, z, rr(0.6, 1.6), rr(0.4, 0.9), rr(0.6, 1.5), rnd(), rnd() * 6, rnd()), pick([0x8f8b84, 0xa39f97, 0x7b7872]));
  }
  // jardín de ajedrez: lavanda a los lados del tablero
  for (let i = 0; i < 260; i++) {
    const side = i % 2 ? -1 : 1, x = side * rr(8.7, 10.1), z = rr(-80.5, -38), h = rr(0.35, 0.75);
    stalk.add(mat4(x, h / 2, z, 1, h, 1), 0x3d8a35); small.add(mat4(x, h, z, 0.9, 1.5, 0.9, 0, rnd() * 6, 0), pick(PURP));
  }
  small.done(); stalk.done(); rocks.done(); small.im.userData.noCast = stalk.im.userData.noCast = true;
  // flores grandes de cinco pétalos cerca del inicio
  const petal = lam(0x8b3fe0), petal2 = lam(0xa259f0), heart = lam(0xf4c542);
  [[-3, 27.5], [-5.5, 24], [3.6, 28], [5.5, 22.5], [-2.8, 20], [7, 15], [-1.5, 12.5], [8.5, 6], [1.5, 1], [-3.5, -6], [3.5, -15], [-5, -22], [3, -27.5], [-3.2, -28]].forEach(([x, z]) => {
    const g = new T.Group(), h = rr(0.5, 0.95); g.position.set(x, groundY(x, z), z); g.rotation.y = rnd() * 6;
    add(g, new T.CylinderGeometry(0.035, 0.045, h, 4), lam(0x3d7a2e), 0, h / 2, 0);
    const head = new T.Group(); head.position.y = h; head.rotation.set(rr(-0.4, 0.4), 0, rr(-0.4, 0.4)); g.add(head);
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; const p = add(head, sphGeo, i % 2 ? petal : petal2, Math.cos(a) * 0.2, 0.03, Math.sin(a) * 0.2); p.scale.set(0.2, 0.045, 0.13); p.rotation.y = -a; }
    add(head, sphGeo, heart, 0, 0.05, 0).scale.setScalar(0.08);
    scene.add(g);
  });
})();

// ------------------------------------------------------------------ mundo: el jardín de ajedrez
await respiro();
const board = add(scene, tile(new T.PlaneGeometry(16, 44), 4, 11), lam(0xd0d0d0, { map: checkTex }), 0, 0.03, -59);
board.rotation.x = -Math.PI / 2; board.userData.noCast = true;
[[0, -36.85, 16.6, 0.3], [0, -81.15, 16.6, 0.3], [-8.15, -59, 0.3, 44.6], [8.15, -59, 0.3, 44.6]].forEach(([x, z, w, d]) => add(scene, new T.BoxGeometry(w, 0.12, d), goldMat, x, 0.04, z));
hedge(-22.9, -75.8, 1.6, 22.4, 3.2); hedge(-22.9, -48.7, 1.6, 23.4, 3.2); hedge(22.9, -62, 1.6, 50, 3.2); hedge(0, -87.4, 47.4, 1.6, 1.3);
piece('king', -12.5, -45, 8.5, marbleMat); piece('pawn', -12.5, -52.5, 4, marbleMat); piece('pawn', -12.5, -58.5, 4.2, goldMat);
piece('bishop', -12.5, -67, 6.2, terraMat); piece('rook', -12.5, -75, 5.2, goldMat);
piece('rook', 12.5, -55, 5.4, terraMat); piece('knight', 12.5, -61.5, 6, marbleMat, Math.PI); piece('queen', 12.5, -68.5, 7.6, goldMat); piece('pawn', 12.5, -75.5, 4, terraMat);
piece('pawn', -5, -49, 3, marbleMat); piece('pawn', 3, -63, 3, goldMat); piece('pawn', 5, -73, 3, terraMat);
[[-18.5, -40], [-18.5, -49.5], [-18.5, -55.5], [-18.5, -69.5], [-18.5, -77.5], [18.5, -57.5], [18.5, -65], [18.5, -72.5], [18.5, -80]].forEach(([x, z], i) => topiary(x, z, i % 2 ? 1 : 1.2));

// la biblioteca secreta: puerta en un árbol
(() => {
  const x = 17.5, z = -46, a = -1.05, tr = bigTree(x, z, { r: 2.3, h: 11, canopy: 5.5, door: a });
  const dx = x + Math.sin(a) * tr.R, dz = z + Math.cos(a) * tr.R;
  const d = roundDoor(dx, 1.7, dz, a, { radius: 1.1, rim: 0xffd27a });
  places.bibliotecaFuera = { x: dx + d.ox * 3.4, z: dz + d.oz * 3.4, yaw: a };
  pois.push({ x: dx + d.ox * 2.3, z: dz + d.oz * 2.3, r: 3.1, verb: 'Entrar a', label: 'La biblioteca secreta', kicker: 'Detrás de la puerta del árbol', title: 'La biblioteca secreta',
    body: 'Aquí se guarda el poemario «Donde el amor se desviste».', view: hasZone('biblioteca') ? undefined : 'section-poemario', book: !hasZone('biblioteca'), linkText: 'Abrir el poemario',
    face: Math.atan2(-d.ox, -d.oz), at: new T.Vector3(dx, 1.7, dz), do: hasZone('biblioteca') ? () => travel(places.bibliotecaDentro) : null });
  label('Biblioteca secreta', dx + d.ox * 0.5, 4.1, dz + d.oz * 0.5);
})();
// buzón dorado: Contacto
(() => {
  const x = 15.2, z = -39.6, g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = -0.6;
  add(g, new T.CylinderGeometry(0.09, 0.11, 1.5, 6), goldMat, 0, 0.75, 0);
  add(g, new T.BoxGeometry(0.62, 0.42, 1), goldMat, 0, 1.7, 0);
  const top = add(g, new T.CylinderGeometry(0.31, 0.31, 1, 10), goldMat, 0, 1.91, 0); top.rotation.x = Math.PI / 2;
  add(g, new T.BoxGeometry(0.05, 0.42, 0.14), lam(0xd9402c), 0.34, 2, 0.2);
  add(g, new T.BoxGeometry(0.36, 0.05, 0.02), lam(0x4a3200), 0, 1.82, 0.51);
  scene.add(g); colliders.push({ x, z, r: 0.55 }); aoList.push({ x, z, r: 1.6 });
  pois.push({ x: x - 0.9, z: z - 0.6, r: 2.5, verb: 'Abrir', label: 'el buzón', kicker: 'El correo del jardín', title: 'Contacto',
    body: 'Para bookings e inquiries, la carta sale desde la página de contacto de Haad.', view: 'book', linkText: 'Ir a Contacto', face: Math.atan2(0.9, 0.6), at: new T.Vector3(x, 1.7, z) });
  label('Contacto', x, 3.1, z, 0.9);
})();
// portón al bosque de los relojes: abierto si ese lugar está cargado (zona-relojes.js)
(() => {
  const open = hasZone('relojes'), g = new T.Group(); g.position.set(-22.9, 0, -62.5); g.rotation.y = Math.PI / 2;
  const slab = lam(0xcfc8b8, { map: slabTex });
  for (const sx of [-1.95, 1.95]) { add(g, new T.BoxGeometry(0.8, 5.2, 1.9), slab, sx, 2.6, 0); }      // sin choque redondo: el pasillo de abajo ya es la pared, al ras de los pilares
  add(g, new T.BoxGeometry(5.2, 0.8, 2), slab, 0, 5.5, 0);
  if (!open) add(g, new T.PlaneGeometry(3.1, 5.1), basic(0x120824), 0, 2.55, 0.05);
  glow(g, 0x6a3cff, 7, 0, 2.4, open ? -1.4 : 0.4, open ? 0.3 : 0.5);
  const hands = [];
  for (const sz of [1, -1]) {
    const face = new T.Group(); face.position.set(0, 7.2, 0); face.rotation.y = sz > 0 ? 0 : Math.PI; g.add(face);
    const rim = add(face, new T.CylinderGeometry(1.15, 1.15, 0.24, 20), goldMat, 0, 0, 0.1); rim.rotation.x = Math.PI / 2;
    add(face, new T.CircleGeometry(1, 20), basic(0xffffff, { map: clockTex }), 0, 0, 0.24);
    const hand = new T.Group(); hand.position.set(0, 0, 0.26); face.add(hand); hands.push(hand);
    add(hand, new T.BoxGeometry(0.07, 0.8, 0.02), basic(0x3a2a1a), 0, 0.36, 0);
  }
  add(g, new T.TorusGeometry(0.22, 0.05, 5, 10), goldMat, 0, 8.5, 0);
  scene.add(g); tickers.push((t) => { for (const h of hands) h.rotation.z = -t * 0.6; });
  if (open) {
    regions.push({ x0: -27.5, x1: -21.4, z0: -63.63, z1: -61.37 }); camRegions.push({ x0: -27.5, x1: -21.4, z0: -63.9, z1: -61.1 });
    label('El jardín de ajedrez', -25.8, 9.6, -62.5, 1);
  } else pois.push({ x: -19.6, z: -62.5, r: 3, verb: 'Mirar', label: 'el portón de los relojes', kicker: 'Cuando el reloj marque la hora', title: 'El bosque de los relojes',
    body: 'El conejo ya miró su reloj… muy pronto.\n\nEste portón todavía está cerrado. Aquí seguiría el mundo: Live y ¿Quién es Haad?' });
  label('El bosque de los relojes', -21, 9.6, -62.5, 1);
})();
// galería al final del tablero: las cuatro pinturas del mundo de Hat
const loader = new T.TextureLoader();
[[-10.5, 'El bosque de hongos', 'hongos.jpg'], [-3.5, 'El jardín de ajedrez', 'ajedrez.jpg'], [3.5, 'El bosque de los relojes', 'relojes.jpg'], [10.5, 'La biblioteca secreta', 'biblioteca.jpg']].forEach(([x, title, file]) => {
  const z = -85.3, W = 5.6, H = 3.15, y = 1.15 + H / 2, g = new T.Group(); g.position.set(x, 0, z);
  add(g, new T.BoxGeometry(W + 0.5, H + 0.5, 0.16), goldMat, 0, y, 0);
  add(g, new T.PlaneGeometry(W, H), basic(0xffffff, { map: conPromedio(loader.load(CFG.paint + file), file.slice(0, -4)) }), 0, y, 0.09);
  for (const sx of [-1, 1]) { const leg = add(g, new T.BoxGeometry(0.18, 1.5, 0.18), woodMat, sx * W * 0.36, 0.6, -0.06); leg.rotation.x = 0.12; }
  scene.add(g);
  for (const o of [-2, 0, 2]) colliders.push({ x: x + o, z, r: 1 });
  pois.push({ x, z: z + 2.7, r: 2.9, verb: 'Mirar', label: title, kicker: 'Galería del jardín · pintura de Hat', title, img: CFG.paint + file, wide: true,
    body: 'Una de las cuatro pinturas del mundo de Haad.' });
  label(title, x, y + H / 2 + 0.85, z, 0.8);
});
// atril con el poema
(() => {
  const g = new T.Group(); g.position.set(0, 0, -78);
  add(g, new T.BoxGeometry(0.5, 1.15, 0.5), woodMat, 0, 0.575, 0); add(g, new T.BoxGeometry(0.9, 0.1, 0.8), darkWood, 0, 0.05, 0);
  const book = new T.Group(); book.position.set(0, 1.28, 0.05); book.rotation.x = 0.5; g.add(book);
  add(book, new T.BoxGeometry(1.15, 0.06, 0.8), lam(0x6d2bb0)); for (const sx of [-1, 1]) add(book, new T.BoxGeometry(0.52, 0.07, 0.72), lam(0xf7efd8), sx * 0.27, 0.05, 0).rotation.z = -sx * 0.07;
  glow(g, 0xe9baff, 3.2, 0, 1.6, 0.3, 0.45);
  scene.add(g); colliders.push({ x: 0, z: -78, r: 0.6 });
  pois.push({ x: 0, z: -76.3, r: 2.2, verb: 'Leer', label: 'el poema', kicker: 'Al otro lado del cuadro', title: 'Art', poem: true,
    body: 'Una lágrima corre por mi cara, y mi pecho se siente vacío, al parecer mi corazón está roto, pero no es tu culpa, yo sola me lo rompí por pensar que podría existir una pequeña posibilidad que me eligieras a mí, pero al final sé que no es así.\n\n— Haad', view: 'section-art', linkText: 'Ver Art en haad.world', face: Math.PI, at: new T.Vector3(0, 1.4, -78) });
  label('Art', 0, 2.75, -78, 0.8);
})();

// lago, colinas y nubes a lo lejos
add(scene, new T.PlaneGeometry(320, 90), basic(0x62b4e2), 0, -0.3, -134).rotation.x = -Math.PI / 2;
[[-70, -170, 60, 16], [0, -190, 80, 20], [75, -175, 62, 15], [-140, -110, 58, 17], [140, -110, 58, 17], [-120, -40, 44, 12], [120, -44, 44, 12], [-40, -200, 46, 26], [45, -205, 50, 24]]
  .forEach(([x, z, r, h], i) => { const m = add(scene, sphGeo, basic(i > 6 ? 0x8fb7c9 : pick([0x79b86c, 0x86c27a, 0x6fae66]), { fog: false }), x, -2, z); m.scale.set(r, h, r * 0.8); });

const sky = new T.Group(); scene.add(sky);
const skyU = { top: { value: new T.Color(0x3f7f8f) }, bot: { value: new T.Color(0x8fc4c9) } };
const dome = add(sky, new T.SphereGeometry(480, 16, 10), new T.ShaderMaterial({
  uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y * 1.5 + 0.04, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, pow(h, 0.65)), 1.0); }'
}));
dome.renderOrder = -3;
const cloudMat = basic(0xffffff, { map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: 0.95 }); cloudMat.userData.fuseOk = true;   // las nubes casi no se pisan: pueden ir fundidas
for (let i = 0; i < 14; i++) {
  const a = i / 14 * 6.28 + rr(-0.2, 0.2), el = rr(0.12, 0.5), R = 400, s = rr(110, 190);
  const c = add(sky, new T.PlaneGeometry(s, s * 0.5), cloudMat, Math.sin(a) * R * Math.cos(el), R * Math.sin(el), Math.cos(a) * R * Math.cos(el));
  c.lookAt(0, 30, 0); c.renderOrder = -2;
}

// rayos de luz y luciérnagas del bosque
const rays = [];
[[-4, 14], [8, 4], [-14, -6], [4, -20], [16, 20], [-20, 22], [12, -16]].forEach(([x, z]) => {
  const m = add(scene, new T.PlaneGeometry(rr(4, 7), 34), basic(0xfff1c0, { map: rayTex, transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), x, 15.5, z);
  m.rotation.set(0, rr(-0.5, 0.5), 0.3); rays.push(m);
});
const FLY = 70, flyBase = [], flyGeo = new T.BufferGeometry(), flyPos = new Float32Array(FLY * 3);
for (let i = 0; i < FLY; i++) flyBase.push([rr(-26, 26), rr(0.6, 4.5), rr(-29, 31), rnd() * 6.28, rr(0.3, 0.8)]);
flyGeo.setAttribute('position', new T.BufferAttribute(flyPos, 3));
const flies = new T.Points(flyGeo, new T.PointsMaterial({ size: 0.42, map: glowTex, color: 0xfff0a0, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
flies.frustumCulled = false; scene.add(flies);

// motas de polen: flotan alrededor de la cámara y la siguen (se reacomodan en una caja de 28 m)
const moteU = { uTime: windU.uTime, uC: { value: new T.Vector3() }, uA: { value: 1 }, k: { value: 300 }, map: { value: glowTex } };
(() => {
  const n = 120, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = Math.random() * 28; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = Math.random() * 28; }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const pts = new T.Points(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: moteU,
    vertexShader: 'uniform float uTime; uniform vec3 uC; uniform float k; varying float vA; void main(){ vec3 p = position; p.x += sin(uTime * 0.21 + p.y * 2.1 + p.z) * 0.9; p.z += cos(uTime * 0.17 + p.x * 1.3) * 0.9; p.y += uTime * (0.05 + 0.1 * fract(position.x * 3.7)); p.xz = mod(p.xz - uC.xz + 14.0, 28.0) - 14.0 + uC.xz; p.y = mod(p.y, 9.0) + uC.y - 0.5; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float d = -mv.z; vA = smoothstep(1.0, 4.0, d) * (1.0 - smoothstep(14.0, 24.0, d)) * (0.5 + 0.5 * sin(uTime * 1.3 + position.z * 9.0)); gl_PointSize = 0.085 * k / max(0.1, d); }',
    fragmentShader: 'uniform sampler2D map; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(1.0, 0.95, 0.75, vA * uA * texture2D(map, gl_PointCoord).a); }' }));
  pts.frustumCulled = false; pts.userData.noShadow = true; scene.add(pts);
})();

// ------------------------------------------------------------------ modelos libres (Kenney, CC0): se cargan aparte y aparecen al llegar
const gltf = T.GLTFLoader ? new T.GLTFLoader() : null, modelCache = new Map(), matCache = new Map(), mixers = [];
// los paquetes vienen en tonos turquesa y durazno; aquí se llevan a la paleta del jardín
const RECOLOR = { dirt: 0x8d8578, stone: 0xa9a7a0, stoneDark: 0x86847e, grass: 0x4c9a36, leafsDark: 0x2f6f2c, woodBark: 0x6f5238, woodBarkDark: 0x5f452e, wood: 0x9a6a3e, woodDark: 0x7a5230, woodInner: 0xd9c09a, colorPurple: 0x9a59f0, colorRed: 0xd9402c, colorTan: 0xe6c08a };
function toLambert(m) {
  if (!matCache.has(m.uuid)) {
    const c = RECOLOR[m.name] !== undefined ? new T.Color(RECOLOR[m.name]) : m.color ? m.color.clone().convertLinearToSRGB() : new T.Color(1, 1, 1);
    if (m.map) m.map.encoding = T.LinearEncoding;
    matCache.set(m.uuid, new T.MeshLambertMaterial({ color: c, map: m.map || null, vertexColors: !!m.vertexColors }));
  }
  return matCache.get(m.uuid);
}
// todos los modelos viajan en un solo archivo (models.json, GLB en base64)
// (se ponen cuando el mundo ya terminó de armarse, aunque lleguen antes: así siempre queda igual)
let yaArmado = null; const armado = new Promise((r) => { yaArmado = r; });
const packed = Promise.all([gltf ? fetch(CFG.base + 'models/models.json').then((r) => r.json()).catch(() => null) : null, armado]).then(([todos]) => todos);
function loadModel(path) {
  if (!modelCache.has(path)) modelCache.set(path, new Promise((res) => {
    packed.then((all) => {
      if (!all || !all[path]) return res(null);
      const bin = atob(all[path]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      gltf.parse(buf.buffer, CFG.base + 'models/' + path.slice(0, path.indexOf('/') + 1), (g) => {
      g.scene.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(toLambert) : toLambert(o.material); });
      const b = new T.Box3().setFromObject(g.scene); g.h = Math.max(0.001, b.max.y - b.min.y); g.minY = b.min.y; res(g);
      }, () => res(null));
    });
  }));
  return modelCache.get(path);
}
const props = { list: [], pend: 0, ready: false };   // modelos ya puestos en el mundo, a la espera de fundirse (ver fuseProps)
function put(path, x, z, h, o = {}) {
  if (!gltf) return;
  if (o.r) colliders.push({ x, z, r: o.r });
  props.pend++;
  loadModel(path).then((g) => {
    props.pend--;
    if (g) {
      const m = g.scene.clone(), s = h / g.h;
      m.scale.setScalar(s); m.position.set(x, (o.y !== undefined ? o.y : groundY(x, z)) - g.minY * s - (o.sink || 0), z); m.rotation.y = o.rot || 0;
      scene.add(m); shadowize(m);
      if (o.then) { m.userData.noFuse = true; o.then(m, g); } else props.list.push(m);      // lo que alguien más va a manejar no se funde
    }
    if (!props.pend) fuseProps();
  });
}
(() => {
  let sd = 77; const r2 = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }, rb = (a, b) => a + (b - a) * r2();
  // árboles de varias especies entre el anillo del bosque
  const TREES = ['n/tree_oak_dark', 'n/tree_detailed_dark', 'n/tree_fat_darkh', 'n/tree_pineRoundC', 'n/tree_default_dark'];
  for (let z = -26; z <= 34; z += 6) for (const sx of [-1, 1]) put(TREES[(r2() * 5) | 0], sx * rb(33.5, 36), z + rb(-1.5, 1.5), rb(9, 14), { rot: r2() * 6, sink: 0.2 });
  for (let x = -24; x <= 24; x += 7) put(TREES[(r2() * 5) | 0], x + rb(-1.5, 1.5), rb(38, 40), rb(9, 14), { rot: r2() * 6, sink: 0.2 });
  // rocas, troncos y tocones
  [['n/rock_largeA', 8.5, 22.5, 1.1, 1.1], ['n/rock_largeC', -7, 28.5, 0.9, 0.9], ['n/rock_largeE', 12.5, 10.5, 1.6, 1.3], ['n/stone_tallB', -16, -8, 3.4, 1.1], ['n/rock_tallD', 24.5, 11, 3.8, 1.3],
   ['n/rock_largeB', -25, -25, 1.8, 1.5], ['n/stone_largeD', 4, -21, 1.2, 1], ['n/stump_old', -1.5, 6.5, 1, 0.8], ['n/stump_roundDetailed', 14, -21, 1, 0.9], ['n/log_large', 10.5, 27, 1, 1.2], ['n/log_stack', -10.5, -3.5, 1.5, 1.4],
   ['n/rock_largeA', -19, 26, 1.4, 1.2], ['n/stone_tallB', 25, -26, 3, 1]]
    .forEach(([p, x, z, h, r]) => put(p, x, z, h, { r, rot: r2() * 6, sink: 0.08 }));
  // arbustos, flores y hongos del paquete
  for (let i = 0; i < 16; i++) { const x = rb(-26, 26), z = rb(-29, 31); if (pathDist(x, z) > 4.5) put(r2() < 0.5 ? 'n/plant_bushLarge' : 'n/plant_bushDetailed', x, z, rb(1.1, 1.9), { rot: r2() * 6, sink: 0.05 }); }
  for (let i = 0; i < 26; i++) {
    const t = r2(), c = curve.getPointAt(t), tg = curve.getTangentAt(t), side = r2() < 0.5 ? -1 : 1, off = rb(2.7, 5.5), x = c.x + tg.z * side * off, z = c.z - tg.x * side * off;
    if (z < -30 || z > 31) continue;
    put(['n/flower_purpleA', 'n/flower_purpleB', 'n/flower_purpleC', 'n/mushroom_redGroup', 'n/mushroom_tanGroup'][(r2() * 5) | 0], x, z, rb(0.6, 1), { rot: r2() * 6 });
  }
  put('n/sign', -2.7, 23.2, 1.5, { rot: 0.5 }); if (gltf) colliders.push({ x: -2.39, z: 22.77, r: 0.95 });      // un solo choque para el letrero y el farol de al lado: entre los dos quedaba un rincón donde el conejo se clavaba, a tres pasos de la llegada
  // faroles a lo largo del camino y en el jardín
  const lantern = (x, z, h = 2.9) => { put('t/lantern', x, z, h, { r: 0.3, sink: 0.05 }); glow(scene, 0xffc76a, 2.6, x, groundY(x, z) + h * 0.86, z, 0.75); };
  [0.14, 0.27, 0.4, 0.53, 0.66, 0.78].forEach((t, i) => { const c = curve.getPointAt(t), tg = curve.getTangentAt(t), s = i % 2 ? -1 : 1; lantern(c.x + tg.z * s * 2.9, c.z - tg.x * s * 2.9); });
  for (const sx of [-1, 1]) { lantern(sx * 9, -38.4, 3.2); lantern(sx * 9, -80.2, 3.2); put('n/statue_column', sx * 15.4, -84.6, 4.2, { r: 0.7 }); put('n/pot_large', sx * 7, -84.4, 1.1, { r: 0.5 }); put('n/pot_large', 0, -84.4, 1.1, { r: 0.5 }); }
  // la oruga, sobre un tocón junto al camino
  const ox = 8.3, oz = 13.2, top = groundY(ox, oz) + 0.85;
  put('n/stump_round', ox, oz, 0.9, { r: 0.85 });
  if (gltf) loadModel('p/animal-caterpillar').then((g) => {
    if (!g) return;
    const m = g.scene; m.scale.setScalar(1.1); m.position.set(ox, top, oz); m.rotation.y = -1.9; m.userData.noFuse = true; scene.add(m); shadowize(m);
    const clip = g.animations.find((a) => a.name === 'idle') || g.animations[0];
    if (clip) { const mx = new T.AnimationMixer(m); mx.clipAction(clip).play(); mixers.push(mx); }
  });
  pois.push({ x: ox - 1.5, z: oz + 0.5, r: 2.4, verb: 'Hablar con', label: 'la oruga', kicker: 'Sobre el tocón', title: 'La oruga',
    body: '«¿Y tú quién eres?»\n\nSigue las notas doradas, conejito: cada puerta de este jardín guarda algo de Haad.' });
  label('La oruga', ox, top + 1.6, oz, 0.8);
  tickers.push((t, dt) => { for (const mx of mixers) mx.update(dt); });
})();

// ------------------------------------------------------------------ el conejo (rabbit3.js: esculpido, con pelo y esqueleto)
await respiro();
const rabbit = new T.Group(); scene.add(rabbit);
const CELDA = +(QS.get('malla') || (isTouch ? 0.05 : 0.034)); if (CFG.site) await rabbit3.preparar(CELDA, respiro);
const RB3 = rabbit3({ sky: 0xbfe0ff, gnd: 0x6a8a54, hemi: 0.5, sun: 0xffe8c0, sunDir: [sun.position.x, sun.position.y, sun.position.z], sunI: 3.6,
  rim: 0xd8c8ff, rimI: 1.3, rimDir: [-sun.position.x, sun.position.y * 0.6, -sun.position.z], shells: 16, dens: 80, len: 0.033 }, CELDA);
// (la malla del conejo se repite una vez por cada capa de pelo: con la celda de 0.028 eran casi 40 mil triángulos por capa. De cerca se ve igual con menos
//  de la mitad, y además se arma más rápido al cargar.)
const RB = RB3.group, RU = RB3.U; RB.scale.setScalar(0.88); rabbit.add(RB);
const shadow = add(scene, new T.CircleGeometry(0.55, 14), basic(0x000000, { transparent: true, opacity: 0.32, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2;

// polvo y chispas: nubes de puntos de vida corta
function makePuffs(n, additive) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dat = new Float32Array(n * 2), geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setAttribute('dat', new T.BufferAttribute(dat, 2));
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, uniforms: { map: { value: glowTex }, k: { value: 300 } },
    vertexShader: 'attribute vec3 color; attribute vec2 dat; uniform float k; varying vec4 vC; void main(){ vC = vec4(color, dat.y); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = dat.x * k / max(0.1, -mv.z); }',
    fragmentShader: 'uniform sampler2D map; varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb, vC.a * texture2D(map, gl_PointCoord).a); }' });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.userData.noShadow = true; scene.add(pts);
  const vel = new Float32Array(n * 3), life = new Float32Array(n), span = new Float32Array(n), size = new Float32Array(n), grav = new Float32Array(n); let cur = 0, live = 0;
  return { mat,
    emit(x, y, z, vx, vy, vz, s, t, c, g = 0) { const i = cur; cur = (cur + 1) % n; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz; life[i] = span[i] = t; size[i] = s; grav[i] = g; _c.set(c).toArray(col, i * 3); live = n; },
    tick(dt) {
      if (!live) return; live = 0; const drag = Math.exp(-2.2 * dt);
      for (let i = 0; i < n; i++) {
        if (life[i] <= 0) { dat[i * 2 + 1] = 0; continue; }
        life[i] -= dt; live++; vel[i * 3 + 1] -= grav[i] * dt; for (let a = 0; a < 3; a++) { pos[i * 3 + a] += vel[i * 3 + a] * dt; vel[i * 3 + a] *= drag; }
        const f = Math.max(0, life[i] / span[i]); dat[i * 2] = size[i] * (additive ? 0.4 + 0.6 * f : 1.7 - 0.7 * f); dat[i * 2 + 1] = additive ? f : f * 0.55;
      }
      geo.attributes.position.needsUpdate = geo.attributes.dat.needsUpdate = geo.attributes.color.needsUpdate = true;
    } };
}
const dust = makePuffs(48, false), sparks = makePuffs(64, true);
function dustRing(x, y, z, n, sp, c) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, v = sp * (0.5 + rnd() * 0.7); dust.emit(x + Math.cos(a) * 0.25, y + 0.08, z + Math.sin(a) * 0.25, Math.cos(a) * v, 0.5 + rnd() * 0.9, Math.sin(a) * v, 0.5 + rnd() * 0.5, 0.45 + rnd() * 0.3, c, -0.6); } }
function sparkle(x, y, z, n, c) { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, e = rnd() * 2 - 1, r = Math.sqrt(1 - e * e), v = 1.6 + rnd() * 2.4; sparks.emit(x, y, z, Math.cos(a) * r * v, e * v + 1.2, Math.sin(a) * r * v, 0.28 + rnd() * 0.3, 0.5 + rnd() * 0.5, c, 3.5); } }

// ------------------------------------------------------------------ las notas doradas
const NOTES = [[1.2, 20, 0], [6.5, 8, 0], [-4.5, 11, 0], [9, 18, 3.6], [-17, 19, 0], [21, 1, 0], [-5, -15, 3.6], [-0.5, -24, 0], [19, -12, 3.6], [-3, -44, 0], [16.4, -65, 0], [-3, -70, 0]];
const notes = [];
const noteMat = lam(0xffe07a, { emissive: 0xb07d10 }), noteHead = new T.SphereGeometry(0.2, 10, 8), noteStem = new T.BoxGeometry(0.05, 0.72, 0.05), noteFlag = new T.BoxGeometry(0.36, 0.15, 0.05);
function addNote(x, z, up = 0) {
  const g = new T.Group(), y = groundY(x, z) + 1.05 + up, i = notes.length; g.position.set(x, y, z);
  const h = add(g, noteHead, noteMat, -0.08, -0.25, 0); h.scale.set(1.25, 0.9, 1); h.rotation.z = 0.4;
  add(g, noteStem, noteMat, 0.14, 0.1, 0); add(g, noteFlag, noteMat, 0.27, 0.38, 0).rotation.z = -0.5;
  const gl = glow(g, 0xffd34d, 1.9, 0, 0, 0, 0.55);
  scene.add(g); notes.push({ g, gl, x, y, z, got: false, t: 0, p: i * 1.7 });
}
NOTES.forEach(([x, z, up]) => addNote(x, z, up));

// madriguera: un hueco en un montículo; atajo entre dos lugares (cada una guarda su llegada en spots[own] y lleva a spots[dest])
function burrow(x, z, yaw, own, dest, name) {
  const y = groundY(x, z), g = new T.Group(), sx = Math.sin(yaw), sz = Math.cos(yaw); g.position.set(x, y, z); g.rotation.y = yaw;
  const earth = lam(0x7a6242, { map: grainTex });
  const mound = add(g, new T.SphereGeometry(2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), earth, 0, -0.3, -1.1); mound.scale.set(1.15, 0.9, 1.3);
  const mouth = new T.Group(); mouth.position.set(0, 0.74, 0.5); mouth.rotation.x = -0.5; g.add(mouth);
  add(mouth, new T.CircleGeometry(0.86, 18), basic(0x0b0612), 0, 0, 0.02);
  add(mouth, new T.TorusGeometry(0.95, 0.24, 7, 16), lam(0x5a452c, { map: barkTex }), 0, 0, 0);
  for (let i = 0; i < 7; i++) { const a = -0.5 + i / 6 * (Math.PI + 1), st = add(mouth, new T.DodecahedronGeometry(rr(0.2, 0.3), 0), stoneMat, Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0.06); st.rotation.set(rnd() * 3, rnd() * 3, 0); }
  glow(g, 0xb98cff, 3.4, 0, 0.8, 0.8, 0.4);
  scene.add(g);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; blobs.add(mat4(x - sx * 1.1 + Math.cos(a) * 1.5, y + 0.9 + rr(0, 0.5), z - sz * 1.1 + Math.sin(a) * 1.5, rr(0.7, 1.1), rr(0.45, 0.7), rr(0.7, 1.1), 0, rnd() * 6, 0), pick(LAWN)); }
  colliders.push({ x: x - sx * 1.2, z: z - sz * 1.2, r: 1.9 }); aoList.push({ x: x - sx * 0.6, z: z - sz * 0.6, r: 3.6 });
  places[own] = { x: x + sx * 2.3, z: z + sz * 2.3, yaw };
  pois.push({ x: x + sx * 1.7, z: z + sz * 1.7, r: 2.3, verb: 'Bajar por', label: 'la madriguera', kicker: 'Un atajo de conejo', title: name, body: 'Esta madriguera lleva a ' + name + '.', do: () => travel(places[dest]) });
  label('Madriguera · ' + name, x, y + 2.7, z, 0.8);
}

// ------------------------------------------------------------------ el color del suelo (lo comparten el piso y el pasto) y el pasto
await respiro();
const GTEX = [0.92, 0.83, 0.56];   // color medio de la textura de pasto: lo que le multiplica a la pintura del suelo
function gcol(x, z, out) {
  const k = smooth(-37, -31, z), n = vnoise(x * 0.18 + 7, z * 0.18 + 3), n2 = vnoise(x * 0.6, z * 0.6), dap = smooth(0.55, 0.78, vnoise(x * 0.1 + 20, z * 0.1 + 11));
  let r = lerp(0.17, 0.28, n) + dap * 0.2, g = lerp(0.37, 0.5, n) + dap * 0.16, b = lerp(0.11, 0.17, n) + dap * 0.03;
  const stripe = (Math.floor((x + 128) / 4) % 2) ? 1 : 0.9;
  r = lerp(0.29 * stripe, r, k); g = lerp(0.56 * stripe, g, k); b = lerp(0.21 * stripe, b, k);
  let ao = 0.92 + 0.16 * n2;
  for (const o of aoList) { const d = Math.hypot(x - o.x, z - o.z); if (d < o.r) ao = Math.min(ao, lerp(0.5, 1, d / o.r)); }
  if (k > 0.5 && (Math.abs(x) > 28 || z > 32)) ao *= 0.6;
  out[0] = Math.min(1, r * ao * 1.5); out[1] = Math.min(1, g * ao * 1.45); out[2] = Math.min(1, b * ao * 1.5); return out;
}
// pasto: matas de cuatro hojas, sembradas por zonas y repartidas en cuadros para dibujar solo los que se ven
const grassAreas = [];   // {x0,x1,z0,z1,n,h0,h1, skip?(x,z), hk?(x,z), tint?(x,z,out)}
const grassChunks = [];
const grassMat = swayMat(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), GRASS_SWAY);
grassMat.color.setRGB(GTEX[0] * 0.98, GTEX[1] * 1.08, GTEX[2] * 1.02);
function* buildGrass() {
  const pos = [], nor = [], col = [], idx = [];
  [[0.3, 0.2, 1, 0.04], [1.9, 0.34, 0.74, 0.036], [3.5, 0.26, 0.88, 0.04], [5.0, 0.4, 0.62, 0.033]].forEach(([yaw, lean, h, w]) => {
    const b = pos.length / 3, c = Math.cos(yaw), s = Math.sin(yaw), ox = s * 0.05, oz = c * 0.05;
    [[-w, 0, 0], [w, 0, 0], [-w * 0.7, h * 0.5, lean * 0.35], [w * 0.7, h * 0.5, lean * 0.35], [0, h, lean]].forEach(([x, y, z]) => {
      pos.push(x * c + z * s + ox, y, -x * s + z * c + oz); nor.push(0, 1, 0);
      const t = y / h, k = 0.46 + 0.8 * t; col.push(k * (0.86 + 0.16 * t), k, k * (0.84 - 0.1 * t));
    });
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4);
  });
  const aP = new T.Float32BufferAttribute(pos, 3), aN = new T.Float32BufferAttribute(nor, 3), aC = new T.Float32BufferAttribute(col, 3), CELL = 20, cells = new Map(), c3 = [0, 0, 0];
  for (const A of grassAreas) {
    const tint = A.tint || gcol;
    for (let i = 0; i < A.n; i++) {
      if ((i & 511) === 511) yield;
      const x = rr(A.x0, A.x1), z = rr(A.z0, A.z1), s0 = rr(0.75, 1.25), h0 = rr(A.h0, A.h1), yaw = rnd() * 6.283;
      if (A.skip && A.skip(x, z)) continue;
      let hit = false; for (const c of colliders) { const dx = x - c.x, dz = z - c.z, r = c.r * 0.86; if (dx * dx + dz * dz < r * r) { hit = true; break; } }
      if (hit) continue;
      const key = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); let a = cells.get(key); if (!a) cells.set(key, a = []);
      const hk = (A.hk ? A.hk(x, z) : 1) * (0.7 + 0.6 * vnoise(x * 0.35 + 3, z * 0.35 + 9)); tint(x, z, c3);
      a.push(x, groundY(x, z) - 0.02, z, s0 * (0.6 + 0.4 * hk) * (A.wide || 1), h0 * hk, yaw, c3[0], c3[1], c3[2]);
    }
  }
  let mix = 987654321; const tmp = new Array(9);
  for (const a of cells.values()) {
    yield;
    const n = a.length / 9, g = new T.BufferGeometry();
    for (let i = n - 1; i > 0; i--) {      // barajadas: así "las primeras N" son siempre un raleo parejo (por calidad y por distancia) y no se pierde primero una zona entera
      mix = (Math.imul(mix, 1664525) + 1013904223) >>> 0; const j = Math.floor(mix / 4294967296 * (i + 1)), A = i * 9, B = j * 9;
      if (j !== i) { for (let q = 0; q < 9; q++) tmp[q] = a[A + q]; for (let q = 0; q < 9; q++) a[A + q] = a[B + q]; for (let q = 0; q < 9; q++) a[B + q] = tmp[q]; }
    } g.setAttribute('position', aP); g.setAttribute('normal', aN); g.setAttribute('color', aC); g.setIndex(idx);
    const im = new T.InstancedMesh(g, grassMat, n), ic = new Float32Array(n * 3); let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < n; i++) { const o = i * 9; im.setMatrixAt(i, mat4(a[o], a[o + 1], a[o + 2], a[o + 3], a[o + 4], a[o + 3], 0, a[o + 5], 0)); ic[i * 3] = a[o + 6]; ic[i * 3 + 1] = a[o + 7]; ic[i * 3 + 2] = a[o + 8]; cx += a[o]; cy += a[o + 1]; cz += a[o + 2]; }
    im.instanceColor = new T.BufferAttribute(ic, 3);
    const ctr = new T.Vector3(cx / n, cy / n, cz / n); g.boundingSphere = new T.Sphere(ctr, CELL * 0.75 + 2);
    const box = new T.Box3(); for (let i = 0; i < n; i++) { const o = i * 9; box.expandByPoint(_p.set(a[o], a[o + 1], a[o + 2])); box.max.y = Math.max(box.max.y, a[o + 1] + a[o + 4] * 1.05); }
    box.min.x -= 0.7; box.min.z -= 0.7; box.max.x += 0.7; box.max.z += 0.7; box.min.y -= 0.2; box.max.y += 0.3;      // las hojas se abren y se mecen un poco hacia los lados
    im.userData.noCast = true; im.userData.n = n; im.userData.c = ctr; im.userData.box = box; im.receiveShadow = true; scene.add(im); grassChunks.push(im);
  }
}

// ------------------------------------------------------------------ lugares añadidos (zona-*.js) y, al final, el suelo con las sombras de todo
const alFinal = [];      // lo que un lugar necesita hacer cuando ya se armó todo
const API = {
  T, scene, clamp, lerp, smooth, angDiff, rnd, rr, pick, hash, vnoise, groundY, grounds, colliders, platforms, aoList, pois, tickers, regions, camRegions, ambiences, places, zoneAt,
  canvasTex, photo, tex: { grain: grainTex, leaf: leafTex, bark: barkTex, wood: woodTex, grass: grassTex, path: pathTex, rock: rockTex, slab: slabTex, marble: marbleTex, check: checkTex, glow: glowTex, ray: rayTex, portal: portalTex, clock: clockTex },
  lam, basic, phong, tile, add, glow, mat4, makeInst, blobs, dots: spots, trunks, sphGeo, blobGeo, GREENS, LAWN, CAP, ramp, swayMat, windU, shades, shadowize, grassAreas, gcol, GTEX,
  mats: { stem: stemMat, gill: gillMat, wood: woodMat, darkWood, stone: stoneMat, gold: goldMat, marble: marbleMat, terra: terraMat, leaf: leafMat },
  mushroom, roundDoor, ringTree, bigTree, hedge, topiary, piece, label, put, loadModel, addNote, burrow,
  respiro, alArmar: (f) => alFinal.push(f),
  travel: (to, o) => travel(to, o), openPanel: (p) => openPanel(p), tone: (f, d, o) => tone(f, d, o), sfx: () => sfx,
  get P() { return P; }, get cam() { return cam; }, get state() { return state; }
};
for (const zn of ZONAS) { await respiro(); try { await zn.build(API); } catch (e) { console.error('zona ' + zn.id + ': ' + (e && e.stack || e)); } }
// madriguera del bosque de hongos: el atajo de vuelta desde los relojes
if (places.relojesMadriguera) burrow(-7.8, 20.2, 1.04, 'hongosMadriguera', 'relojesMadriguera', 'El bosque de los relojes');
// suelo y camino: se pintan al final, con las sombras de todo
blobs.done(); spots.done(); trunks.done();
await respiro();
await (async () => {
  const geo = new T.PlaneGeometry(128, 144, 64, 72); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -32);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c3 = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    if ((i & 511) === 511) await respiro();
    const x = p.getX(i), z = p.getZ(i); p.setY(i, groundY(x, z));
    gcol(x, z, c3); col[i * 3] = c3[0]; col[i * 3 + 1] = c3[1]; col[i * 3 + 2] = c3[2];
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.computeVertexNormals();
  add(scene, tile(geo, 26, 29), lam(0xffffff, { vertexColors: true, map: grassTex })).userData.noCast = true;
  // pasto del bosque (más corto junto al camino) y césped parejo a los lados del tablero
  grassAreas.push({ x0: -28.5, x1: 28.5, z0: -30.6, z1: 33.5, n: 13000, h0: 0.3, h1: 0.6, skip: (x, z) => pathDist(x, z) < 2.1, hk: (x, z) => 0.4 + 0.6 * smooth(2, 4.4, pathDist(x, z)) });
  for (const sx of [-1, 1]) grassAreas.push({ x0: sx > 0 ? 8.5 : -22.2, x1: sx > 0 ? 22.2 : -8.5, z0: -86.4, z1: -37.2, n: 4200, h0: 0.14, h1: 0.22, wide: 0.8 });
  await porPartes(buildGrass());

  const N = 100, ACROSS = [-1, -0.62, 0, 0.62, 1], pos = [], pc = [], uv = [], idx = [];
  const cols = [new T.Color(0x6f9440), new T.Color(0xd9b98a), new T.Color(0xf2d6a6), new T.Color(0xd9b98a), new T.Color(0x6f9440)];
  for (let i = 0; i <= N; i++) {
    const t = i / N, c = curve.getPointAt(t), tg = curve.getTangentAt(t), w = 2.05 + 0.3 * Math.sin(t * 23);
    ACROSS.forEach((a, j) => {
      const x = c.x + tg.z * a * w, z = c.z - tg.x * a * w, s = 0.9 + 0.2 * vnoise(x * 0.8, z * 0.8);
      pos.push(x, groundY(x, z) + 0.05, z); pc.push(cols[j].r * s, cols[j].g * s, cols[j].b * s); uv.push(a * 0.6, t * 14);
    });
    if (i < N) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
  }
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); pg.setAttribute('color', new T.Float32BufferAttribute(pc, 3)); pg.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  pg.setIndex(idx); pg.computeVertexNormals();
  add(scene, pg, lam(0xffffff, { vertexColors: true, map: pathTex, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })).userData.noCast = true;
})();

// ------------------------------------------------------------------ sonido (se arma con el primer clic)
const audio = { ctx: null, on: true, master: null };
function initAudio() {
  if (audio.ctx) return;
  try { const AC = window.AudioContext || window.webkitAudioContext; audio.ctx = new AC(); audio.master = audio.ctx.createGain(); audio.master.gain.value = 0.55; audio.master.connect(audio.ctx.destination); } catch (e) { audio.ctx = null; }
}
function tone(freq, dur, o = {}) {
  if (!audio.ctx || !audio.on) return;
  try {
    const t0 = audio.ctx.currentTime + (o.delay || 0), osc = audio.ctx.createOscillator(), g = audio.ctx.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * o.slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.gain || 0.12, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(audio.master); osc.start(t0); osc.stop(t0 + dur + 0.05);
  } catch (e) { /* sin sonido */ }
}
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32];
const sfx = {
  hop: () => tone(190, 0.07, { type: 'triangle', gain: 0.03, slide: 0.6 }),
  land: (k) => tone(120, 0.09, { type: 'triangle', gain: 0.02 + 0.07 * k, slide: 0.5 }),
  binky: () => { tone(520, 0.16, { type: 'triangle', gain: 0.07, slide: 1.8 }); tone(780, 0.22, { gain: 0.05, slide: 1.5, delay: 0.06 }); },
  jump: () => tone(250, 0.2, { type: 'triangle', gain: 0.08, slide: 2.1 }),
  boing: () => tone(170, 0.34, { gain: 0.14, slide: 3.2 }),
  note: (i) => { tone(SCALE[i % 12], 0.5, { gain: 0.14 }); tone(SCALE[i % 12] * 1.5, 0.65, { gain: 0.07, delay: 0.08 }); },
  open: () => { tone(392, 0.5, { gain: 0.07 }); tone(587.33, 0.6, { gain: 0.06, delay: 0.07 }); tone(784, 0.8, { gain: 0.05, delay: 0.14 }); },
  warp: () => { tone(620, 0.42, { gain: 0.07, slide: 0.35 }); tone(930, 0.5, { gain: 0.04, slide: 0.4, delay: 0.05 }); },
  all: () => { [0, 2, 4, 5, 7, 9, 11].forEach((n, k) => tone(SCALE[n], 0.5, { gain: 0.1, delay: k * 0.09 })); }
};

// ------------------------------------------------------------------ estado del juego
const P = { x: 0.4, z: 25, y: 0, vx: 0, vz: 0, vy: 0, v0: 0, yaw: 0.55, yawRate: 0, ground: true, hopping: false, moving: false, squash: 0, idle: 0, jumpBuf: 0, jumpHeld: false, cut: false,
  tg: 9, coyote: 0, airJumps: 0, runT: 0, run: 0, spin: 0, spinDir: 1 };
P.y = groundY(P.x, P.z);
const cam = { yaw: 0.55, pitch: 0.3, dist: 7.5, cur: 5.2, ty: P.y, manual: -10, recenter: false, lift: 0 };
let lightSnap = true;   // al llegar de un salto a otro sitio, las luces de allá se encienden de una (ver updateLights)
let state = 'title', zoneName = '', count = 0, activePoi = null;   // title · play · panel · travel · away (en una sección del sitio) · book · map
if (!SITE) stage.classList.add('j3-at-title');
const keys = new Set();
const ptr = { joy: null, look: null, jump: false };
let padJump = false;
if (isTouch) stage.classList.add('j3-is-touch');

const inRect = (x, z, x0, x1, z0, z1) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
const inAny = (list, x, z) => { for (const r of list) if (r.fn ? r.fn(x, z) : (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)) return true; return false; };
const inside = (x, z) => inAny(regions, x, z);
const insideCam = (x, z) => inAny(camRegions, x, z);
function collide(x, z, y) {
  // varias pasadas: entre dos cosas encimadas, una sola lo dejaba metido dentro de una y luego salía de un tirón
  for (let pass = 0, hit = true; hit && pass < 4; pass++) {
    hit = false;
    for (const c of colliders) {
      if (c.top !== undefined && y >= c.top - 0.35) continue;
      const dx = x - c.x, dz = z - c.z, rad = c.r + 0.42, d2 = dx * dx + dz * dz;
      if (d2 < rad * rad - 1e-7) { const d = Math.sqrt(d2) || 0.001; x = c.x + dx / d * rad; z = c.z + dz / d * rad; hit = true; }
    }
  }
  return [x, z];
}
let floorHit = null;
function floorAt(x, z, y) {
  let f = groundY(x, z); floorHit = null;
  for (const pl of platforms) { if (y < pl.top - 0.35) continue; const dx = x - pl.x, dz = z - pl.z; if (dx * dx + dz * dz < pl.r * pl.r && pl.top > f) { f = pl.top; floorHit = pl; } }
  return f;
}

// ------------------------------------------------------------------ interfaz
const zoneEl = SITE ? SITE.title : $('#j3-zone'), promptEl = $('#j3-prompt'), promptText = $('#j3-promptText'), promptKey = $('#j3-promptKey'), panel = $('#j3-panel'), card = $('#j3-card');
const panelImg = $('#j3-panelImg'), panelKicker = $('#j3-panelKicker'), panelTitle = $('#j3-panelTitle'), panelBody = $('#j3-panelBody'), panelLink = $('#j3-panelLink'), panelClose = $('#j3-panelClose');
const notesCount = $('#j3-notesCount'), titleEl = $('#j3-title'), btnRes = $('#j3-btnRes'), btnSound = $('#j3-btnSound'), stick = $('#j3-stick'), knob = $('#j3-stickKnob');
if (isTouch) { promptKey.textContent = 'Toca'; if ($('#j3-how')) $('#j3-how').textContent = 'Arrastra a la izquierda para moverte y a la derecha para mirar. Toca la cinta dorada para entrar a cada lugar.'; }
if (SITE && SITE.hint) SITE.hint.textContent = isTouch ? 'Arrastra a la izquierda para moverte y a la derecha para mirar' : 'WASD o flechas: moverse · Espacio: saltar · E: entrar · M: mapa · arrastra para mirar';
let zoneTimer = 0;
function showZone(name) { zoneEl.textContent = name; zoneEl.classList.add('on'); clearTimeout(zoneTimer); zoneTimer = setTimeout(() => zoneEl.classList.remove('on'), 3200); }
let panelPoi = null;
function openPanel(p) {
  state = 'panel'; panelPoi = p; sfx.open(); keys.clear(); ptr.joy = ptr.look = null; stick.hidden = true;
  panelKicker.textContent = p.kicker || ''; panelTitle.textContent = p.title; panelBody.textContent = p.body || '';
  if (p.img) { panelImg.src = p.img; panelImg.alt = p.title + ', pintura de Hat'; panelImg.hidden = false; } else panelImg.hidden = true;
  const link = p.link || (p.view ? WEB + '#' + p.view : '');
  if (link) { panelLink.href = link; panelLink.textContent = p.linkText || 'Abrir en haad.world'; panelLink.hidden = false; } else panelLink.hidden = true;
  card.classList.toggle('j3-wide', !!p.wide); card.classList.toggle('j3-poem', !!p.poem);
  promptEl.hidden = true; panel.hidden = false; panelClose.focus();
}
function closePanel() { if (state !== 'panel') return; panel.hidden = true; state = 'play'; canvas.focus(); }
function interact() {
  if (state !== 'play' || !activePoi) return;
  const p = activePoi;
  if (p.do) p.do(p); else if (SITE && (p.view || p.book)) enterView(p); else openPanel(p);
}
// ---- dentro del sitio de Haad: las puertas abren sus secciones, el atril abre su libro, y el mapa y las medallas llevan a cada lugar
function enterView(p) {
  if (p.book) return openBook(p);
  state = 'away'; activePoi = null; promptEl.hidden = true; keys.clear(); ptr.joy = ptr.look = null; stick.hidden = true; sfx.open();
  iris.p = p.at || null;   // el iris se cierra sobre la puerta
  irisTo(0, () => { save(); window.showView(p.view); });
}
let bookReady = false;
const tell = (cmd, key) => { if (bookReady) SITE.frame.contentWindow.postMessage({ libro: cmd, key }, '*'); };
function prepareBook() {
  const f = SITE.frame; if (f.dataset.srcLibro === undefined) return;
  f.addEventListener('load', () => { bookReady = true; if (SITE.libro.classList.contains('on')) tell('abrir'); });
  f.src = f.dataset.srcLibro; delete f.dataset.srcLibro;
}
function openBook(p) {   // el libro sale volando desde el atril y se queda flotando sobre el mundo
  prepareBook(); state = 'book'; activePoi = null; promptEl.hidden = true; keys.clear(); ptr.joy = ptr.look = null; stick.hidden = true; sfx.open();
  const W = stage.clientWidth, H = stage.clientHeight;
  if (p.at) _p.copy(p.at); else _p.set(p.x, P.y + 1.4, p.z);
  _p.project(camera);
  SITE.libro.style.setProperty('--fx', (clamp((_p.x * 0.5 + 0.5) * W, 0, W) - W / 2) + 'px'); SITE.libro.style.setProperty('--fy', (clamp((-_p.y * 0.5 + 0.5) * H, 0, H) - H / 2) + 'px');
  void SITE.libro.offsetWidth; SITE.libro.classList.add('on'); mount.classList.add('leyendo'); tell('abrir');
  setTimeout(() => { if (SITE.libro.classList.contains('on')) SITE.frame.focus(); }, 1300);
}
function closeBook() {
  if (!SITE || !SITE.libro.classList.contains('on')) return;
  SITE.libro.classList.remove('on'); mount.classList.remove('leyendo'); SITE.frame.blur();
  if (state === 'book') state = 'play'; canvas.focus({ preventScroll: true });
}
function openMap() {
  if (SITE && !armadoYa) { alFinal.push(openMap); return; }      // todavía se está armando: se abre apenas esté
  if (state !== 'play') return;
  SITE.map.querySelectorAll('img[data-src]').forEach((i) => { i.src = i.dataset.src; i.removeAttribute('data-src'); });
  const here = PLACE_IDS.indexOf(zoneAt(P.x, P.z)); SITE.map.querySelectorAll('[data-place]').forEach((p) => p.classList.toggle('current', +p.dataset.place === here));
  state = 'map'; keys.clear(); ptr.joy = ptr.look = null; stick.hidden = true; SITE.map.hidden = false;
}
function closeMap() { SITE.map.hidden = true; if (state === 'map') state = 'play'; canvas.focus({ preventScroll: true }); }
function goTo(i, view) {   // a un lugar (su llegada) o directo a una de sus puertas
  if (SITE && !armadoYa) { alFinal.push(() => goTo(i, view)); return; }
  if (state === 'map') closeMap();
  if (state !== 'play') return;
  const poi = view ? pois.find((p) => p.view === view) : null;
  const to = poi ? { x: poi.x, z: poi.z, yaw: poi.face !== undefined ? poi.face : P.yaw } : [places.hongos, places.ajedrez, places.relojes, places.bibliotecaDentro][i];
  if (to) travel(to, { into: poi });
}
const SAVE_KEY = 'haad.jardin3d.v1'; let armadoYa = false;
function save() {
  if (!SITE || !armadoYa) return;      // mientras se arma no hay nada que guardar (y el conejo anda de prueba por todo el mundo)
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ x: P.x, z: P.z, yaw: cam.yaw, mode, got: notes.map((n, i) => n.got ? i : -1).filter((i) => i >= 0) })); } catch (e) { /* sin memoria local */ }
}
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; } }
if (SITE) {
  SITE.stops.forEach((b) => b.addEventListener('click', () => goTo(+b.dataset.g)));
  const mapBtn = document.getElementById('mapBtn');
  if (mapBtn) mapBtn.addEventListener('click', () => { if (SITE.map.hidden) openMap(); else closeMap(); });
  SITE.map.querySelector('.map-close').addEventListener('click', closeMap);
  SITE.map.querySelectorAll('[data-place]').forEach((p) => {
    p.querySelector('.place-go').addEventListener('click', () => goTo(+p.dataset.place));
    p.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => goTo(+p.dataset.place, b.dataset.view)));
  });
  SITE.libro.querySelector('.libro-cerrar').addEventListener('click', closeBook);
  window.addEventListener('message', (e) => { if (e.source === SITE.frame.contentWindow && e.data && e.data.libro === 'cerrar') closeBook(); });
  window.addEventListener('pagehide', save);
}
// viajar entre lugares: el iris se cierra sobre el conejo, cambia de sitio y se abre
const irisEl = document.createElement('div'); irisEl.className = 'j3-iris'; stage.appendChild(irisEl);
const iris = { k: 1, to: 1, cb: null, p: null };
function irisTo(v, cb) { iris.to = v; iris.cb = cb || null; }
function updateIris(dt) {
  if (iris.k === iris.to) return;
  iris.k = iris.to > iris.k ? Math.min(iris.to, iris.k + dt * 2.4) : Math.max(iris.to, iris.k - dt * 2.4);
  if (iris.k >= 1) irisEl.style.display = 'none';
  else {
    if (iris.p) _p.copy(iris.p); else _p.set(P.x, P.y + 0.8, P.z);
    _p.project(camera);
    const W = stage.clientWidth, H = stage.clientHeight, cx = (_p.x * 0.5 + 0.5) * W, cy = (-_p.y * 0.5 + 0.5) * H, r = iris.k * iris.k * Math.hypot(W, H);
    irisEl.style.display = 'block';
    irisEl.style.background = 'radial-gradient(circle at ' + cx.toFixed(0) + 'px ' + cy.toFixed(0) + 'px, transparent ' + r.toFixed(0) + 'px, #0b0612 ' + (r + 3).toFixed(0) + 'px)';
  }
  if (iris.k === iris.to && iris.cb) { const cb = iris.cb; iris.cb = null; cb(); }
}
function place(to) {
  P.x = to.x; P.z = to.z; P.y = groundY(to.x, to.z); P.vx = P.vz = P.vy = 0; P.ground = true; P.hopping = false; P.yaw = to.yaw || 0;
  cam.yaw = to.cam !== undefined ? to.cam : P.yaw + Math.PI; cam.pitch = 0.3; cam.lift = 0; cam.ty = P.y; cam.manual = -10; cam.recenter = false;
  lightSnap = true;
}
function travel(to, o = {}) {
  if (!to || (state !== 'play' && !o.force)) return;
  state = 'travel'; keys.clear(); ptr.joy = ptr.look = null; stick.hidden = true; sfx.warp(); iris.p = null;
  irisTo(0, () => {
    place(to); if (o.then) o.then();
    if (o.into && SITE) {   // desde el mapa: llega a la puerta y entra de una vez
      if (o.into.book) irisTo(1, () => { state = 'play'; openBook(o.into); }); else { state = 'away'; save(); window.showView(o.into.view); }
      return;
    }
    irisTo(1, () => { if (state === 'travel') state = 'play'; });
  });
}
function jump() { if (state === 'play') P.jumpBuf = 0.18; }
function recenter() { if (state === 'play') cam.recenter = true; }
function setCount() { notesCount.textContent = count + ' / ' + notes.length; }

const MODES = [{ n: 'Retro 240p', h: 240 }, { n: '480p', h: 480 }, { n: 'Alta definición', h: 0 }];
// calidad: empieza según el aparato y se acomoda sola a lo que aguanta (se puede fijar con ?q=0..3 en la dirección).
// Cada nivel afloja un poco de todo a la vez: px = tope de píxeles dibujados (en millones), dpr = tope de nitidez, sh = cada cuántos cuadros se rehace la sombra,
// fur = una de cada cuántas capas de pelo se dibuja, grass = cuánto pasto. Nada de esto recompila nada: cambiar de nivel no da tirones.
const QL = [{ px: 4.2, dpr: 2, sh: 1, fur: 1, grass: 1 }, { px: 2.4, dpr: 1.75, sh: 1, fur: 2, grass: 0.75 }, { px: 1.5, dpr: 1.4, sh: 2, fur: 3, grass: 0.5 }, { px: 0.9, dpr: 1.1, sh: 3, fur: 4, grass: 0.3 }];
const Q = { lvl: isTouch ? 1 : 0, top: isTouch ? 1 : 0, lock: QS.has('q'), cast: true, ema: 0, slow: 0, fast: 0, hold: 2, probe: null, upAt: -99, grass: 1, lod: QS.get('pastolod') !== '0', box: true, lodA: 1.3, lodB: 0.018, lodMin: 0.3 };
if (Q.lock) Q.lvl = clamp(parseInt(QS.get('q'), 10) || 0, 0, 3);
function applyQuality() {
  const L = QL[Q.lvl];
  Q.grass = L.grass; for (const g of grassChunks) g.count = Math.max(1, Math.round(g.userData.n * L.grass));      // el raleo por distancia lo afina grassLod en cada cuadro
  RB3.setShells(state === 'title' ? Math.max(1, L.fur - 1) : L.fur);      // en la portada el conejo está cerca: una capa más de pelo
  Q.cast = SHADOW.on && L.sh === 1; RB3.castShadow(Q.cast);               // si la sombra del mundo no se rehace en cada cuadro, la del conejo es solo su mancha suave (así no se le queda atrás)
  applyRes();
}
function setLevel(n) { n = clamp(n, 0, 3); if (n === Q.lvl) return; Q.lvl = n; Q.hold = 0.7; Q.slow = Q.fast = 0; applyQuality(); }
// vigila el ritmo mientras se juega. Si va lento, baja un nivel y mide si sirvió; si ni en el nivel más bajo mejora, el freno no es la calidad
// (un teléfono en ahorro de batería va a 30 cuadros haga lo que haga): vuelve a como estaba y deja de probar. Si va sobrado, vuelve a subir de a uno.
function pace(raw) {
  if (Q.lock || mode !== 2 || raw > 0.25) return;
  if (Q.hold > 0) { Q.hold -= raw; Q.ema = 0; return; }
  Q.ema = Q.ema ? lerp(Q.ema, raw, 0.1) : raw;
  const slow = Q.ema > 1 / 40;
  if (Q.probe) {
    Q.probe.t += raw; if (Q.probe.t < 1.6) return;
    if (!slow || Q.ema < Q.probe.was * 0.88) Q.probe = null;
    else if (Q.lvl < 3) { Q.probe.t = 0; setLevel(Q.lvl + 1); }
    else { const back = Q.probe.from; Q.probe = null; Q.lock = true; setLevel(back); }
    return;
  }
  if (slow) {
    Q.fast = 0; Q.slow += raw;
    if (Q.slow > 1.2 && Q.lvl < 3) { if (clock - Q.upAt < 15) Q.top = Q.lvl + 1; Q.probe = { from: Q.lvl, was: Q.ema, t: 0 }; setLevel(Q.lvl + 1); }
  } else if (Q.ema < 1 / 54 && Q.lvl > Q.top) { Q.slow = 0; Q.fast += raw; if (Q.fast > 8) { Q.upAt = clock; setLevel(Q.lvl - 1); } }
  else Q.slow = Q.fast = 0;
}
let mode = 2, resKey = '';
function applyRes() {
  if (!stage.isConnected) return;
  const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight), m = MODES[mode];
  let pr = 1, cw = w, ch = h;
  if (m.h) { const k = m.h / Math.min(w, h) * (w < h ? 1.25 : 1); cw = Math.round(w * k); ch = Math.round(h * k); }
  else { const L = QL[Q.lvl], dpr = window.devicePixelRatio || 1; pr = clamp(Math.sqrt(L.px * 1e6 / (w * h)), Math.min(dpr, Q.lvl < 3 ? 1 : 0.8), Math.min(dpr, L.dpr)); }   // la nitidez del aparato, hasta el tope del nivel
  const key = cw + 'x' + ch + '@' + pr.toFixed(3);
  if (key !== resKey) { resKey = key; renderer.setPixelRatio(pr); renderer.setSize(cw, ch, false); }      // solo si cambió: rehacer el lienzo cuesta un cuadro
  canvas.classList.toggle('j3-px', !!m.h);
  camera.aspect = w / h; camera.fov = w < h ? 68 : 55; camera.updateProjectionMatrix();
  dust.mat.uniforms.k.value = sparks.mat.uniforms.k.value = moteU.k.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  $('#j3-resName').textContent = m.n;
}
btnRes.addEventListener('click', () => { mode = (mode + 1) % MODES.length; applyRes(); canvas.focus(); });
btnSound.addEventListener('click', () => { audio.on = !audio.on; $('#j3-soundName').textContent = audio.on ? 'sí' : 'no'; btnSound.setAttribute('aria-pressed', String(audio.on)); canvas.focus(); });
window.addEventListener('resize', applyRes);
if (window.ResizeObserver) new ResizeObserver(applyRes).observe(stage);

function startPlay() {
  if (state !== 'title') return;
  initAudio(); stage.classList.remove('j3-at-title');
  if (titleEl) { titleEl.classList.add('j3-gone'); setTimeout(() => { titleEl.hidden = true; }, 650); }
  state = 'play'; cam.manual = -10; applyQuality(); showZone(ZONE_NAME[zoneAt(P.x, P.z)]); canvas.focus({ preventScroll: true });
}
if ($('#j3-btnPlay')) $('#j3-btnPlay').addEventListener('click', startPlay);
promptEl.addEventListener('click', interact);
panelClose.addEventListener('click', closePanel);
panelLink.addEventListener('click', (e) => { if (SITE && panelPoi && panelPoi.view) { e.preventDefault(); const p = panelPoi; closePanel(); enterView(p); } });
// el sonido despierta con el primer gesto (los navegadores no lo dejan sonar antes)
const wake = () => { initAudio(); if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {}); };
window.addEventListener('pointerdown', wake, { passive: true }); window.addEventListener('keydown', wake);
panel.addEventListener('click', (e) => { if (e.target === panel) closePanel(); });
const hold = (el, fn) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(); });
hold($('#j3-btnJump'), () => { ptr.jump = true; jump(); }); hold($('#j3-btnCam'), recenter);
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('#j3-btnJump').addEventListener(ev, () => { ptr.jump = false; });

const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (SITE) {
    if (!SITE.view.classList.contains('active')) return;
    if (SITE.libro.classList.contains('on')) { if (e.key === 'Escape') closeBook(); else if (e.key.startsWith('Arrow')) { e.preventDefault(); tell('tecla', e.key); } return; }
    if (!SITE.map.hidden) { if (e.key === 'Escape') closeMap(); return; }
    if (e.code === 'KeyM' && !e.repeat) { openMap(); return; }
  }
  if (state === 'panel') { if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat)) { e.preventDefault(); closePanel(); } return; }
  if (state === 'title') { if (e.code === 'Enter' && document.activeElement !== $('#j3-btnPlay')) startPlay(); return; }
  if (state !== 'play') return;
  if (MOVE[e.code] || e.code === 'Space') e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'Space') jump();
  if (e.code === 'KeyE' || e.code === 'Enter') { if (document.activeElement && document.activeElement.tagName === 'BUTTON' && e.code === 'Enter') return; interact(); }
  if (e.code === 'KeyQ') recenter();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); ptr.jump = false; });

canvas.addEventListener('pointerdown', (e) => {
  if (state !== 'play') return;
  canvas.focus(); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
  const b = stage.getBoundingClientRect();
  if (e.pointerType === 'touch' && e.clientX - b.left < b.width * 0.5 && !ptr.joy) {
    ptr.joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, bx: b.left, by: b.top };
    stick.style.left = (e.clientX - b.left) + 'px'; stick.style.top = (e.clientY - b.top) + 'px'; knob.style.transform = ''; stick.hidden = false;
  } else if (!ptr.look) ptr.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', (e) => {
  if (ptr.joy && e.pointerId === ptr.joy.id) {
    // la palanca sigue al dedo: si el dedo se aleja más que su radio, el centro se va con él. Así responde de una vez al devolverse
    // (antes había que traer el dedo de vuelta hasta pasar el punto donde había empezado, y mientras tanto el conejo seguía derecho, como trabado)
    const J = ptr.joy, R = 46; let dx = e.clientX - J.x0, dy = e.clientY - J.y0; const l = Math.hypot(dx, dy);
    if (l > R) { const k = 1 - R / l; J.x0 += dx * k; J.y0 += dy * k; dx *= R / l; dy *= R / l; stick.style.left = (J.x0 - J.bx) + 'px'; stick.style.top = (J.y0 - J.by) + 'px'; }
    J.x = dx / R; J.y = -dy / R; knob.style.transform = 'translate(' + (J.x * 34).toFixed(1) + 'px,' + (-J.y * 34).toFixed(1) + 'px)';
  } else if (ptr.look && e.pointerId === ptr.look.id) {
    cam.yaw -= (e.clientX - ptr.look.x) * 0.0055; cam.pitch = clamp(cam.pitch + (e.clientY - ptr.look.y) * 0.004, 0.04, 1.15);
    ptr.look.x = e.clientX; ptr.look.y = e.clientY; cam.manual = clock; cam.recenter = false;
  }
});
const endPtr = (e) => { if (ptr.joy && e.pointerId === ptr.joy.id) { ptr.joy = null; stick.hidden = true; } if (ptr.look && e.pointerId === ptr.look.id) ptr.look = null; };
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr); canvas.addEventListener('lostpointercapture', endPtr);
// en teléfonos el gesto es del juego: que la página (o la aplicación que la muestra) no lo tome para desplazarse
for (const ev of ['touchstart', 'touchmove']) canvas.addEventListener(ev, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
canvas.addEventListener('wheel', (e) => { if (state === 'play') { e.preventDefault(); cam.dist = clamp(cam.dist + Math.sign(e.deltaY) * 0.7, 4, 13); } }, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const padPrev = {};
function readPad(dt) {
  let mx = 0, my = 0;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp || !gp.connected) continue;
    const dz = (v) => Math.abs(v) < 0.2 ? 0 : v, ax = gp.axes;
    mx += dz(ax[0] || 0); my -= dz(ax[1] || 0);
    const lx = dz(ax[2] || 0), ly = dz(ax[3] || 0);
    if (lx || ly) { cam.yaw -= lx * dt * 2.4; cam.pitch = clamp(cam.pitch + ly * dt * 1.6, 0.04, 1.15); cam.manual = clock; }
    const edge = (i, fn) => { const on = !!(gp.buttons[i] && gp.buttons[i].pressed), k = gp.index + ':' + i; if (on && !padPrev[k]) fn(); padPrev[k] = on; };
    edge(0, () => { if (state === 'title') startPlay(); else if (state === 'panel') closePanel(); else if (activePoi) interact(); else jump(); });
    edge(1, () => { if (state === 'panel') closePanel(); else jump(); });
    edge(2, jump); edge(3, recenter); edge(4, recenter); edge(5, recenter);
    padJump = [0, 1, 2].some((i) => gp.buttons[i] && gp.buttons[i].pressed);
    break;
  }
  return [mx, my];
}

// ------------------------------------------------------------------ fundir lo quieto
// Cada pieza suelta (un tallo, una piedra, una tabla) cuesta una orden de dibujo, y otra más en la pasada de sombras: con cientos, un teléfono se ahoga.
// Aquí lo que nunca se mueve se funde, por material y por sector, en unas pocas mallas grandes. Lo que se mueve o se apaga queda como estaba.
const FUSE_CELL = 128, fuseShared = new Map(), fuseStats = { antes: 0, fundidas: 0, mallas: 0 }, liveNodes = new Set();
const PLAIN_OBC = T.Material.prototype.onBeforeCompile, PLAIN_OBR = T.Object3D.prototype.onBeforeRender, _nm = new T.Matrix3(), _inv = new T.Matrix4(), _fm = new T.Matrix4();
// dos materiales que solo difieren en el color se dibujan como uno solo: el color pasa a los vértices
function fuseMaterial(m) {
  if (m.userData.live || !(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshBasicMaterial)) return [m.uuid, m, false];
  const u = (t) => (t ? t.uuid : 0), h = (c) => (c ? c.getHex() : 0);
  const sig = [m.type, u(m.map), u(m.alphaMap), u(m.emissiveMap), u(m.lightMap), u(m.aoMap), u(m.specularMap), u(m.envMap), u(m.normalMap), u(m.bumpMap), h(m.emissive), m.emissiveIntensity, h(m.specular), m.shininess, m.side,
    +!!m.flatShading, +!!m.fog, m.alphaTest, m.opacity, +!!m.depthWrite, +!!m.depthTest, m.blending, +!!m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, +!!m.wireframe, +!!m.colorWrite, m.reflectivity, m.combine].join('|');
  let s = fuseShared.get(sig);
  if (!s) { s = m.clone(); s.color.set(0xffffff); s.vertexColors = true; s.userData = {}; fuseShared.set(sig, s); }
  return [sig, s, true];
}
const plainAttr = (a, n) => !a || (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized && a.itemSize >= n);
function fusable(o) {
  const m = o.material, g = o.geometry;
  if (o.isInstancedMesh || o.isSkinnedMesh || !m || Array.isArray(m) || (m.transparent && !m.userData.fuseOk) || !m.visible || m.isShaderMaterial || m.onBeforeCompile !== PLAIN_OBC || o.customDepthMaterial || o.onBeforeRender !== PLAIN_OBR) return false;
  if (!g || !g.isBufferGeometry || !g.attributes.position || Object.keys(g.morphAttributes).length || g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return false;
  const a = g.attributes;
  return plainAttr(a.position, 3) && plainAttr(a.normal, 3) && plainAttr(a.uv, 2) && plainAttr(a.color, 3) && (!g.index || g.index.count % 3 === 0) && (g.index || a.position.count % 3 === 0);
}
function fuseGroup(parent, list, mat, bake) {
  let nv = 0, ni = 0;
  for (const o of list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const uvOn = !!(mat.map || mat.alphaMap || mat.emissiveMap || mat.specularMap || mat.normalMap || mat.bumpMap), colOn = bake || mat.vertexColors;
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = uvOn ? new Float32Array(nv * 2) : null, C = colOn ? new Float32Array(nv * 3) : null, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v0 = 0, i0 = 0;
  _inv.copy(parent.matrixWorld).invert();
  for (const o of list) {
    const g = o.geometry, at = g.attributes, p = at.position.array, n = at.normal ? at.normal.array : null, uv = at.uv ? at.uv.array : null, m = o.material, cnt = at.position.count;
    const c = at.color && m.vertexColors ? at.color.array : null, cs = c ? at.color.itemSize : 3, cr = bake ? m.color.r : 1, cg = bake ? m.color.g : 1, cb = bake ? m.color.b : 1;
    const e = _fm.multiplyMatrices(_inv, o.matrixWorld).elements, k = _nm.getNormalMatrix(_fm).elements, flip = _fm.determinant() < 0;
    for (let i = 0; i < cnt; i++) {
      const a = i * 3, b = (v0 + i) * 3, x = p[a], y = p[a + 1], z = p[a + 2];
      P[b] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[b + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[b + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (n) {
        const nx = n[a], ny = n[a + 1], nz = n[a + 2], X = k[0] * nx + k[3] * ny + k[6] * nz, Y = k[1] * nx + k[4] * ny + k[7] * nz, Z = k[2] * nx + k[5] * ny + k[8] * nz, l = Math.hypot(X, Y, Z) || 1;
        N[b] = X / l; N[b + 1] = Y / l; N[b + 2] = Z / l;
      } else N[b + 1] = 1;
      if (UV && uv) { UV[(v0 + i) * 2] = uv[i * 2]; UV[(v0 + i) * 2 + 1] = uv[i * 2 + 1]; }
      if (C) { if (c) { C[b] = cr * c[i * cs]; C[b + 1] = cg * c[i * cs + 1]; C[b + 2] = cb * c[i * cs + 2]; } else { C[b] = cr; C[b + 1] = cg; C[b + 2] = cb; } }
    }
    const ix = g.index ? g.index.array : null, n3 = ix ? ix.length : cnt;
    for (let i = 0; i < n3; i += 3) {
      const a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, d = ix ? ix[i + 2] : i + 2;
      I[i0 + i] = v0 + a; I[i0 + i + 1] = v0 + (flip ? d : b); I[i0 + i + 2] = v0 + (flip ? b : d);
    }
    v0 += cnt; i0 += n3;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3));
  if (UV) geo.setAttribute('uv', new T.BufferAttribute(UV, 2)); if (C) geo.setAttribute('color', new T.BufferAttribute(C, 3));
  geo.setIndex(new T.BufferAttribute(I, 1)); geo.computeBoundingSphere();
  const first = list[0], mesh = new T.Mesh(geo, mat);
  mesh.matrixAutoUpdate = false; mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder; mesh.userData.fused = list.length;
  parent.add(mesh); mesh.updateMatrixWorld(true);
  for (const o of list) { o.visible = false; o.matrixAutoUpdate = false; o.userData.fusedInto = mesh; }      // la pieza suelta queda guardada, sin dibujarse
  fuseStats.fundidas += list.length; fuseStats.mallas++;
}
// funde lo que cuelga de `roots`; lo vivo (se mueve, se apaga o está marcado con dyn) no se toca, pero sus piezas quietas se funden dentro de él
function* fuse(roots) {
  scene.updateMatrixWorld(true);
  const groups = new Map(), ctr = new T.Vector3();
  const walk = (o, box) => {
    if (o.userData.fused || o.userData.noFuse) return;
    const isLive = o !== scene && (liveNodes.has(o) || o.userData.dyn || !o.visible);
    if (o.isMesh) {
      fuseStats.antes++;
      if (!isLive && fusable(o)) {
        const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); ctr.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
        const [mk, mat, bake] = fuseMaterial(o.material);
        const key = box.id + '|' + mk + '|' + (+o.castShadow) + (+o.receiveShadow) + '|' + o.renderOrder + '|' + (box === scene ? Math.floor((ctr.x + 88) / FUSE_CELL) + ',' + Math.floor((ctr.z + 34) / FUSE_CELL) : '');      // por sectores solo lo que cuelga del mundo; dentro de algo vivo, todo junto
        let G = groups.get(key); if (!G) groups.set(key, G = { box, mat, bake, list: [] }); G.list.push(o);
      }
    }
    const inner = isLive ? o : box;
    for (let i = 0; i < o.children.length; i++) walk(o.children[i], inner);
  };
  for (const r of roots) walk(r, r === scene ? scene : (r.parent || scene));
  for (const G of groups.values()) if (G.list.length > 1) { fuseGroup(G.box, G.list, G.mat, G.bake); yield; }
}
// qué está vivo: se corre el mundo con el conejo en muchos sitios y momentos, y lo que cambió de lugar, de tamaño, de color o de visible no se funde
function* findLive() {
  const nodes = [], mats = [], seen = new Set();
  scene.updateMatrixWorld(true);      // todas las matrices al día antes de la primera foto
  scene.traverse((o) => { nodes.push(o); const m = o.material; if (o.isMesh && m && !Array.isArray(m) && !seen.has(m)) { seen.add(m); mats.push(m); } });
  const K = 27, base = new Float64Array(nodes.length * K), mb = new Float64Array(mats.length * 3), hx = (c) => (c ? c.getHex() : 0), v = new Float64Array(K);
  const scan = (write) => {
    for (let i = 0; i < nodes.length; i++) {
      const o = nodes[i], a = i * K, p = o.position, q = o.quaternion, s = o.scale;
      v[0] = p.x; v[1] = p.y; v[2] = p.z; v[3] = q.x; v[4] = q.y; v[5] = q.z; v[6] = q.w; v[7] = s.x; v[8] = s.y; v[9] = s.z; v[10] = o.visible ? 1 : 0;
      v.set(o.matrix.elements, 11);      // lo que se mueve con la matriz puesta a mano (sin tocar posición ni giro) también cuenta
      if (write) base.set(v, a); else if (!liveNodes.has(o)) for (let j = 0; j < K; j++) if (base[a + j] !== v[j]) { liveNodes.add(o); break; }
    }
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i], a = i * 3, v = [hx(m.color), hx(m.emissive), m.opacity + (m.visible ? 0 : 9)];
      if (write) mb.set(v, a); else if (base && (mb[a] !== v[0] || mb[a + 1] !== v[1] || mb[a + 2] !== v[2])) m.userData.live = true;
    }
  };
  const keep = { x: P.x, y: P.y, z: P.z, yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, cur: cam.cur, ty: cam.ty, manual: cam.manual, recenter: cam.recenter }, pts = [];
  for (const k in places) pts.push([places[k].x, places[k].z]);
  for (const p of pois) pts.push([p.x, p.z]); for (const n of notes) pts.push([n.x, n.z]);
  for (const r of regions) if (r.x0 !== undefined) for (let x = r.x0 + 1.5; x < r.x1; x += 8) for (let z = r.z0 + 1.5; z < r.z1; z += 8) pts.push([x, z]);
  scan(true);
  const ims = nodes.filter((o) => o.isInstancedMesh), iv = ims.map((o) => o.instanceMatrix.version + (o.instanceColor ? o.instanceColor.version : 0));
  const gms = nodes.filter((o) => o.isMesh && o.geometry && o.geometry.attributes.position), gv = gms.map((o) => o.geometry.attributes.position.version);
  let t = 3.7;
  for (const [x, z] of pts) for (let i = 0; i < 2; i++) {
    yield; P.x = x; P.z = z; P.y = groundY(x, z); t += 1.37;
    for (const fn of tickers) { try { fn(t, 0.05); } catch (e) { /* un lugar con problemas no frena a los demás */ } }
    scan(false);
  }
  ims.forEach((o, i) => { if (o.instanceMatrix.version + (o.instanceColor ? o.instanceColor.version : 0) !== iv[i]) o.userData.liveInst = true; });      // sus piezas se mueven o cambian de color
  gms.forEach((o, i) => { if (o.geometry.attributes.position.version !== gv[i]) o.geometry.userData.viva = true; });      // sus vértices se mueven
  P.x = keep.x; P.y = keep.y; P.z = keep.z; Object.assign(cam, { yaw: keep.yaw, pitch: keep.pitch, dist: keep.dist, cur: keep.cur, ty: keep.ty, manual: keep.manual, recenter: keep.recenter });
  for (const fn of tickers) { try { fn(clock, 0.016); } catch (e) { /* igual */ } }
}
async function fuseWorld() {
  const fuseOn = QS.get('fundir') !== '0', splitOn = QS.get('repartir') !== '0';
  if (!fuseOn && !splitOn) return;
  rabbit.userData.noFuse = true;      // el conejo entero queda fuera: sus ojos, nariz y boca siguen al hueso de la cabeza con una matriz puesta a mano
  sky.userData.dyn = shadow.userData.dyn = true;
  for (const n of notes) n.g.userData.dyn = true; for (const pl of platforms) if (pl.cap) pl.cap.userData.dyn = true;
  await porPartes(findLive());
  if (fuseOn) { await porPartes(fuse([scene])); props.ready = true; fuseProps(); }
  await respiro();
  if (splitOn) { splitInstanced(); boundLive(); await respiro(); await porPartes(splitBig()); }
  await respiro(); listCasters();
}
// los modelos sueltos llegan después (se cargan aparte): cuando ya están todos, se funden también
function fuseProps() {
  if (!props.ready || props.pend > 0 || !props.list.length || QS.get('fundir') === '0') return;
  correr(fuse(props.list.splice(0)));
  if (QS.get('repartir') !== '0') correr(splitBig());
  listCasters();
}

// el pasto se dibuja completo cerca y cada vez más ralo con la distancia (de lejos una mata mide un par de píxeles y el suelo tiene su mismo color):
// era lo que más vértices le costaba al teléfono en cada cuadro
const view = { fr: new T.Frustum(), ps: new T.Matrix4(), wide: new T.Frustum(), pw: new T.Matrix4() };
function viewFrustum() { camera.updateMatrixWorld(); return view.fr.setFromProjectionMatrix(view.ps.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
// la misma vista, abierta `ah` radianes más a cada lado y `av` arriba y abajo: lo que la cámara podría llegar a ver si gira antes de que la sombra se rehaga
function wideFrustum(ah, av) {
  camera.updateMatrixWorld();
  const n = camera.near, tv = Math.tan(Math.min(1.5, camera.fov * Math.PI / 360 + av)), th = Math.tan(Math.min(1.5, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + ah));
  view.pw.makePerspective(-n * th, n * th, n * tv, -n * tv, n, camera.far);
  return view.wide.setFromProjectionMatrix(view.pw.multiply(camera.matrixWorldInverse));
}
function grassLod() {
  const fr = viewFrustum(), lod = Q.lod && (isTouch || Q.lvl > 0);
  for (const g of grassChunks) {
    const d2 = g.userData.c.distanceToSquared(camera.position); g.visible = d2 < 8100 && (!Q.box || fr.intersectsBox(g.userData.box));      // la caja chata del cuadro recorta mucho más que su esfera
    if (g.visible) g.count = Math.max(1, Math.round(g.userData.n * Q.grass * (lod ? clamp(Q.lodA - Math.sqrt(d2) * Q.lodB, Q.lodMin, 1) : 1)));
  }
}

// ------------------------------------------------------------------ repartir lo repetido
// Los matorrales, las flores o los hongos chicos son una sola malla repetida cientos de veces por todo el mundo: se mandaba a dibujar entera en cada cuadro
// (y otra vez en la pasada de sombras) aunque casi toda quedara a la espalda o lejos del conejo. Aquí cada una se reparte en grupos de piezas vecinas, cada
// grupo con su propia esfera envolvente: lo que queda fuera de la vista o fuera del cuadro de sombras ya no se dibuja. Un grupo solo se parte si las dos
// mitades siguen teniendo bastantes triángulos como para que valga la orden de dibujo que cuesta (así no se cambia un problema por otro).
const SPLIT = { tris: +(QS.get('trozo') || 3000), size: +(QS.get('lado') || 30), pad: 6 }, instChunks = [], splitStats = { mallas: 0, grupos: 0, partidas: 0, partes: 0 };
function splitInstanced() {
  const list = [], grass = new Set(grassChunks), m4 = new T.Matrix4(), v = new T.Vector3();
  scene.traverse((o) => {
    if (!o.isInstancedMesh || o.userData.liveInst || o.userData.noSplit || grass.has(o) || o.count < 1 || o.onBeforeRender !== PLAIN_OBR) return;
    if (!o.material || Array.isArray(o.material) || o.material.isShaderMaterial) return;      // lo que trae su propio sombreador (pasto, motas) se administra aparte
    list.push(o);
  });
  for (const im of list) {
    const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox();
    const bs = g.boundingSphere, gb = g.boundingBox, n = im.count, M = im.instanceMatrix.array, C = im.instanceColor ? im.instanceColor.array : null;
    const tri = (g.index ? g.index.count : g.attributes.position.count) / 3, ctr = new Float32Array(n * 4);      // centro y radio de cada pieza, en el espacio de la malla
    for (let i = 0; i < n; i++) { m4.fromArray(M, i * 16); v.copy(bs.center).applyMatrix4(m4); ctr[i * 4] = v.x; ctr[i * 4 + 1] = v.y; ctr[i * 4 + 2] = v.z; ctr[i * 4 + 3] = bs.radius * m4.getMaxScaleOnAxis(); }
    const parts = [], need = Math.max(1, Math.ceil(SPLIT.tris / tri));      // piezas mínimas por grupo
    const cut = (idx) => {
      const k = idx.length; let best = null;
      if (k >= need * 2) for (const ax of [0, 2]) {      // el mejor corte: el que deja dos grupos más recogidos (área de cada mitad por sus piezas)
        const o = idx.slice().sort((p, q) => ctr[p * 4 + ax] - ctr[q * 4 + ax]), L = new Float32Array(k), R = new Float32Array(k);
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let i = 0; i < k; i++) { const a = o[i] * 4; x0 = Math.min(x0, ctr[a]); x1 = Math.max(x1, ctr[a]); z0 = Math.min(z0, ctr[a + 2]); z1 = Math.max(z1, ctr[a + 2]); L[i] = (x1 - x0 + SPLIT.pad) * (z1 - z0 + SPLIT.pad); }
        const whole = L[k - 1]; if (Math.max(x1 - x0, z1 - z0) < SPLIT.size) break;      // ya es un grupo recogido
        x0 = z0 = 1e9; x1 = z1 = -1e9;
        for (let i = k - 1; i >= 0; i--) { const a = o[i] * 4; x0 = Math.min(x0, ctr[a]); x1 = Math.max(x1, ctr[a]); z0 = Math.min(z0, ctr[a + 2]); z1 = Math.max(z1, ctr[a + 2]); R[i] = (x1 - x0 + SPLIT.pad) * (z1 - z0 + SPLIT.pad); }
        for (let i = need; i <= k - need; i++) { const cost = L[i - 1] * i + R[i] * (k - i); if (cost < whole * k * 0.92 && (!best || cost < best.cost)) best = { cost, o, i }; }
      }
      if (!best) { parts.push(idx); return; }
      cut(best.o.slice(0, best.i)); cut(best.o.slice(best.i));
    };
    const all = Array.from({ length: n }, (_, i) => i);
    if (im.material.transparent) parts.push(all); else cut(all);      // lo traslúcido se mezcla en orden: va en un solo grupo, con su orden intacto
    im.updateMatrixWorld(true);
    for (const idx of parts) {
      const k = idx.length, sph = new T.Sphere(); let r = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const i of idx) { const a = i * 4; x0 = Math.min(x0, ctr[a]); x1 = Math.max(x1, ctr[a]); y0 = Math.min(y0, ctr[a + 1]); y1 = Math.max(y1, ctr[a + 1]); z0 = Math.min(z0, ctr[a + 2]); z1 = Math.max(z1, ctr[a + 2]); }
      sph.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      for (const i of idx) r = Math.max(r, Math.hypot(ctr[i * 4] - sph.center.x, ctr[i * 4 + 1] - sph.center.y, ctr[i * 4 + 2] - sph.center.z) + ctr[i * 4 + 3]);
      sph.radius = r * 1.01 + 0.2;
      // la misma geometría (los mismos datos en la tarjeta de video) con su propia esfera; lo que va por pieza se copia
      const g2 = new T.BufferGeometry(); g2.index = g.index; g2.groups = g.groups; g2.drawRange.start = g.drawRange.start; g2.drawRange.count = g.drawRange.count;
      for (const name in g.attributes) {
        const a = g.attributes[name];
        if (a.isInstancedBufferAttribute) { const sz = a.itemSize, arr = new a.array.constructor(k * sz); idx.forEach((i, j) => { for (let q = 0; q < sz; q++) arr[j * sz + q] = a.array[i * sz + q]; }); g2.setAttribute(name, new T.InstancedBufferAttribute(arr, sz, a.normalized, a.meshPerAttribute)); }
        else g2.setAttribute(name, a);
      }
      g2.boundingSphere = sph;
      const bb = new T.Box3(); for (const i of idx) { m4.fromArray(M, i * 16); for (let q = 0; q < 8; q++) bb.expandByPoint(v.set(q & 1 ? gb.max.x : gb.min.x, q & 2 ? gb.max.y : gb.min.y, q & 4 ? gb.max.z : gb.min.z).applyMatrix4(m4)); }
      g2.boundingBox = bb;      // la caja justa del grupo: con ella se decide si hace falta dibujarlo (ver cullScene)
      const c = new T.InstancedMesh(g2, im.material, k);
      idx.forEach((i, j) => { for (let q = 0; q < 16; q++) c.instanceMatrix.array[j * 16 + q] = M[i * 16 + q]; });
      if (C) { c.instanceColor = new T.BufferAttribute(new Float32Array(k * 3), 3); idx.forEach((i, j) => { c.instanceColor.array[j * 3] = C[i * 3]; c.instanceColor.array[j * 3 + 1] = C[i * 3 + 1]; c.instanceColor.array[j * 3 + 2] = C[i * 3 + 2]; }); }
      c.castShadow = im.castShadow; c.receiveShadow = im.receiveShadow; c.renderOrder = im.renderOrder; c.customDepthMaterial = im.customDepthMaterial; c.customDistanceMaterial = im.customDistanceMaterial;
      c.userData = Object.assign({}, im.userData, { grupo: true }); c.matrixAutoUpdate = false; c.frustumCulled = true;
      im.add(c); c.updateMatrixWorld(true);
      instChunks.push({ m: c, of: im, p: sph.center.clone().applyMatrix4(im.matrixWorld), r: sph.radius * im.matrixWorld.getMaxScaleOnAxis(), tris: k * tri });
      splitStats.grupos++;
    }
    im.layers.disableAll();      // la malla entera ya no se dibuja: queda de contenedor (si alguien la apaga, se apagan sus grupos)
    im.userData.repartida = true; splitStats.mallas++;
  }
}

// lo repetido que sí se mueve (relojes y faroles colgando, frutos, libros que vuelan) no se reparte, pero su esfera se mide de nuevo cada vez que cambia:
// así también deja de dibujarse cuando queda fuera de la vista
const liveInst = [];
function boundLive() {
  const grass = new Set(grassChunks);
  scene.traverse((o) => {
    if (!o.isInstancedMesh || !o.userData.liveInst || o.userData.noSplit || grass.has(o) || !o.material || Array.isArray(o.material) || o.material.isShaderMaterial || o.onBeforeRender !== PLAIN_OBR) return;
    const g = o.geometry, g2 = new T.BufferGeometry(); if (!g.boundingSphere) g.computeBoundingSphere();
    g2.index = g.index; g2.groups = g.groups; g2.drawRange.start = g.drawRange.start; g2.drawRange.count = g.drawRange.count; for (const name in g.attributes) g2.setAttribute(name, g.attributes[name]);
    g2.boundingSphere = new T.Sphere(); g2.boundingBox = new T.Box3(); g2.userData.bv = 0; o.geometry = g2; o.frustumCulled = true; liveInst.push({ im: o, base: g.boundingSphere, ver: -1, n: -1 });
  });
  liveBounds();
}
const _lb = new T.Matrix4(), _lv = new T.Vector3();
function liveBounds() {
  for (const e of liveInst) {
    const im = e.im, ver = im.instanceMatrix.version; if (ver === e.ver && im.count === e.n) continue;
    e.ver = ver; e.n = im.count;
    const M = im.instanceMatrix.array, sph = im.geometry.boundingSphere, b = e.base; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, rm = 0;
    for (let i = 0; i < im.count; i++) {
      _lb.fromArray(M, i * 16); const k = _lb.getMaxScaleOnAxis(); if (!(k > 1e-6)) continue;      // las piezas apagadas (escala cero) no cuentan
      _lv.copy(b.center).applyMatrix4(_lb); rm = Math.max(rm, b.radius * k);
      if (_lv.x < x0) x0 = _lv.x; if (_lv.x > x1) x1 = _lv.x; if (_lv.y < y0) y0 = _lv.y; if (_lv.y > y1) y1 = _lv.y; if (_lv.z < z0) z0 = _lv.z; if (_lv.z > z1) z1 = _lv.z;
    }
    const bb = im.geometry.boundingBox; im.geometry.userData.bv++;
    if (x1 < x0) { sph.center.set(0, 0, 0); sph.radius = 0; bb.makeEmpty(); continue; }
    sph.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); sph.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + rm + 0.3;
    rm += 0.3; bb.min.set(x0 - rm, y0 - rm, z0 - rm); bb.max.set(x1 + rm, y1 + rm, z1 + rm);
  }
}

// ------------------------------------------------------------------ partir las mallas grandes
// Una malla grande de una sola pieza (lo fundido de todo un lugar, el bosque horneado, el suelo) se dibujaba completa con que se viera una esquina.
// Aquí sus triángulos se ordenan por vecindad y cada tramo se vuelve una parte con su propia esfera: comparten los mismos datos en la tarjeta de video
// (no se copia nada), pero cada parte se recorta por separado, en la vista y en la sombra.
const bigParts = [];
function partsOf(g) {
  if (g.userData.partes) return g.userData.partes;
  const P = g.attributes.position; let ix = g.index;
  if (!ix) { const n = P.count, a = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new T.BufferAttribute(a, 1)); ix = g.index; }
  const I = ix.array, nt = Math.floor(I.length / 3), cx = new Float32Array(nt), cz = new Float32Array(nt), out = [];
  for (let t = 0; t < nt; t++) { const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]; cx[t] = (P.getX(a) + P.getX(b) + P.getX(c)) / 3; cz[t] = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3; }
  const cut = (ids) => {
    const n = ids.length; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { const t = ids[i]; if (cx[t] < x0) x0 = cx[t]; if (cx[t] > x1) x1 = cx[t]; if (cz[t] < z0) z0 = cz[t]; if (cz[t] > z1) z1 = cz[t]; }
    const ex = x1 - x0, ez = z1 - z0, C = ex >= ez ? cx : cz, ext = Math.max(ex, ez);
    if (n < SPLIT.tris * 2 || ext < SPLIT.size) { out.push(ids); return; }
    let mid = (ex >= ez ? x0 : z0) + ext / 2, nl = 0; for (let i = 0; i < n; i++) if (C[ids[i]] < mid) nl++;
    if (nl < SPLIT.tris || n - nl < SPLIT.tris) {      // por la mitad del espacio queda un lado flaco: se corta por la mitad de los triángulos
      const srt = new Float32Array(n); for (let i = 0; i < n; i++) srt[i] = C[ids[i]]; srt.sort(); mid = srt[n >> 1]; nl = 0; for (let i = 0; i < n; i++) if (C[ids[i]] < mid) nl++;
      if (nl < SPLIT.tris || n - nl < SPLIT.tris) { out.push(ids); return; }
    }
    const A = new Uint32Array(nl), B = new Uint32Array(n - nl); let ia = 0, ib = 0;
    for (let i = 0; i < n; i++) { const t = ids[i]; if (C[t] < mid) A[ia++] = t; else B[ib++] = t; }
    cut(A); cut(B);
  };
  const all = new Uint32Array(nt); for (let t = 0; t < nt; t++) all[t] = t; cut(all);
  if (out.length < 2) return (g.userData.partes = []);
  const N = new I.constructor(I.length), parts = []; let w = 0;      // el índice reordenado: cada parte, un tramo seguido
  for (const ids of out) {
    const start = w; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < ids.length; i++) for (let q = 0; q < 3; q++) {
      const v = I[ids[i] * 3 + q], x = P.getX(v), y = P.getY(v), z = P.getZ(v); N[w++] = v;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const c = new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); let r2 = 0;
    for (let i = start; i < w; i++) { const v = N[i], dx = P.getX(v) - c.x, dy = P.getY(v) - c.y, dz = P.getZ(v) - c.z, d = dx * dx + dy * dy + dz * dz; if (d > r2) r2 = d; }
    parts.push({ start, count: w - start, sphere: new T.Sphere(c, Math.sqrt(r2) + 0.3), box: new T.Box3(new T.Vector3(x0 - 0.1, y0 - 0.1, z0 - 0.1), new T.Vector3(x1 + 0.1, y1 + 0.1, z1 + 0.1)) });
  }
  for (let i = w; i < I.length; i++) N[i] = I[i];
  I.set(N); ix.needsUpdate = true;
  return (g.userData.partes = parts);
}
function* splitBig() {
  const list = [];
  const walk = (o, live) => {
    if (o.userData.noFuse) return;
    live = live || liveNodes.has(o) || !!o.userData.dyn;
    if (o.isMesh && !live && o.visible && !o.isInstancedMesh && !o.isSkinnedMesh && !o.userData.partida && !o.userData.parte && !o.userData.noSplit && o.layers.mask !== 0) {
      const m = o.material, g = o.geometry;
      if (m && !Array.isArray(m) && !m.isShaderMaterial && !m.transparent && o.onBeforeRender === PLAIN_OBR && g && g.attributes.position && !g.userData.viva && !g.morphAttributes.position
        && g.drawRange.start === 0 && g.drawRange.count === Infinity && (g.index ? g.index.count : g.attributes.position.count) / 3 >= SPLIT.tris * 2) list.push(o);
    }
    for (let i = 0; i < o.children.length; i++) walk(o.children[i], live);
  };
  walk(scene, false);
  for (const o of list) {
    yield;
    const g = o.geometry, parts = partsOf(g); if (parts.length < 2) continue;
    for (const p of parts) {
      const g2 = new T.BufferGeometry(); g2.index = g.index; for (const name in g.attributes) g2.setAttribute(name, g.attributes[name]);
      g2.setDrawRange(p.start, p.count); g2.boundingSphere = p.sphere; g2.boundingBox = p.box;
      const c = new T.Mesh(g2, o.material);
      c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow; c.renderOrder = o.renderOrder; c.customDepthMaterial = o.customDepthMaterial; c.customDistanceMaterial = o.customDistanceMaterial;
      c.userData = Object.assign({}, o.userData, { parte: true }); c.matrixAutoUpdate = false; c.frustumCulled = true;
      o.add(c); c.updateMatrixWorld(true); bigParts.push({ m: c, of: o, tris: p.count / 3 });
    }
    o.layers.disableAll(); o.userData.partida = true; splitStats.partidas++; splitStats.partes += parts.length;
  }
}

// ------------------------------------------------------------------ dibujar solo lo que hace falta, en la vista y en la sombra
// El motor decide qué dibujar con una esfera por cosa, y a un grupo ancho y bajo (matorrales, copas, el suelo) la esfera le queda enorme: casi siempre
// "se ve". Y la pasada de sombras dibujaba todo lo que cae en el cuadro del sol (60 m por 70 m alrededor del conejo), aunque en un teléfono de pie solo
// se vea una tajada angosta. Aquí cada cosa tiene su caja justa, y con ella y el camino que recorre su sombra hasta el suelo se pregunta:
//  · ¿la cosa o su sombra pueden caer dentro de lo que la cámara ve? Si no, los grupos y partes que arma este archivo no se dibujan (los demás siguen como antes);
//  · ¿además cae dentro del cuadro del sol? Solo entonces entra en la pasada de sombras.
// Lo que se mueve se vuelve a medir cuando cambia. Con ?sombrasvista=0 todo vuelve a dibujarse como antes.
const casters = [], casterCull = { on: QS.get('sombrasvista') !== '0', cast: 0, vis: 0, off: false, ah: 0.6, av: 0.2 }, _cc = new T.Vector3();
function listCasters() {
  const old = new Map(); for (const e of casters) old.set(e.o, e);
  casters.length = 0;
  const walk = (o) => {
    if (o.userData.noFuse) return;      // el conejo decide su propia sombra
    if (o.isMesh && o.geometry && !o.isSkinnedMesh && o.frustumCulled && !o.geometry.userData.viva) {
      const own = !!(o.userData.grupo || o.userData.parte), cast = !!(o.castShadow || o.userData.caster);
      if (own || (cast && o.visible && o.layers.mask !== 0 && !o.userData.fusedInto && !(o.isInstancedMesh && !o.geometry.boundingBox))) {
        if (cast) o.userData.caster = true;
        casters.push(old.get(o) || { o, own, cast, mw: null, pts: null, bv: -1, lx0: 0, lx1: 0, ly0: 0, ly1: 0, any: false });
      }
    }
    for (let i = 0; i < o.children.length; i++) walk(o.children[i]);
  };
  walk(scene);
}
function casterBox(e) {      // la caja de la cosa en el mundo (8 esquinas), las mismas corridas por donde baja su sombra, y su lugar visto desde el sol
  const o = e.o, g = o.geometry, m = o.matrixWorld.elements, bv = g.userData.bv || 0;
  if (e.mw) { let same = e.bv === bv; for (let i = 0; same && i < 16; i++) if (e.mw[i] !== m[i]) same = false; if (same) return; } else { e.mw = new Float64Array(16); e.pts = new Float32Array(48); }
  e.mw.set(m); e.bv = bv;
  const bb = g.boundingBox || (g.computeBoundingBox(), g.boundingBox), P = e.pts;
  e.any = !bb || bb.isEmpty() || !isFinite(bb.min.x + bb.max.x + bb.min.y + bb.max.y + bb.min.z + bb.max.z); if (e.any) return;      // sin caja no se recorta
  let y0 = 1e9, y1 = -1e9, lx0 = 1e9, lx1 = -1e9, ly0 = 1e9, ly1 = -1e9;
  for (let i = 0; i < 8; i++) {
    _cc.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld);
    P[i * 3] = _cc.x; P[i * 3 + 1] = _cc.y; P[i * 3 + 2] = _cc.z; if (_cc.y < y0) y0 = _cc.y; if (_cc.y > y1) y1 = _cc.y;
    const lx = _cc.dot(sunR), ly = _cc.dot(sunU); if (lx < lx0) lx0 = lx; if (lx > lx1) lx1 = lx; if (ly < ly0) ly0 = ly; if (ly > ly1) ly1 = ly;
  }
  const L = (y1 - Math.min(-2, y0 - 1)) / SUN_DIR.y;      // lo que baja la sombra de su punto más alto hasta pasar el suelo
  for (let i = 0; i < 24; i += 3) { P[24 + i] = P[i] - SUN_DIR.x * L; P[25 + i] = P[i + 1] - SUN_DIR.y * L; P[26 + i] = P[i + 2] - SUN_DIR.z * L; }
  e.lx0 = lx0; e.lx1 = lx1; e.ly0 = ly0; e.ly1 = ly1;
}
function cullScene(refresh, margin) {
  if (warming || !casterCull.on) {      // todo a la vista y con sombra (al precargar, o con el recorte apagado)
    if (!casterCull.off) for (const e of casters) { if (e.own) e.o.visible = true; if (e.cast) e.o.castShadow = true; }
    casterCull.off = true; return;
  }
  casterCull.off = false;
  // si la sombra se rehace en cada cuadro basta la vista de ahora; si dura dos o tres cuadros, se cuenta también lo que entraría en pantalla al girar la cámara
  const slow = refresh && QL[Q.lvl].sh > 1, pl = (slow ? wideFrustum(casterCull.ah, casterCull.av) : viewFrustum()).planes;
  const hx = sunC.dot(sunR), hy = sunC.dot(sunU), half = SHADOW.half + 0.5, mg = refresh ? margin : 1; let nc = 0, nv = 0;
  for (const e of casters) {
    if (!e.own && !refresh) continue;      // lo ajeno solo importa para la sombra, y esa solo se rehace en los cuadros de refresco
    casterBox(e);
    let out = false;
    if (!e.any) {
      const P = e.pts;
      for (let i = 0; i < 6 && !out; i++) {
        const p = pl[i], n = p.normal, nx = n.x, ny = n.y, nz = n.z, c = p.constant + mg; let k = 0;
        for (; k < 48; k += 3) if (nx * P[k] + ny * P[k + 1] + nz * P[k + 2] + c >= 0) break;
        if (k === 48) out = true;      // las 16 esquinas quedan del lado de afuera de un mismo plano de la vista
      }
    }
    if (e.own) { e.o.visible = !out; if (!out) nv++; }
    if (refresh && e.cast && SHADOW.on) { const on = !out && (e.any || (e.lx1 >= hx - half && e.lx0 <= hx + half && e.ly1 >= hy - half && e.ly0 <= hy + half)); e.o.castShadow = on; if (on) nc++; }
  }
  casterCull.vis = nv; if (refresh) casterCull.cast = nc;
}

// ------------------------------------------------------------------ bucle
let clock = 0;
const skyTopF = new T.Color(0x3f7f8f), skyTopG = new T.Color(0x2f86e0), fogF = new T.Color(0x8fc4c9), fogG = new T.Color(0xcdeaf8);
// ambiente del momento: mezcla del bosque, el jardín y los lugares añadidos según dónde esté el conejo
const AMB = { fog: new T.Color(), bot: new T.Color(), top: new T.Color(), hemiSky: new T.Color(), hemiGnd: new T.Color(), sunC: new T.Color(), near: 18, far: 95, hemi: 0.72, sun: 0.55, forest: 1 };
function normAmb(a) {
  const c = (v, d) => new T.Color(v !== undefined ? v : d), n = (v, d) => v !== undefined ? v : d;
  a._n = { fog: c(a.fog, 0x8fc4c9), bot: c(a.bot !== undefined ? a.bot : a.fog, 0x8fc4c9), top: c(a.top, 0x3f7f8f), hemiSky: c(a.hemiSky, 0xdcf0e6), hemiGnd: c(a.hemiGnd, 0x44552a), sunC: c(a.sunC, 0xfff0d0),
    near: n(a.near, 18), far: n(a.far, 95), hemi: n(a.hemi, 0.72), sun: n(a.sun, 0.55) };
}
let hereZone = null;
const pointLights = [];   // {o, p} luces puntuales del mundo, para alumbrar al conejo
// Cada luz puntual encendida se calcula en todos los vértices de todo el mundo, esté cerca o no. Con una docena, un teléfono gasta ahí buena parte del cuadro.
// Así que las luces del mundo quedan como descripción (dónde, color, fuerza, alcance) y solo unas pocas de verdad saltan a las más cercanas al conejo,
// apagándose y encendiéndose suave. Como la cantidad de luces de verdad nunca cambia, nada se recompila.
const LIGHT_POOL = QS.get('luces') === '0' ? 0 : isTouch ? 4 : 6, lightSlots = [], lightOrder = [];
function initLightPool() {
  if (!LIGHT_POOL || pointLights.length <= LIGHT_POOL) return;
  for (const L of pointLights) { L.o.visible = false; lightOrder.push(L); }
  for (let i = 0; i < LIGHT_POOL; i++) { const pl = new T.PointLight(0xffffff, 0, 10); pl.userData.pool = true; scene.add(pl); lightSlots.push({ pl, cur: null, k: 0 }); }
}
function updateLights(dt) {
  if (!lightSlots.length) return;
  // qué tan lejos queda el conejo del borde de su alcance (dentro = negativo); las apagadas no cuentan
  for (const L of lightOrder) { if (L.o.parent === scene) L.p.copy(L.o.position); L.s = L.o.intensity < 0.02 ? 1e9 : Math.hypot(L.p.x - P.x, L.p.z - P.z) - (L.o.distance || 30); L.want = L.held = false; }
  lightOrder.sort((a, b) => a.s - b.s);
  for (let i = 0; i < LIGHT_POOL; i++) if (lightOrder[i].s < 1e8) lightOrder[i].want = true;
  if (lightSnap) for (const S of lightSlots) { S.cur = null; S.k = 0; }
  for (const S of lightSlots) {
    if (S.cur && S.cur.want) { S.cur.held = true; S.k = Math.min(1, S.k + dt * 3); } else S.k = Math.max(0, S.k - dt * 4);
  }
  for (const S of lightSlots) if (S.k === 0) { S.cur = null; for (const L of lightOrder) if (L.want && !L.held) { S.cur = L; L.held = true; if (lightSnap) S.k = 1; break; } }
  lightSnap = false;
  for (const S of lightSlots) {
    const L = S.cur; if (!L) { S.pl.intensity = 0; continue; }
    S.pl.position.copy(L.p); S.pl.color.copy(L.o.color); S.pl.distance = L.o.distance; S.pl.decay = L.o.decay; S.pl.intensity = L.o.intensity * S.k;
  }
}
const soften = (c, k) => { const l = (c.r + c.g + c.b) / 3; c.r += (l - c.r) * k; c.g += (l - c.g) * k; c.b += (l - c.b) * k; return c; };   // color a medio camino del gris

function launch(v, hop) { P.vy = P.v0 = v; P.ground = false; P.hopping = hop; P.cut = !hop; }
function binky() {   // salto de alegría en el aire: un impulso corto con giro
  P.vy = 6.9; P.v0 = 8.7; P.hopping = false; P.cut = false; P.spin = 1; P.spinDir = P.yawRate < -0.5 ? -1 : 1;
  sfx.binky(); RB3.emote('happy'); sparkle(P.x, P.y + 0.7, P.z, 14, 0xe9baff);
}
function updatePlayer(dt) {
  let ix = 0, iy = 0;
  if (state === 'play') {
    for (const k of keys) if (MOVE[k]) { ix += MOVE[k][0]; iy += MOVE[k][1]; }
    if (ptr.joy) { ix += ptr.joy.x; iy += ptr.joy.y; }
  }
  const pad = readPad(dt); if (state === 'play') { ix += pad[0]; iy += pad[1]; }
  const il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  const mx = fx * iy + rx * ix, mz = fz * iy + rz * ix, ml = Math.hypot(mx, mz), yaw0 = P.yaw;
  P.moving = ml > 0.1;
  P.jumpHeld = state === 'play' && (keys.has('Space') || ptr.jump || padJump);
  // carrera: después de un rato corriendo derecho, toma impulso
  if (P.moving && ml > 0.85) P.runT += dt; else P.runT = Math.max(0, P.runT - dt * 4);
  if (P.moving) {
    const want = Math.atan2(mx, mz); if (Math.abs(angDiff(P.yaw, want)) > 2) P.runT = Math.min(P.runT, 0.5);
    P.run = smooth(1.0, 1.9, P.runT);
    const sp = (6.2 + 2.1 * P.run) * Math.min(1, ml), k = 1 - Math.exp(-(P.ground ? 12 : 7) * dt);
    P.vx = lerp(P.vx, mx / ml * sp, k); P.vz = lerp(P.vz, mz / ml * sp, k);
    P.yaw += angDiff(P.yaw, want) * (1 - Math.exp(-13 * dt));
    P.idle = 0;
  } else { const k = Math.exp(-(P.ground ? 12 : 1.5) * dt); P.vx *= k; P.vz *= k; P.idle += dt; P.run = smooth(1.0, 1.9, P.runT); }
  P.yawRate = angDiff(yaw0, P.yaw) / dt;
  // saltitos: toca el piso un instante, se encoge y vuelve a salir
  if (P.ground) {
    P.tg += dt; P.coyote = 0.12; P.airJumps = 0;
    if (P.moving && P.tg >= HOP_TC) { launch(3.9 + 0.45 * P.run, true); sfx.hop(); if (P.run > 0.5) dustRing(P.x, P.y, P.z, 2, 0.9, DUST()); }
  } else P.coyote -= dt;
  if (P.jumpBuf > 0) {
    P.jumpBuf -= dt;
    if (P.ground || P.hopping || P.coyote > 0) { launch(8.7, false); P.jumpBuf = 0; P.coyote = 0; sfx.jump(); dustRing(P.x, P.y, P.z, 5, 1.4, DUST()); }
    else if (P.airJumps < 1) { P.airJumps++; P.jumpBuf = 0; binky(); }
  }
  if (P.cut && !P.jumpHeld && P.vy > 3.5) { P.vy *= 0.55; P.cut = false; }   // soltar el botón acorta el salto
  P.vy -= (P.hopping ? 19 : 24) * dt;
  let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
  [nx, nz] = collide(nx, nz, P.y);
  if (!inside(nx, P.z)) nx = P.x;
  if (!inside(nx, nz)) nz = P.z;
  P.x = nx; P.z = nz; P.y += P.vy * dt;
  const f = floorAt(P.x, P.z, P.y);
  if (P.y <= f) {
    P.y = f;
    if (floorHit && floorHit.bounce && P.vy < -1) { launch(13.2, false); P.cut = false; P.airJumps = 0; floorHit.t = 0; P.squash = 0.6; sfx.boing(); sparkle(P.x, P.y + 0.3, P.z, 8, 0xff9ad5); }
    else {
      if (!P.ground) { const hit = clamp(-P.vy / 12, 0, 1); P.tg = 0; if (hit > 0.42) { P.squash = hit * 0.5; dustRing(P.x, P.y, P.z, Math.round(3 + hit * 8), 1 + hit * 1.6, DUST()); } sfx.land(hit); }
      P.vy = 0; P.ground = true; P.hopping = false;
    }
  } else if (P.ground) { P.ground = false; P.v0 = 0; P.hopping = false; }
}
const HOP_TC = 0.075;
const DUST = () => (zoneAt(P.x, P.z) === 'hongos' ? 0xd8cfa8 : 0xe6e2d2);

const lookV = new T.Vector3();
let shadeK = 1;
function animateRabbit(dt, t) {
  P.squash *= Math.exp(-9 * dt); P.spin = Math.max(0, P.spin - dt * 2.2);
  const sk = 1 - P.spin, spinA = P.spin > 0 ? sk * sk * (3 - 2 * sk) * Math.PI * 2 * P.spinDir : 0;
  rabbit.position.set(P.x, P.y, P.z); rabbit.rotation.y = P.yaw + spinA;
  rabbit.scale.set(1 + 0.1 * P.squash, 1 - 0.15 * P.squash, 1 + 0.1 * P.squash);
  const f = floorAt(P.x, P.z, P.y + 0.05), hgt = clamp(P.y - f, 0, 6);
  // mira lo que tiene cerca: una nota sin recoger o el letrero de un lugar
  let look = null, bd = 49;
  if (state !== 'title') {
    for (const n of notes) if (!n.got) { const d = (n.x - P.x) * (n.x - P.x) + (n.z - P.z) * (n.z - P.z); if (d < bd) { bd = d; look = lookV.set(n.x, n.g.position.y, n.z); } }
    if (!look) { bd = 110; for (const L of labels) { const d = (L.v.x - P.x) * (L.v.x - P.x) + (L.v.z - P.z) * (L.v.z - P.z); if (d < bd && d > 1.5) { bd = d; look = lookV.set(L.v.x, L.v.y - 1.2, L.v.z); } } }
  } else look = lookV.copy(camera.position);
  RB3.update(dt, { x: P.x, y: P.y, z: P.z, yaw: P.yaw + spinA, vy: P.vy, v0: P.v0, ground: P.ground, moving: P.moving, tg: P.tg, tc: HOP_TC, h: hgt, speed: Math.hypot(P.vx, P.vz), run: P.run,
    yawRate: P.yawRate, look, attention: !!activePoi, scale: 0.88 });
  RU.dens.value = clamp(renderer.domElement.height * 0.1, 30, 120);
  // el pasto se aparta donde pisa; la sombra de lo que lo tapa le baja el sol
  const pw = windU.uPush.value, low = hgt < 0.45; pw.set(P.x, P.y, P.z, lerp(pw.w, low ? 1 : 0, 1 - Math.exp(-(low ? 14 : 5) * dt)));
  shadeK = lerp(shadeK, sunVis(P.x, P.y + 0.7, P.z), 1 - Math.exp(-9 * dt));
  dust.tick(dt); sparks.tick(dt);
  shadow.position.set(P.x, f + 0.06, P.z); shadow.scale.setScalar(1 / (1 + hgt * 0.22)); shadow.material.opacity = (Q.cast ? 0.34 - 0.16 * shadeK * AMB.sun : 0.34) / (1 + hgt * 0.35);
}

// lo alto y grueso (troncos, hongos gigantes, piezas de ajedrez) no deja pasar la cámara: si queda entre ella y el conejo, la cámara se acerca
function camClear(tx, tz, sx, sz, d) {
  const a = sx * sx + sz * sz; if (a < 1e-4) return d;
  for (const c of colliders) {
    if (!c.tall || c.r < 0.9) continue;
    const ox = tx - c.x, oz = tz - c.z, R = c.r + 0.2, b = ox * sx + oz * sz, cc = ox * ox + oz * oz - R * R;
    if (b >= 0 || cc <= 0) continue;                       // queda hacia el otro lado, o el conejo ya está pegado a él
    const disc = b * b - a * cc; if (disc <= 0) continue;
    const u = (-b - Math.sqrt(disc)) / a; if (u < d) d = Math.max(1.5, u - 0.15);
  }
  return d;
}

function updateCamera(dt, t) {
  if (state === 'title') { cam.yaw = 0.55 + Math.sin(t * 0.18) * 0.2; cam.pitch = 0.17; P.yaw = cam.yaw + 0.25; }
  else if (cam.recenter) {
    const d = angDiff(cam.yaw, P.yaw + Math.PI); cam.yaw += d * Math.min(1, dt * 8); cam.pitch = lerp(cam.pitch, 0.3, Math.min(1, dt * 6));
    if (Math.abs(d) < 0.03) cam.recenter = false;
  } else if (P.moving && t - cam.manual > 1.2 && !ptr.look) {
    const d = angDiff(cam.yaw, P.yaw + Math.PI); cam.yaw += d * (1 + Math.cos(d)) * 0.5 * dt * 1.3;
  }
  cam.ty = lerp(cam.ty, P.y, 1 - Math.exp(-5 * dt));
  const tx = P.x, ty = cam.ty + 1.35, tz = P.z, zc = hereZone && hereZone.cam;
  // contra el borde del mundo la cámara no se le echa encima al conejo: sube y lo mira desde arriba (cam.lift es lo que le suma al ángulo que eligió el jugador)
  let lift = 0;
  if (!hereZone && state !== 'title') {
    const D = cam.dist, hx = Math.sin(cam.yaw), hz = Math.cos(cam.yaw), h0 = D * Math.cos(cam.pitch); let h = h0;
    for (; h > 1.2; h -= 0.3) if (insideCam(tx + hx * h, tz + hz * h)) break;
    if (h < h0 - 0.05) lift = Math.max(0, Math.min(1.05, Math.acos(clamp(h / D, 0, 1))) - cam.pitch);
  }
  cam.lift = lerp(cam.lift, lift, 1 - Math.exp(-(lift > cam.lift ? 10 : 3) * dt));
  const pit = cam.pitch + cam.lift, cp = Math.cos(pit), sp = Math.sin(pit), sx = Math.sin(cam.yaw) * cp, sz = Math.cos(cam.yaw) * cp;
  if (zc && zc.maxPitch !== undefined && cam.pitch > zc.maxPitch) cam.pitch = lerp(cam.pitch, zc.maxPitch, Math.min(1, dt * 6));
  let d = state === 'title' ? 5.4 : zc && zc.maxDist ? Math.min(cam.dist, zc.maxDist) : cam.dist;
  for (; d > 1.6; d -= 0.4) if (insideCam(tx + sx * d, tz + sz * d)) break;
  if (!hereZone && state !== 'title') d = camClear(tx, tz, sx, sz, d);
  cam.cur = d < cam.cur ? lerp(cam.cur, d, 1 - Math.exp(-14 * dt)) : lerp(cam.cur, d, 1 - Math.exp(-3.5 * dt));
  const cx = tx + sx * cam.cur, cz = tz + sz * cam.cur; let cy = Math.max(ty + sp * cam.cur, groundY(cx, cz) + 0.55);
  if (zc && zc.maxY !== undefined) cy = Math.min(cy, zc.maxY);
  camera.position.set(cx, cy, cz);
  if (state === 'title') { const wide = camera.aspect > 1, rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw), o = wide ? 1.9 : 0; camera.lookAt(tx - rx * o, ty - (wide ? 0.25 : 2.1), tz - rz * o); }
  else camera.lookAt(tx, ty, tz);
  sky.position.set(cx, 0, cz);
}

function updateWorld(dt, t) {
  for (const fn of tickers) fn(t, dt);
  windU.uTime.value = t; moteU.uC.value.set(camera.position.x, groundY(P.x, P.z), camera.position.z);
  grassLod();
  // notas
  for (const n of notes) {
    if (n.got) { if (n.t < 1) { n.t = Math.min(1, n.t + dt * 2.6); n.g.position.y = n.y + n.t * 1.6; n.g.scale.setScalar(1 - n.t); n.g.rotation.y += dt * 16; if (n.t >= 1) n.g.visible = false; } continue; }
    n.g.rotation.y = t * 1.8 + n.p; n.g.position.y = n.y + Math.sin(t * 2 + n.p) * 0.14; n.gl.material.opacity = 0.45 + 0.2 * Math.sin(t * 3 + n.p);
    if (state === 'play' && Math.hypot(P.x - n.x, P.y + 0.7 - n.g.position.y, P.z - n.z) < 1.25) {
      n.got = true; count++; setCount(); save(); sfx.note(count - 1); sparkle(n.x, n.g.position.y, n.z, 16, 0xffd34d); RB3.emote('happy');
      if (count === notes.length) setTimeout(() => { sfx.all(); if (state === 'play') openPanel({ kicker: 'Las ' + notes.length + ' notas', title: 'Melodía completa', body: 'Encontraste todas las notas del jardín: la melodía está completa.', view: 'section-files', linkText: 'Escuchar Haad Files' }); }, 600);
    }
  }
  // hongos que rebotan
  for (const pl of platforms) if (pl.cap && pl.t < 1.2) { pl.t += dt; const w = Math.exp(-pl.t * 5) * Math.cos(pl.t * 22); pl.cap.scale.y = pl.flat * (1 - 0.45 * w); pl.cap.scale.x = pl.cap.scale.z = 1 + 0.18 * w; }
  // luciérnagas y rayos
  for (let i = 0; i < FLY; i++) { const b = flyBase[i]; flyPos[i * 3] = b[0] + Math.sin(t * b[4] + b[3]) * 1.6; flyPos[i * 3 + 1] = groundY(b[0], b[2]) + b[1] + Math.sin(t * 0.7 + b[3] * 2) * 0.6; flyPos[i * 3 + 2] = b[2] + Math.cos(t * b[4] * 0.8 + b[3]) * 1.6; }
  flyGeo.attributes.position.needsUpdate = true;
  rays.forEach((r, i) => { r.material.opacity = (0.13 + 0.05 * Math.sin(t * 0.5 + i * 1.7)) * (0.25 + 0.75 * AMB.forest); });
  // ambiente según el lugar
  const k = smooth(-46, -28, P.z);
  AMB.fog.copy(fogG).lerp(fogF, k); AMB.near = lerp(70, 18, k); AMB.far = lerp(280, 95, k); AMB.top.copy(skyTopG).lerp(skyTopF, k); AMB.bot.copy(AMB.fog);
  AMB.hemi = lerp(0.78, 0.72, k); AMB.sun = lerp(0.6, 0.55, k); AMB.hemiSky.set(0xdcf0e6); AMB.hemiGnd.set(0x44552a); AMB.sunC.set(0xfff0d0); AMB.forest = k;
  for (const a of ambiences) {
    const w = clamp(a.w(P.x, P.z), 0, 1); if (w <= 0) continue;
    if (!a._n) normAmb(a);
    AMB.fog.lerp(a._n.fog, w); AMB.bot.lerp(a._n.bot, w); AMB.top.lerp(a._n.top, w); AMB.hemiSky.lerp(a._n.hemiSky, w); AMB.hemiGnd.lerp(a._n.hemiGnd, w); AMB.sunC.lerp(a._n.sunC, w);
    AMB.near = lerp(AMB.near, a._n.near, w); AMB.far = lerp(AMB.far, a._n.far, w); AMB.hemi = lerp(AMB.hemi, a._n.hemi, w); AMB.sun = lerp(AMB.sun, a._n.sun, w); AMB.forest *= 1 - w;
  }
  scene.fog.color.copy(AMB.fog); scene.fog.near = AMB.near; scene.fog.far = AMB.far; skyU.bot.value.copy(AMB.bot); skyU.top.value.copy(AMB.top);
  hemi.intensity = AMB.hemi; hemi.color.copy(AMB.hemiSky); hemi.groundColor.copy(AMB.hemiGnd); sun.intensity = AMB.sun; sun.color.copy(AMB.sunC);
  // el conejo recibe la luz del lugar y la del farol más cercano. Toma el color del ambiente a medias (así sigue morado bajo luz verdosa o ámbar)
  // y, donde casi no hay sol, una luz propia desde arriba para que no se pierda en lo oscuro
  const dimK = 1 - clamp(AMB.sun / 0.55, 0, 1);
  soften(RU.sky.value.copy(AMB.hemiSky).convertSRGBToLinear(), 0.4).multiplyScalar(AMB.hemi * 0.7 * (1 + 0.7 * dimK)); RU.gnd.value.copy(AMB.hemiGnd).convertSRGBToLinear().multiplyScalar(AMB.hemi * 1.5).addScalar(0.03);
  soften(RU.sun.value.copy(AMB.sunC).convertSRGBToLinear(), 0.45).multiplyScalar(AMB.sun * 6.5 * lerp(0.1, 1, shadeK));
  RU.sun.value.add(soften(_c.copy(AMB.hemiSky).convertSRGBToLinear(), 0.6).multiplyScalar(dimK * (1.1 + 2.6 * AMB.hemi))); moteU.uA.value = 0.3 + 0.7 * AMB.forest; RU.rim.value.copy(AMB.sunC).lerp(_c.set(0xd8c8ff), 0.7).convertSRGBToLinear().multiplyScalar(0.45 + AMB.sun * 1.55);
  RB3.light(clamp(0.5 + 0.35 * AMB.hemi + 0.2 * AMB.sun * shadeK, 0.55, 1));
  updateLights(dt);
  let pl = null, pd = 1e9;
  for (const L of pointLights) {
    if (L.o.intensity < 0.02) continue; if (L.o.parent === scene) L.p.copy(L.o.position);      // hay luces que se apagan o cambian de farol
    const d = (L.p.x - P.x) * (L.p.x - P.x) + (L.p.z - P.z) * (L.p.z - P.z) + (L.p.y - P.y - 1) * (L.p.y - P.y - 1); if (d < pd) { pd = d; pl = L; }
  }
  if (pl) { const kk = 1 - Math.exp(-6 * dt); RU.ptP.value.lerp(pl.p, kk); RU.ptC.value.lerp(_c.copy(pl.o.color).convertSRGBToLinear().multiplyScalar(pl.o.intensity * 3.4), kk); }
  const here = zoneAt(P.x, P.z), zn = ZONE_NAME[here];
  if (zn !== zoneName) {
    if (zoneName && state === 'play') showZone(zn); zoneName = zn;
    if (SITE) SITE.stops.forEach((b) => b.setAttribute('aria-pressed', String(PLACE_IDS[+b.dataset.g] === here)));
  }
  // letreros y acción disponible
  const show = state === 'title' ? 0 : 1, W = stage.clientWidth, H = stage.clientHeight;
  for (const L of labels) {
    const d = L.v.distanceTo(camera.position); _p.copy(L.v).project(camera);
    if (L.zone === null) L.zone = zoneAt(L.v.x, L.v.z);
    const on = _p.z < 1 && Math.abs(_p.x) < 1.15 && Math.abs(_p.y) < 1.15 && L.zone === here;
    L.o = lerp(L.o, on ? show * smooth(50, 36, d) * smooth(2.5, 5, d) : 0, 1 - Math.exp(-7 * dt));
    if (L.o < 0.02) { if (L.shown) { L.el.style.opacity = '0'; L.shown = false; } continue; }
    L.shown = true; L.el.style.opacity = L.o.toFixed(2);
    L.el.style.transform = 'translate(-50%,-50%) translate(' + ((_p.x * 0.5 + 0.5) * W).toFixed(1) + 'px,' + ((-_p.y * 0.5 + 0.5) * H).toFixed(1) + 'px) scale(' + (clamp(11 / d, 0.6, 1.15) * L.size).toFixed(3) + ')';
  }
  let best = null, bd = 1e9;
  if (state === 'play') for (const p of pois) { const d = Math.hypot(P.x - p.x, P.z - p.z); if (d < p.r && d < bd) { bd = d; best = p; } }
  if (best !== activePoi) { activePoi = best; promptEl.hidden = !best; if (best) promptText.textContent = best.verb + ' ' + best.label; }
}

let last = performance.now(), running = false, raf = 0, shown = false;
function setRunning(on) {
  if (on === running) return; running = on;
  if (on) { last = performance.now(); applyRes(); raf = requestAnimationFrame(frame); }
  else { cancelAnimationFrame(raf); keys.clear(); ptr.joy = ptr.look = null; ptr.jump = false; stick.hidden = true; save(); }
}
function syncView() {   // el sitio muestra u oculta el jardín
  const on = SITE.view.classList.contains('active');
  if (on && state === 'away') { iris.k = 0.0001; irisTo(1, () => { if (state === 'away') state = 'play'; }); }   // vuelve de una sección: el iris se abre frente a la misma puerta
  setRunning(on);
  if (on) { if (!shown) { shown = true; showZone(ZONE_NAME[zoneAt(P.x, P.z)]); } canvas.focus({ preventScroll: true }); }
}
// el sol y su sombra siguen al conejo, un poco adelantados hacia donde mira la cámara; la sombra se rehace cada `sh` cuadros según el nivel de calidad
let shN = 0, warming = false;
function draw(force) {
  const refresh = force || ++shN >= QL[Q.lvl].sh;
  if (refresh) { shN = 0; aimSun(P.x - Math.sin(cam.yaw) * 14, 0, P.z - Math.cos(cam.yaw) * 14); renderer.shadowMap.needsUpdate = true; }
  liveBounds(); cullScene(refresh, 3);
  renderer.render(scene, camera);
}
// un paso del juego. El tiempo sigue al del reloj aunque el aparato vaya lento (hasta 10 cuadros por segundo; antes, por debajo de 20 todo entraba en cámara lenta),
// y el conejo avanza en pasos cortos para que un cuadro largo no lo haga atravesar nada.
function tick(dt) {
  const n = Math.ceil(dt / 0.034), h = dt / n;
  for (let i = 0; i < n; i++) { clock += h; if (state !== 'panel') updatePlayer(h); animateRabbit(h, clock); }
  const zid = zoneAt(P.x, P.z); hereZone = null; for (const zn of ZONAS) if (zn.id === zid) hereZone = zn;
  updateCamera(dt, clock); updateWorld(dt, clock); updateIris(dt);
}
// sube de una vez a la tarjeta de video todo lo del mundo, también lo que la cámara aún no ve: así no hay tirones la primera vez que algo entra en pantalla
async function prewarm() {
  if (QS.get('precarga') === '0') return;
  // los programas de la tarjeta de video se compilan de a pocos: todos juntos eran el tirón más largo del arranque
  const vistos = new Set(), lista = [], lote = Object.create(scene);
  scene.traverse((o) => {
    if (!o.material || o.userData.fusedInto || !o.layers.test(camera.layers)) return;      // lo que ya se fundió en otra malla no se dibuja más
    const k = [].concat(o.material).map((m) => m.uuid).join() + '|' + (o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0);
    if (!vistos.has(k)) { vistos.add(k); lista.push(o); }
  });
  for (const o of lista) { lote.traverse = (f) => f(o); try { renderer.compile(lote, camera); } catch (e) { /* se compila con el primer cuadro */ } await respiro(); }
  // y las texturas se suben de a una
  const subidas = new Set(), sube = (t) => { if (t && t.isTexture && !subidas.has(t) && t.version > 0 && t.image) { subidas.add(t); try { renderer.initTexture(t); } catch (e) { /* se sube al usarse */ } } };
  for (const o of lista) for (const m of [].concat(o.material)) {
    for (const k of ['map', 'alphaMap', 'emissiveMap', 'specularMap', 'bumpMap', 'normalMap', 'aoMap', 'lightMap']) if (m[k]) { sube(m[k]); await respiro(); }
    if (m.uniforms) for (const k in m.uniforms) if (m.uniforms[k] && m.uniforms[k].value && m.uniforms[k].value.isTexture) { sube(m.uniforms[k].value); await respiro(); }
  }
  const un = []; scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; un.push(o); } });
  warming = true; try { draw(true); } catch (e) { /* se sube con el primer cuadro */ }
  warming = false; for (const o of un) o.frustumCulled = true;
}
function frame(now) {
  if (!running) return;
  if (state === 'book') { last = now; raf = requestAnimationFrame(frame); return; }   // leyendo: el mundo espera quieto
  const raw = (now - last) / 1000; last = now;
  if (state === 'play') pace(raw);
  tick(Math.min(0.1, Math.max(0.001, raw)));
  draw();
  if (!ready) { ready = true; document.documentElement.classList.add('j3-ready'); }
  raf = requestAnimationFrame(frame);
}
let ready = false;

// ------------------------------------------------------------------ arranque (conserva la partida si la página se actualiza)
async function start(data) {
  if (data && typeof data.x === 'number' && inside(data.x, data.z)) {
    P.x = data.x; P.z = data.z; P.y = groundY(P.x, P.z); cam.ty = P.y; if (typeof data.yaw === 'number') cam.yaw = data.yaw;
    if (typeof data.mode === 'number' && MODES[data.mode]) mode = data.mode;
    (data.got || []).forEach((i) => { if (notes[i] && !notes[i].got) { notes[i].got = true; notes[i].t = 1; notes[i].g.visible = false; count++; } });
    if (data.started && titleEl) { titleEl.hidden = true; stage.classList.remove('j3-at-title'); state = 'play'; }
  } else if (SITE) place(places.hongos);
  if (!places.relojes && hasZone('relojes')) places.relojes = { x: -29.6, z: -62.5, yaw: -Math.PI / 2 };
  if (SITE) state = 'play';
  setCount(); shadowize(scene); await respiro(); await fuseWorld(); applyQuality();
  scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isPointLight) pointLights.push({ o, p: o.getWorldPosition(new T.Vector3()) }); });
  initLightPool();
  await prewarm();
  armadoYa = true; for (const f of alFinal) f(); yaArmado();
  if (SITE) { new MutationObserver(syncView).observe(SITE.view, { attributes: true, attributeFilter: ['class'] }); syncView(); }
  else setRunning(true);
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ x: P.x, z: P.z, yaw: cam.yaw, mode, started: state !== 'title', got: notes.map((n, i) => n.got ? i : -1).filter((i) => i >= 0) }));
if (SITE) await start(loadSave() || {}); else if (hot && hot.ready) hot.ready(start); else await start((hot && hot.data) || {});
window.__jardin = { CFG, SITE, goTo, openMap, interact, renderer, scene, camera, Q, QL, P, cam, pois, notes, places, regions, colliders, platforms, travel, place, zoneAt, API, keys, RB3, jump, pace, setLevel, fuseStats, splitStats, instChunks, bigParts, liveInst, casters, casterCull, cullScene, SPLIT, grassLod, grassChunks, liveNodes, tick, draw,
  step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt); draw(true); }, get state() { return state; }, set state(v) { state = v; } };
}   // boot

const armar = () => boot().catch((e) => { console.error('jardín 3D: ' + (e && e.stack || e)); if (CFG.site) jardinPlano(); });
if (!CFG.site) armar();
else {
  // dentro del sitio: el mundo se arma cuando la página ya cargó, o de inmediato si se entra directo al jardín
  const view = document.getElementById('view-world');
  if (view && view.classList.contains('active')) armar();
  else {
    const idle = () => (window.requestIdleCallback ? requestIdleCallback(armar, { timeout: 3500 }) : setTimeout(armar, 1500));
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
    if (view) new MutationObserver(() => { if (view.classList.contains('active')) armar(); }).observe(view, { attributes: true, attributeFilter: ['class'] });
  }
}
})();
