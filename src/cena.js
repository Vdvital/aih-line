// Cena 3D dos contêineres. Gera ../site.js (veja LEIA-ME.txt).
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Water } from 'three/addons/objects/Water.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { tinta as pintura, ceu, normaisAgua, espuma, casco } from './ambiente.js';
import { interior, carga } from './produtos.js';
import logoURL from '../img/logo.png';
import kidsURL from '../img/aih-kids.webp';
import brancoURL from '../img/logo-branco.png';

const L = 6.06, W = 2.44, H = 2.6, FOV = 30, CAM = 10;
const COR = { azul: 0x0c468c, laranja: 0xe8650f, branco: 0xd9dde0, marinho: 0x0a2850 };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const trecho = (p, a, b) => clamp((p - a) / (b - a));
const suave = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- geometria ---------- */
// Chapa corrugada: perfil trapezoidal ao longo de X, em pé, virada para +Z
function chapa(x0, x1, y0, y1, passo = 0.28, fundo = 0.07) {
  const k = [0];
  for (let x = Math.floor(x0 / passo) * passo; x < x1 + passo; x += passo)
    k.push(x, x + passo * .36, x + passo * .5, x + passo * .86);
  const xs = [x0, ...k.slice(1).filter(x => x > x0 && x < x1), x1].sort((a, b) => a - b);
  const z = x => { const f = (((x / passo) % 1) + 1) % 1;
    return f < .36 ? 0 : f < .5 ? -fundo * (f - .36) / .14 : f < .86 ? -fundo : -fundo * (1 - (f - .86) / .14); };
  const pos = [], uv = [], col = [], tom = q => q < -fundo * .5 ? .74 : 1;
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], za = z(a), zb = z(b), u = v => (v - x0) / (x1 - x0);
    pos.push(a,y0,za, b,y0,zb, b,y1,zb, a,y0,za, b,y1,zb, a,y1,za);
    for (const q of [za, zb, zb, za, zb, za]) { const k = tom(q); col.push(k, k, k); }
    uv.push(u(a),0, u(b),0, u(b),1, u(a),0, u(b),1, u(a),1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const claro = g => { const n = g.attributes.position.count; g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; };
const caixa = (w, h, d, x, y, z) => claro(new T.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z));

const geoPintada = (() => {
  const g = [], hx = L / 2, hy = H / 2, hz = W / 2, e = .14;
  g.push(chapa(-hx + e, hx - e, -hy + e, hy - e).translate(0, 0, hz - .02));
  g.push(chapa(-hx + e, hx - e, -hy + e, hy - e).rotateY(Math.PI).translate(0, 0, -hz + .02));
  g.push(chapa(-hz + e, hz - e, -hy + e, hy - e).rotateY(-Math.PI / 2).translate(-hx + .02, 0, 0));
  g.push(caixa(L - e, .04, W - e, 0, hy - .06, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.push(caixa(e, H, e, x * (hx - e / 2), 0, z * (hz - e / 2)));
  for (const y of [-1, 1]) {
    for (const z of [-1, 1]) g.push(caixa(L, e, e, 0, y * (hy - e / 2), z * (hz - e / 2)));
    for (const x of [-1, 1]) g.push(caixa(e, e, W, x * (hx - e / 2), y * (hy - e / 2), 0));
  }
  return mergeGeometries(g);
})();
const geoFerro = (() => { // cantoneiras
  const g = [], s = .15;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1])
    g.push(caixa(s, s, s, x * (L / 2 - s / 2 + .012), y * (H / 2 - s / 2 + .012), z * (W / 2 - s / 2 + .012)));
  return mergeGeometries(g);
})();
const geoPlaca = chapa(-2.45, 2.45, -.72, .72).translate(0, 0, W / 2);
const folhaL = W / 2 - .15, folhaH = H - .3;
const geoPorta = (() => mergeGeometries([caixa(.06, folhaH, folhaL, 0, 0, folhaL / 2),
  ...[-.72, 0, .72].map(y => caixa(.09, .5, folhaL - .2, .02, y, folhaL / 2))]))();
