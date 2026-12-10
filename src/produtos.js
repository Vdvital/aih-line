// Carga que aparece dentro do contêiner: caixas, vidros (AIH LINE) e brinquedos (AIH KIDS).
// Eixos: x = fundo(-) até a porta(+), y = altura, z = lados. O corredor do meio fica livre para a câmera.
import * as T from 'three';

const cv = (w, h, pinta) => { const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h); return c; };
const tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const std = (color, o) => new T.MeshStandardMaterial({ color, roughness: .5, ...o });
const CORES = { rosa: 0xe0117d, roxo: 0x5a2a90, amarelo: 0xffb70f, azul: 0x109fe0, verde: 0x35b34a, vermelho: 0xe5341f };

// parede ondulada, piso de madeira e teto do contêiner
export function interior(LL, HH, WW) {
  const parede = tex(cv(1024, 64, (x, w, h) => { for (let i = 0; i < 24; i++) { const p = i * w / 24, g = x.createLinearGradient(p, 0, p + w / 24, 0);
    g.addColorStop(0, '#dfe5ea'); g.addColorStop(.4, '#dfe5ea'); g.addColorStop(.5, '#a9b4be'); g.addColorStop(.58, '#c9d1d8'); g.addColorStop(.9, '#c9d1d8'); g.addColorStop(1, '#eef2f5'); x.fillStyle = g; x.fillRect(p, 0, w / 24 + 1, h); } }));
  const piso = tex(cv(1024, 512, (x, w, h) => { for (let i = 0; i < 12; i++) { const q = 34 + (i * 37 % 11); x.fillStyle = `hsl(28 ${q}% ${33 + (i * 53 % 9)}%)`; x.fillRect(0, i * h / 12, w, h / 12 - 2);
      x.fillStyle = 'rgba(30,15,5,.12)'; for (let k = 0; k < 26; k++) x.fillRect((i * 211 + k * 97) % w, i * h / 12 + (k * 29 % 40), 120, 1); }
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(20,10,0,.6)'); g.addColorStop(.28, 'rgba(20,10,0,0)'); g.addColorStop(.72, 'rgba(20,10,0,0)'); g.addColorStop(1, 'rgba(20,10,0,.6)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }));
  const o = { side: T.BackSide, roughness: .85, metalness: 0, fog: false };
  const lado = new T.MeshStandardMaterial({ map: parede, ...o });
  return new T.Mesh(new T.BoxGeometry(LL, HH, WW), [new T.MeshBasicMaterial({ visible: false }), new T.MeshStandardMaterial({ color: 0xf6f8fa, emissive: 0xffffff, emissiveIntensity: .35, ...o }),
    new T.MeshStandardMaterial({ color: 0xdde4ea, ...o }), new T.MeshStandardMaterial({ map: piso, ...o }), lado, lado]);
}

