// Céu, mar, pintura gasta e navio: tudo gerado por código, sem imagens externas.
import * as T from 'three';

const RUIDO = `
float h3(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
`;

// ruído pronto em textura: bem mais leve que calcular a cada pixel
const texRuido = (() => {
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let c = 0; c < 3; c++) {
    let sd = 101 + c * 977; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const grade = [8, 16, 32, 64].map(n => ({ n, v: Float32Array.from({ length: n * n }, rnd) }));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let a = .5, s = 0;
      for (const { n, v } of grade) { const gx = x / N * n, gy = y / N * n, i = gx | 0, j = gy | 0; let u = gx - i, w = gy - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
        const q = (p, o) => v[((o + j) % n) * n + (p + i) % n];
        s += a * ((q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - w) + (q(0, 1) * (1 - u) + q(1, 1) * u) * w); a *= .5; }
      d[(y * N + x) * 4 + c] = s * 255; d[(y * N + x) * 4 + 3] = 255;
    } }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();

// Tinta com sujeira escorrida, variação de cor e ferrugem nas quinas
export function tinta({ cor, semente = 0, ferrugem = 1, escala = 1, meia = [99, 99, 99], ...resto }) {
  const m = new T.MeshStandardMaterial({ color: cor, roughness: .5, metalness: .15, ...resto });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uRui: { value: texRuido }, uSem: { value: semente * 13.7 }, uFer: { value: ferrugem }, uEsc: { value: escala }, uMeia: { value: new T.Vector3(...meia) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;varying vec3 vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;vNo=abs(normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;varying vec3 vNo;uniform float uSem,uFer,uEsc;uniform vec3 uMeia;uniform sampler2D uRui;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q=(vNo.y>.7?vObj.xz:vNo.x>.7?vObj.zy:vObj.xy)*uEsc+uSem;
        float mancha=texture2D(uRui,q*.11).r, escorre=texture2D(uRui,q*vec2(.875,.056)).g, fino=texture2D(uRui,q*1.1).b;
        diffuseColor.rgb*=.84+.3*mancha+.1*(fino-.5);
        float baixo=smoothstep(uMeia.y,-uMeia.y,vObj.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.5,.45,.4),smoothstep(.5,.78,escorre)*(.2+.45*baixo)*uFer);
        vec3 dq=uMeia-abs(vObj); float quina=dq.x+dq.y+dq.z-min(dq.x,min(dq.y,dq.z))-max(dq.x,max(dq.y,dq.z));
        float fe=smoothstep(.54,.68,texture2D(uRui,q*.75).r)*(1.-smoothstep(.03,.2,quina))*step(0.,quina)*uFer;
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.07,.03,.015),vec3(.16,.07,.03),fino),fe*.7);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+fe*.4+(mancha-.5)*.35,.2,1.);');
  };
  return m;
}