const geoTrava = (() => { const g = [];
  for (const z of [.3, .78]) {
    g.push(claro(new T.CylinderGeometry(.03, .03, folhaH, 8).toNonIndexed().translate(.12, 0, z)));
    g.push(caixa(.05, .06, .34, .15, -.12, z + .05));
    for (const y of [-.95, -.35, .35, .95]) g.push(caixa(.1, .08, .14, .08, y, z));
  } return mergeGeometries(g); })();

/* ---------- materiais ---------- */
const mat = {}; // três variações de desgaste por cor
for (const k in COR) mat[k] = [0, 1, 2].map(i => pintura({ cor: COR[k], semente: i + k.length, meia: [L / 2, H / 2, W / 2], ferrugem: .9, side: T.DoubleSide, vertexColors: true }));
mat.kids = mat.branco; // contêiner da linha AIH KIDS
let proximo = 0;
const navAzul = pintura({ cor: 0x0c2f63, ferrugem: .45, escala: .4, meia: [99, 3, 99], roughness: .42, side: T.DoubleSide });
const navLaranja = pintura({ cor: 0xc9480f, ferrugem: .5, escala: .4, meia: [99, 2, 99], roughness: .6, side: T.DoubleSide });
const navBranco = pintura({ cor: 0xe9e6df, ferrugem: .5, escala: .7, meia: [99, 6, 99] });
const navSinal = pintura({ cor: 0xf28a1c, ferrugem: .5 });
const vidro = new T.MeshStandardMaterial({ color: 0x0a1826, roughness: .12, metalness: .8 });
const concreto = pintura({ cor: 0x77746f, ferrugem: 0, escala: .8, meia: [999, 2, 999], roughness: .95, metalness: 0 });
const aco = new T.MeshStandardMaterial({ color: 0x2b3440, roughness: .55, metalness: .6 });
const matFerro = new T.MeshStandardMaterial({ color: 0x161d28, roughness: .6, metalness: .6 });
const matTrava = new T.MeshStandardMaterial({ color: 0xaeb7c2, roughness: .38, metalness: .85 });
// logo pintado na chapa: branco nos contêineres coloridos, colorido no contêiner branco
const tinta = () => new T.MeshStandardMaterial({ roughness: .55, emissive: 0xffffff, emissiveIntensity: .12, vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
const logoBranco = tinta(), logoCor = tinta();
const logoKids = tinta();
const geoKids = chapa(-1.85, 1.85, -1.066, 1.066).translate(0, 0, W / 2);
const logoCasco = tinta(); logoCasco.vertexColors = false;
// numeração pintada, como em um contêiner de verdade
function letreiro(w, h, linhas, vc) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = '#fff'; linhas.forEach(([txt, px, y, al]) => { x.font = `600 ${px}px Arial, sans-serif`; x.textAlign = al || 'left'; x.fillText(txt, al === 'right' ? w : 0, y); });
  const m = tinta(); m.vertexColors = vc; m.map = m.emissiveMap = new T.CanvasTexture(c); m.map.colorSpace = T.SRGBColorSpace; m.map.anisotropy = 8; m.opacity = .95; return m;
}
const codigo = letreiro(512, 96, [['AIHU 204518 3', 70, 74, 'right']], true);
const placaPorta = letreiro(256, 512, [['AIHU', 62, 60], ['204518 3', 54, 122], ['22G1', 54, 190], ['MAX GROSS', 27, 270], ['30.480 KG', 34, 310], ['TARE', 27, 360], ['2.230 KG', 34, 400], ['NET', 27, 450], ['28.250 KG', 34, 490]], false);
const geoCodigo = chapa(1.35, 2.72, .84, 1.08).translate(0, 0, W / 2 - .002);
const matFundoLogo = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false });