export function carga(logoURL, kidsURL, HH) {
  const g = new T.Group(), CH = -HH / 2;
  const add = (geo, m, x, y, z, pai = g) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); pai.add(o); return o; };

  /* embalagens: o logo é desenhado quando a imagem termina de carregar */
  const faces = (url, fundo, prop, larg, placa) => { const pintar = (x, w, h, im) => { fundo(x, w, h); if (!im) return;
      const lw = w * larg, lh = lw * prop, lx = (w - lw) / 2, ly = (h - lh) / 2;
      if (placa) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(lx - 14, ly - 14, lw + 28, lh + 28, 26); x.fill(); } x.drawImage(im, lx, ly, lw, lh); };
    const c = cv(384, 384, (x, w, h) => pintar(x, w, h)), t = tex(c), im = new Image();
    im.onload = () => { pintar(c.getContext('2d'), 384, 384, im); t.needsUpdate = true; }; im.src = url; return t; };
  const papelao = (x, w, h) => { x.fillStyle = '#c39257'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(90,55,20,.1)'; for (let i = 0; i < h; i += 7) x.fillRect(0, i, w, 2);
    x.fillStyle = 'rgba(232,205,160,.75)'; x.fillRect(w * .44, 0, w * .12, h * .16); x.strokeStyle = 'rgba(80,45,15,.5)'; x.lineWidth = 8; x.strokeRect(0, 0, w, h); };
  const liso = hex => (x, w, h) => { const q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, hex[0]); q.addColorStop(1, hex[1]); x.fillStyle = q; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 6; x.strokeRect(0, 0, w, h); };
  const mk = (t, topo) => { const m = new T.MeshStandardMaterial({ map: t, roughness: .75 }); return [m, m, topo, topo, m, m]; };
  const mLine = mk(faces(logoURL, papelao, 270 / 920, .78), std(0xb5854c, { roughness: .9 }));
  const mKids = [[['#ff3d9e', '#c8006a'], CORES.rosa], [['#ffd04a', '#f59a00'], CORES.amarelo], [['#3fc0f5', '#0a74c8'], CORES.azul], [['#7a45b5', '#43207a'], CORES.roxo]]
    .map(([h, c]) => mk(faces(kidsURL, liso(h), 530 / 920, .76, true), std(c)));
  const caixa = (m, w, h, d, x, y, z, r = 0) => { const o = add(new T.BoxGeometry(w, h, d), m, x, CH + y + h / 2, z); o.rotation.y = r; return o; };

  /* lado +z: caixas de papelão da AIH LINE com vidros por cima */
  const Z = .83;
  [[-2.4, .56], [-1.78, .56], [-1.16, .54], [-.5, .54], [.2, .5], [.9, .5], [1.6, .48]].forEach(([x, s], i) => {
    caixa(mLine, s, .5, .44, x, 0, Z, (i % 3 - 1) * .05);
    if (x < -.9) caixa(mLine, s * .92, .44, .42, x + .02, .5, Z + .01, (i % 2 ? .06 : -.05));
  });
  caixa(mLine, .46, .38, .4, -2.4, .94, Z, .1);

  // vidros torneados
  const vidro = new T.MeshPhysicalMaterial({ color: 0xe6f4ff, transparent: true, opacity: .42, roughness: .06, metalness: .15, envMapIntensity: 3.2, side: T.DoubleSide, depthWrite: false, clearcoat: 1 });
  const ambar = vidro.clone(); ambar.color.set(0xffa52e); ambar.opacity = .6;
  const azulV = vidro.clone(); azulV.color.set(0x3a8fe0); azulV.opacity = .55;
  const torno = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 14); // facetado, como vidro lapidado
  const pote = torno([[0, 0], [.1, 0], [.11, .02], [.04, .05], [.035, .1], [.1, .14], [.15, .22], [.155, .38], [.13, .43], [.15, .44], [.14, .47], [.06, .53], [.02, .55], [.035, .58], [0, .62]]);
  const taca = torno([[0, 0], [.07, 0], [.07, .01], [.012, .03], [.012, .15], [.05, .18], [.075, .25], [.065, .34]]);
  const jarro = torno([[0, 0], [.09, 0], [.13, .08], [.14, .18], [.07, .32], [.06, .38], [.1, .44]]);
  vidro.flatShading = ambar.flatShading = azulV.flatShading = true;
  const v = (geo, m, x, y, z, s = 1) => { add(geo, m, x, CH + y, z).scale.setScalar(s); };
  v(pote, vidro, -.5, .5, .74, 1.05); v(pote, ambar, .2, .5, .76, 1); v(taca, vidro, -.22, .5, .7); v(taca, vidro, -.05, .5, .86);
  v(jarro, azulV, .9, .5, .75, 1); v(taca, vidro, 1.12, .5, .7); v(taca, ambar, 1.5, .5, .72); v(pote, vidro, 1.66, .48, .86, .85);
  v(jarro, vidro, -1.16, .94, .76, .95); v(pote, ambar, -1.74, .94, .78, .9);

  /* lado -z: brinquedos AIH KIDS */
  [[-2.4, .54, 0], [-1.8, .52, 1], [-1.2, .52, 2], [-.56, .5, 3], [.1, .5, 0], [.8, .48, 1], [1.55, .5, 2]].forEach(([x, s, c], i) => {
    caixa(mKids[c], s, .46, .44, x, 0, -Z, (i % 3 - 1) * -.05);
    if (x < -1) caixa(mKids[(c + 2) % 4], s * .92, .42, .42, x, .46, -Z, i % 2 ? .05 : -.06);
  });
  caixa(mKids[3], .46, .36, .4, -2.4, .88, -Z, -.1);

  // bola de praia em gomos
  const geoBola = (() => { const b = new T.SphereGeometry(1, 36, 24).toNonIndexed(), p = b.attributes.position, c = [], paleta = [0xffffff, CORES.vermelho, 0xffffff, CORES.azul, 0xffffff, CORES.amarelo].map(h => new T.Color(h));
    for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      const k = paleta[Math.floor((Math.atan2(z, x) / Math.PI / 2 + .5) * 6) % 6]; for (let j = 0; j < 3; j++) c.push(k.r, k.g, k.b); }
    b.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return b; })();
  const mBola = new T.MeshStandardMaterial({ vertexColors: true, roughness: .25 });
  const bola = (x, y, z, r, a = 0) => { const o = add(geoBola, mBola, x, CH + y + r, z); o.scale.setScalar(r); o.rotation.set(.5, a, .35); };

  const plast = Object.fromEntries(Object.entries(CORES).map(([k, c]) => [k, std(c, { roughness: .28 })]));
  // argolas de empilhar
  const argolas = (x, y, z) => { const a = new T.Group(); a.position.set(x, CH + y, z); g.add(a);
    add(new T.CylinderGeometry(.15, .15, .03, 24), plast.amarelo, 0, .015, 0, a); add(new T.CylinderGeometry(.02, .025, .34, 12), plast.amarelo, 0, .2, 0, a);
    ['vermelho', 'amarelo', 'verde', 'azul', 'roxo'].forEach((c, i) => { const t = add(new T.TorusGeometry(.115 - i * .016, .034, 12, 28), plast[c], 0, .065 + i * .062, 0, a); t.rotation.x = Math.PI / 2; });
    add(new T.SphereGeometry(.04, 16, 12), plast.vermelho, 0, .39, 0, a); };
  // urso
  const pelo = std(0xa8673a, { roughness: 1 }), claro = std(0xe3bd8e, { roughness: 1 }), preto = std(0x15100c, { roughness: .2 });
  const urso = (x, y, z, s, ry) => { const u = new T.Group(); u.position.set(x, CH + y, z); u.scale.setScalar(s); u.rotation.y = ry; g.add(u); // olha para +x
    const e = (r, m, X, Y, Q, sx = 1, sy = 1, sz = 1) => add(new T.SphereGeometry(r, 22, 16), m, X, Y, Q, u).scale.set(sx, sy, sz);
    e(.17, pelo, 0, .19, 0, .95, 1.08, 1); e(.115, claro, .08, .18, 0, .9, 1.05, 1); e(.14, pelo, .02, .46, 0); e(.065, claro, .135, .43, 0, 1, .85, 1.1); e(.02, preto, .195, .45, 0, 1, .8, 1.3);
    for (const l of [1, -1]) { e(.052, pelo, 0, .575, l * .1); e(.033, claro, .035, .575, l * .1); e(.018, preto, .142, .49, l * .05); e(.07, pelo, .06, .29, l * .17, 1.3, .8, .8); e(.085, pelo, .17, .07, l * .12, 1.2, .95, .95); e(.05, claro, .255, .075, l * .12, .5, 1, 1); } 
    const laco = add(new T.TorusGeometry(.1, .024, 10, 24), plast.vermelho, .02, .345, 0, u); laco.rotation.x = Math.PI / 2; };
  // caminhãozinho (frente para +x)
  const caminhao = (x, y, z, s, ry) => { const c = new T.Group(); c.position.set(x, CH + y, z); c.scale.setScalar(s); c.rotation.y = ry; g.add(c);
    const b = (w, h, d, m, X, Y) => add(new T.BoxGeometry(w, h, d), m, X, Y, 0, c);
    b(.56, .05, .22, plast.azul, 0, .11); b(.16, .2, .24, plast.vermelho, .2, .23); b(.02, .09, .19, preto, .283, .27); b(.36, .17, .25, plast.amarelo, -.09, .225);
    for (const X of [-.18, .19]) for (const Q of [.12, -.12]) { const r = add(new T.CylinderGeometry(.075, .075, .06, 20), preto, X, .075, Q, c); r.rotation.x = Math.PI / 2; const k = add(new T.CylinderGeometry(.035, .035, .064, 14), plast.amarelo, X, .075, Q, c); k.rotation.x = Math.PI / 2; } };
  const cubos = (x, y, z) => { [[0, 0, 0, 'azul'], [.17, 0, .02, 'vermelho'], [.08, .16, .01, 'amarelo']].forEach(([a, b, c, k], i) => { const o = add(new T.BoxGeometry(.155, .155, .155), plast[k], x + a, CH + y + b + .078, z + c); o.rotation.y = i * .3; }); };

  bola(-.58, .46, -.8, .19); argolas(.1, .46, -.78); urso(.82, .46, -.8, .8, .5); cubos(1.45, .46, -.78); bola(-1.2, .88, -.8, .16, 2);
  urso(-1.8, .88, -.8, .7, .4);
  // centro, ao fundo e baixo: fica logo abaixo do logo
  urso(-2.3, 0, -.02, 1.05, 0); bola(-2.1, 0, .36, .19, 1); caminhao(-1.75, 0, -.3, .9, -.35); argolas(-1.72, 0, .28); bola(-2.45, 0, -.42, .15, 2.4);
  // luz de teto
  const led = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  for (const z of [-.5, .5]) add(new T.BoxGeometry(4.6, .03, .07), led, -.3, -CH - .03, z);
  return g;
}