/* ---------- céu ---------- */
export function ceu() {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { uSol: { value: new T.Vector3(.3, .045, -1).normalize() }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform vec3 uSol;uniform float uT;${RUIDO}
      void main(){
        vec3 d=normalize(vD);float y=max(d.y,0.);
        vec3 hor=vec3(1.,.5,.17),meio=vec3(.93,.62,.45),alto=vec3(.1,.27,.56);
        vec3 c=mix(hor,meio,smoothstep(0.,.07,y));c=mix(c,alto,smoothstep(.05,.25,y));
        float s=max(dot(d,uSol),0.);
        c+=vec3(1.,.55,.2)*pow(s,18.)*.28+vec3(1.,.75,.4)*pow(s,220.)*.7;
        vec2 u=d.xz/(d.y+.1);
        float n=fbm3(vec3(u.x*1.5+uT*.012,u.y*1.1,uT*.006));
        float nb=smoothstep(.46,.72,n)*smoothstep(.015,.08,y);
        vec3 luz=mix(vec3(.98,.66,.45),vec3(1.,.86,.66),pow(s,8.));
        c=mix(c,mix(luz,vec3(.42,.4,.52),smoothstep(.55,.85,n)),nb*.75);
        c=mix(c,vec3(1.,.95,.8),smoothstep(.99955,.9998,s)*(1.-nb*.5));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const g = new T.Mesh(new T.SphereGeometry(900, 48, 32), m); g.renderOrder = -10; g.frustumCulled = false; return g;
}

/* ---------- mar ---------- */
export function normaisAgua(N = 256) { // mapa de ondas que se repete sem emenda
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const ond = Array.from({ length: 46 }, () => { const k = 1 + Math.floor(rnd() ** 1.6 * 15), a = rnd() * Math.PI * 2;
    const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), m = Math.hypot(kx, ky) || 1; return [kx, ky, 1 / m ** 1.15, rnd() * 6.28]; });
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, a, f] of ond) { const c = Math.cos((kx * x + ky * y) / N * Math.PI * 2 + f) * a; dx += c * kx; dy += c * ky; }
    const nx = -dx * .075, ny = -dy * .075, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
  }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function espuma() {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uVel: { value: 0 } },
    vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vP;uniform float uT,uVel;${RUIDO}
      void main(){ vec2 p=vP; // elipse em volta do casco + esteira atrás
        float prox=length(vec2(max(abs(p.x)-9.5,0.)/6.,max(abs(p.y)-.6,0.)/3.4));
        float casco=1.-smoothstep(.7,1.15,prox);
        float est=smoothstep(-12.,-16.,p.x)*smoothstep(-46.,-18.,p.x)*(1.-smoothstep(1.5,3.6,abs(p.y)));
        float n=fbm3(vec3(p.x*1.3+uT*(.5+uVel*3.),p.y*2.2,uT*.35));
        float a=max(casco*smoothstep(.46,.62,n)*.55,est*smoothstep(.4,.62,n)*(.15+.6*uVel));
        gl_FragColor=vec4(vec3(1.,.93,.86),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const g = new T.Mesh(new T.PlaneGeometry(96, 16), m); g.rotation.x = -Math.PI / 2; return g;
}

/* ---------- casco do navio: afina na proa ---------- */
const sv = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function casco(y0, y1, mat, borda) {
  const B = 2.95, NX = 70, NY = 6, pos = [], idx = [];
  const ponto = (t, j) => {
    const y = y0 + (y1 - y0) * j / NY, v = Math.max(0, (y + 3) / 6), xb = 13.4 + 3.2 * v ** 1.3, x = -14.8 + (xb + 14.8) * t;
    const s = Math.max(0, (x - 4) / (xb - 4)), popa = .82 + .18 * sv(-14.8, -11, x);
    return [x, y + (borda ? j / NY * 1.3 * sv(7, 14.5, x) : 0), B * popa * Math.sqrt(Math.max(0, 1 - s ** (1.6 + v * .7)))];
  };
  for (const l of [1, -1]) { const o = pos.length / 3;
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) { const [x, y, z] = ponto(i / NX, j); pos.push(x, y, z * l); }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const a = o + i * (NY + 1) + j, b = a + NY + 1;
      l > 0 ? idx.push(a, b, b + 1, a, b + 1, a + 1) : idx.push(a, b + 1, b, a, a + 1, b + 1); } }
  const p0 = ponto(0, 0), p1 = ponto(0, NY), o = pos.length / 3; // popa
  pos.push(p0[0], p0[1], p0[2], p0[0], p0[1], -p0[2], p1[0], p1[1], -p1[2], p1[0], p1[1], p1[2]); idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  if (borda) { const c = pos.length / 3; // convés, pouco abaixo da borda
    for (let i = 0; i <= NX; i++) { const [x, y, z] = ponto(i / NX, NY); pos.push(x, y - .02, z, x, y - .02, -z); }
    for (let i = 0; i < NX; i++) { const a = c + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new T.Mesh(g, mat);
}