/* ---------- navio ---------- */
const VAGA = { x: .9, y: 3 + H * 1.5 + .04, z: W / 2 + .04 };
function navio() {
  const g = new T.Group();
  const bloco = (w, h, d, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  g.add(casco(-3, .75, navLaranja, false), casco(.75, 3, navAzul, true));
  bloco(26, .12, 5.2, -1.5, 3.02, 0, aco);
  // torre de comando
  const X = -12;
  bloco(3.6, 1.2, 5, X, 3.6, 0, navBranco); bloco(3, 3.8, 4.2, X, 6, 0, navBranco);
  for (const y of [4.25, 5.5, 6.75, 8]) bloco(3.7, .1, 5, X, y, 0, navBranco);
  bloco(3.3, 1.25, 5.8, X, 8.65, 0, navBranco); bloco(3.36, .5, 5.86, X, 8.8, 0, vidro); bloco(3.8, .12, 6, X, 9.33, 0, navBranco);
  for (const y of [4.85, 6.1, 7.35]) for (const x of [-1, -.33, .33, 1]) bloco(.34, .42, 4.24, X + x, y, 0, vidro);
  const cil = (r0, r1, h, x, y, z, m) => { const c = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 20), m); c.position.set(x, y, z); g.add(c); return c; };
  cil(.62, .72, 2, X - .7, 10.3, 0, navSinal); cil(.64, .64, .35, X - .7, 11.1, 0, aco); cil(.16, .16, .5, X - .9, 11.5, .2, aco);
  cil(.06, .09, 2.8, X + 1, 10.7, 0, navBranco); bloco(.1, .1, 1.6, X + 1, 11.2, 0, navBranco); bloco(.9, .12, .12, X + 1, 11.7, 0, navBranco);
  const bote = new T.Mesh(new T.CapsuleGeometry(.36, 1.3, 6, 14), navSinal); bote.rotation.z = Math.PI / 2; bote.position.set(X, 5.1, 2.65); g.add(bote);
  // mastro de proa, guinchos e guarda-corpo
  cil(.06, .09, 3, 13.4, 5.3, 0, navBranco); cil(.3, .3, 1.2, 12.2, 4.4, 0, navSinal).rotation.x = Math.PI / 2;
  const n = 46, postes = new T.InstancedMesh(new T.BoxGeometry(.04, .55, .04), navBranco, n * 2), M = new T.Matrix4();
  for (let i = 0; i < n; i++) [1, -1].forEach((l, k) => postes.setMatrixAt(i * 2 + k, M.makeTranslation(-14.2 + i * .48, 3.3, l * 2.78)));
  g.add(postes); for (const l of [1, -1]) for (const y of [3.35, 3.57]) bloco(22, .03, .03, -3.3, y, l * 2.78, navBranco);
  // logo no casco
  const lg = new T.Mesh(new T.PlaneGeometry(5.6, 5.6 * 270 / 920), logoCasco); lg.position.set(-7.6, 1.85, 3); g.add(lg);
  // carga, com a vaga livre na frente
  const cores = [['laranja', 'kids', 'azul'], ['azul', null, 'laranja']];
  cores.forEach((fila, j) => fila.forEach((cor, i) => [1, -1].forEach(z => {
    if (!cor && z > 0) return;
    const c = conteiner(cor || 'laranja'); c.position.set(VAGA.x + (i - 1) * (L + .2), 3 + H / 2 + j * (H + .02), z * VAGA.z); g.add(c);
  })));
  g.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !o.material.transparent; } });
  return g;
}
// guindastes de porto ao longe, já na névoa
function portoAoLonge() {
  const g = new T.Group(), b = (w, h, d, x, y, z, r = 0) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), aco); m.position.set(x, y, z); m.rotation.z = r; g.add(m); };
  b(1600, 3, 30, 0, 1, -8);
  for (const [x, k] of [[-128, 1], [-96, 1.1], [104, .95], [136, 1.05]]) {
    for (const i of [-4, 4]) for (const z of [-4, 4]) b(1, 22 * k, 1, x + i, 11 * k, z);
    b(9, 1, 9, x, 10 * k, 0); b(44, 1.2, 2, x + 8, 21 * k, 0); b(1, 10, 1, x - 2, 26 * k, 0); b(30, .5, .5, x + 13, 26 * k, 0, -.32); b(5, 3, 3, x - 6, 22.5 * k, 0);
  }
  for (let i = 0; i < 60; i++) b(6, 2.4 * (1 + (i * 7) % 4), 3, -330 + i * 11, 3.5, 4);
  return g;
}

function conteiner(cor, abre = false) {
  const g = new T.Group(), claroCor = cor === 'branco' || cor === 'kids', tinta1 = mat[cor][proximo++ % 3];
  g.add(new T.Mesh(geoPintada, tinta1), new T.Mesh(geoFerro, matFerro), cor === 'kids' ? new T.Mesh(geoKids, logoKids) : new T.Mesh(geoPlaca, claroCor ? logoCor : logoBranco));
  if (!claroCor) g.add(new T.Mesh(geoCodigo, codigo));
  const portas = [];
  for (const lado of [-1, 1]) {
    const p = new T.Group();
    p.position.set(L / 2 - .05, 0, lado * (W / 2 - .14));
    const m = new T.Mesh(geoPorta, tinta1), t = new T.Mesh(geoTrava, matTrava);
    if (lado > 0) { m.scale.z = -1; t.scale.z = -1; }
    p.add(m, t); g.add(p); portas.push(p);
    if (lado < 0 && !claroCor) { const d = new T.Mesh(new T.PlaneGeometry(.34, .68), placaPorta); d.rotation.y = Math.PI / 2; d.position.set(.075, .6, .545); p.add(d); }
  }
  g.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !o.material.transparent; } });
  if (abre) {
    g.add(interior(L - .3, H - .27, W - .27));
    const itens = carga(logoURL, kidsURL, H - .27); g.add(itens); g.carga = itens;
    const luz = new T.PointLight(0xfffaf2, 0, 9, 1.3); luz.position.set(.4, .85, 0); g.add(luz); g.luz = luz;
    const f = new T.Mesh(new T.PlaneGeometry(1.2, 1.2 * 270 / 920), matFundoLogo);
    g.logo = f; f.rotation.y = Math.PI / 2; f.position.x = -L / 2 + .17; f.position.y = .3; g.add(f);
  }
  g.abrir = t => { portas[0].rotation.y = t * 1.95; portas[1].rotation.y = -t * 1.95; };
  return g;
}

/* ---------- cena ---------- */
export function iniciar({ canvas, palco, aoAtualizar }) {
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const leve = innerWidth < 820;
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, .08, 1500);
  cam.position.z = CAM;
  const pm = new T.PMREMGenerator(r); cena.environment = pm.fromScene(new RoomEnvironment(), .04).texture; cena.environmentIntensity = .5; pm.dispose();
  cena.add(new T.HemisphereLight(0xdfeaff, 0x4a3a2c, .7));
  const sol = new T.DirectionalLight(0xfff0dc, 2.5); sol.castShadow = true; sol.shadow.mapSize.setScalar(leve ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -26, right: 26, top: 20, bottom: -20, near: 1, far: 90 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .04; sol.shadow.radius = 5;
  cena.add(sol, sol.target);
  cena.fog = new T.FogExp2(0xf5821f, .014);
  const corFogo = [0xf5821f, 0x0f56a8, 0xf2a35e].map(c => new T.Color(c));

  const textura = (url, pronto) => new T.TextureLoader().load(url, x => { x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; pronto(x); });
  const pinta = m => x => { m.map = m.emissiveMap = x; m.opacity = 1; m.needsUpdate = true; };
  textura(brancoURL, x => { pinta(logoBranco)(x); pinta(logoCasco)(x); });
  textura(kidsURL, pinta(logoKids));
  textura(logoURL, x => { pinta(logoCor)(x); matFundoLogo.map = x; matFundoLogo.transparent = true; matFundoLogo.needsUpdate = true; });

  // Comboio que atravessa a tela e troca o painel atrás dele
  function comboio(cores) {
    const g = new T.Group(), s = 1.1;
    cores.forEach((linha, j) => linha.forEach((cor, i) => {
      const c = conteiner(cor); c.scale.setScalar(s);
      c.position.set((i - (linha.length - 1) / 2) * (L + .12) * s + (j ? 1.1 : -1.1), (j ? 1 : -1) * (H / 2 - .02) * s, -W / 2 * s);
      g.add(c);
    })); cena.add(g); return g;
  }
  // número ímpar em cada fila: nenhuma emenda cai sobre a linha de troca
  const tremA = comboio([['azul', 'azul', 'branco'], ['laranja', 'azul', 'azul']]);
  const tremB = comboio([['laranja', 'laranja', 'marinho'], ['kids', 'laranja', 'laranja']]);

  // Pátio: duas filas que passam o tempo todo na base da tela
  const patio = new T.Group(); cena.add(patio);
  const PASSO = L + .5, N = 10, filas = [['azul','kids','azul','branco','azul'], ['branco','azul','laranja','azul','kids']].map((cores, j) => {
    const f = new T.Group();
    for (let i = 0; i < N; i++) { const c = conteiner(cores[i % 5]); c.userData.i = i; f.add(c); }
    f.userData = { z: j ? -13 : -4, s: j ? .95 : .72, dir: j ? 1 : -1, vel: j ? .55 : .8 };
    patio.add(f); return f;
  });

  const destino = conteiner('azul', true); destino.rotation.y = -Math.PI / 2; cena.add(destino);

  // porto: navio, mar e o guindaste que leva o contêiner
  const barco = navio(), abobada = ceu(), longe = portoAoLonge(), esp = espuma();
  const mar = new Water(new T.PlaneGeometry(2400, 2400), { textureWidth: leve ? 256 : 512, textureHeight: leve ? 256 : 512, waterNormals: normaisAgua(),
    sunDirection: new T.Vector3(.3, .09, -1).normalize(), sunColor: 0xff9a4a, waterColor: 0x0a4272, distortionScale: 3.4, fog: true });
  mar.material.uniforms.size.value = 4.2; mar.rotation.x = -Math.PI / 2;
  // cais onde o contêiner espera o guindaste
  const cais = new T.Group(); {
    const c = new T.Mesh(new T.BoxGeometry(160, 5, 60), concreto); c.position.set(0, -2.5, 30); c.receiveShadow = true;
    const f = new T.Mesh(new T.BoxGeometry(160, .012, .28), new T.MeshStandardMaterial({ color: 0xf0b429, roughness: .9 })); f.position.set(0, .006, 1.1); f.receiveShadow = true;
    const d = new T.Mesh(new T.BoxGeometry(160, .25, .4), aco); d.position.set(0, .02, .1); cais.add(c, f, d);
    for (let i = -6; i <= 6; i++) { const p = new T.Mesh(new T.CylinderGeometry(.22, .28, .55, 18), aco), q = new T.Mesh(new T.CylinderGeometry(.36, .36, .14, 18), aco);
      p.position.set(i * 6 + 2.6, .28, .6); q.position.set(i * 6 + 2.6, .6, .6); p.castShadow = q.castShadow = true; cais.add(p, q); }
  }
  const porto = new T.Group(); porto.add(abobada, longe, barco, esp, mar, cais); cena.add(porto);
  // sombra do contêiner no chão da tela amarela
  const chao = new T.Mesh(new T.PlaneGeometry(120, 160), new T.ShadowMaterial({ opacity: .34, color: 0x5a2a00 })); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chao);
  const garra = new T.Group(); destino.add(garra);
  const viga = new T.Mesh(new T.BoxGeometry(L, .24, W * .92), navSinal); garra.add(viga);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const q = new T.Mesh(new T.BoxGeometry(.22, .4, .22), matFerro); q.position.set(x * (L / 2 - .12), -.1, z * (W / 2 - .12));
    const c = new T.Mesh(new T.CylinderGeometry(.045, .045, 60, 6), matFerro); c.position.set(x * 1.6, 30, z * .7); garra.add(q, c);
  }
  const bloc = new T.Mesh(new T.BoxGeometry(3.6, .5, 1.8), aco); bloc.position.y = .36; garra.add(bloc);
  garra.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });

  let w = 0, h = 0, pos = 0, alvo = 0, visivel = true, ultimo = 0, deriva = 0, nitidez = leve ? 1.5 : 1.75, lentos = 0;
  function medir() {
    const b = canvas.parentElement; if (b.clientWidth === w && b.clientHeight === h) return;
    w = b.clientWidth; h = b.clientHeight;
    r.setPixelRatio(Math.min(devicePixelRatio, nitidez)); r.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  const ATO = .52, LUZ = new T.Vector3(-13, 20, 24);
  const tan = Math.tan(FOV * Math.PI / 360);

  function quadro(agora) {
    requestAnimationFrame(quadro);
    if (!visivel) { ultimo = agora; return; }
    medir();
    const dt = Math.min(.05, (agora - ultimo) / 1000); 
    // computador lento: baixa a nitidez aos poucos para manter a fluidez
    const ms = agora - ultimo; ultimo = agora; deriva += dt;
    if (ms > 26 && ms < 90) lentos++; else lentos = Math.max(0, lentos - 1);
    if (lentos > 45 && nitidez > .8) { nitidez = Math.max(.8, Math.min(nitidez, devicePixelRatio) - .25); lentos = 0; w = 0; }
    const ret = palco.getBoundingClientRect();
    alvo = clamp(-ret.top / (ret.height - h));
    pos += (alvo - pos) * (1 - Math.exp(-dt * 9)); if (Math.abs(alvo - pos) < .0002) pos = alvo;

    const vh = 2 * CAM * tan, vw = vh * cam.aspect, lim = vw / 2 + 12.5;
    // a rolagem tem dois atos: até entrar no contêiner (p) e o embarque (e)
    const e = trecho(pos, ATO, 1), p = Math.min(1, pos / ATO);
    // comboios
    const a = trecho(p, .08, .36), b = trecho(p, .40, .66);
    tremA.position.x = mix(lim, -lim, a); tremA.visible = a > 0 && a < 1;
    tremB.position.x = mix(-lim, lim, b); tremB.visible = b > 0 && b < 1;
    const xA = clamp(tremA.position.x / vw + .5), xB = clamp(tremB.position.x / vw + .5);

    // pátio
    const some = suave(trecho(p, .44, .56));
    patio.visible = some < 1;
    filas.forEach(f => {
      const { z, s, dir, vel } = f.userData, vhz = 2 * (CAM - z) * tan;
      f.position.set(0, -vhz / 2 + H * s / 2 + (z < -10 ? vhz * .02 : -.06) - some * vhz * .5, z); f.scale.setScalar(s);
      f.children.forEach(c => {
        const x = c.userData.i * PASSO + dir * (deriva * vel + p * 34), volta = N * PASSO;
        c.position.x = ((x % volta) + volta) % volta - volta / 2;
      });
    });

    // contêiner final: chega, abre e a câmera entra
    const cheg = suave(trecho(p, .60, .79)), abre = suave(trecho(p, .77, .88)), entra = trecho(p, .85, .985), ent = entra * entra;
    const estreito = Math.min(1, cam.aspect / 1.1);
    const sai = suave(trecho(e, .08, .21)), fecha = suave(trecho(e, .18, .30));
    const porta = mix(mix(-38, CAM - 9.4 / Math.max(.5, estreito), cheg), CAM + L - (cam.aspect < .9 ? 5.2 : 4.4), ent * (1 - sai));
    destino.visible = p > .6;

    porto.visible = e > 0;
    const dist = clamp(22 / (2 * tan * cam.aspect), 42, 60), zN = CAM - dist, alturaEm = z => 2 * (CAM - z) * tan;
    const vhN = alturaEm(zN), vwN = vhN * cam.aspect, fora = vwN / 2 + 19, balanco = Math.sin(agora / 1100);
    const xN = -VAGA.x * Math.min(1, .7 / cam.aspect) + mix(-fora, 0, suave(trecho(e, .16, .46))) + mix(0, vwN * .5 + 6, trecho(e, .80, 1) ** 2);
    barco.position.set(xN, -.27 * vhN + balanco * .07, zN); barco.rotation.z = Math.sin(agora / 1500) * .006;
    const yMar = -.27 * vhN, seg = agora / 1000;
    mar.position.y = yMar; mar.material.uniforms.time.value = seg * .55;
    esp.position.set(xN, yMar + .04, zN); esp.material.uniforms.uT.value = seg;
    esp.material.uniforms.uVel.value = Math.max(trecho(e, .80, .9), Math.sin(Math.PI * trecho(e, .16, .46)));
    longe.position.set(0, yMar, -300); abobada.material.uniforms.uT.value = seg;
    abobada.material.uniforms.uSol.value.set(.3 * Math.min(1, cam.aspect / 1.7), .045, -1).normalize();

    // embarque: sobe, gira de lado, vai até o navio e desce na vaga
    const sobe = suave(trecho(e, .38, .50)), vai = suave(trecho(e, .40, .60)), desce = suave(trecho(e, .60, .72)), solta = suave(trecho(e, .73, .83));
    const vx = barco.position.x + VAGA.x, vy = barco.position.y + VAGA.y, vz = zN + VAGA.z;
    destino.position.set(mix(0, vx, vai),
      mix(mix(-.75, 0, suave(trecho(p, .82, .95))) + .3 * ent * (1 - sai), mix(vy + 4.2, vy, desce), vai) + Math.sin(sobe * Math.PI) * 1.2,
      mix(porta - L / 2, vz, vai));
    destino.rotation.set(0, mix(-Math.PI / 2, 0, vai), desce === 1 ? barco.rotation.z : Math.sin(agora / 700) * .02 * sobe * (1 - desce));
    destino.abrir(abre * (1 - fecha)); const aberto = abre * (1 - fecha); destino.carga.visible = aberto > 0; destino.luz.intensity = 4.2 * aberto;
    // a câmera deixa o cais para trás quando o contêiner sobe
    cais.visible = vai < 1; cais.position.set(0, -H / 2 - vai * 10, CAM - 9.4 / Math.max(.5, estreito) - L - 3 + vai * 16);
    chao.visible = e === 0 && p > .6 && porta < CAM; chao.position.y = destino.position.y - H / 2;
    // sol e névoa acompanham a cena
    if (e > 0) { sol.target.position.lerpVectors(destino.position, barco.position, vai); sol.color.setHex(0xffd9ac); cena.fog.color.copy(corFogo[2]); cena.fog.density = .0052; }
    else { p > .6 ? sol.target.position.copy(destino.position) : sol.target.position.set(0, 0, -4); sol.color.setHex(0xfff0dc); cena.fog.color.copy(corFogo[0]).lerp(corFogo[1], trecho(p, .2, .24)); cena.fog.density = p > .56 ? 0 : .014; }
    sol.position.copy(sol.target.position).add(LUZ);
    garra.visible = e > .28 && solta < 1;
    garra.position.y = H / 2 + .2 + (1 - suave(trecho(e, .29, .38))) * 9 + solta * 16; destino.logo.scale.setScalar(Math.min(1, cam.aspect / .6));

    aoAtualizar({ p, e, xA, xB, w });
    r.render(cena, cam);
    if (BENCH) globalThis.bench = () => { const gl = r.getContext(), b = new Uint8Array(4); const t0 = performance.now(); for (let i = 0; i < 20; i++) { r.render(cena, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); } return [(performance.now() - t0) / 20, r.info.render.calls, r.info.render.triangles, w, h]; };
  }
  new IntersectionObserver(e => visivel = e[0].isIntersecting).observe(palco);
  r.compile(cena, cam); // prepara tudo antes, para não engasgar na primeira rolagem
  requestAnimationFrame(quadro);
}
