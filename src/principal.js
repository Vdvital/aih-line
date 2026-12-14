import { iniciar } from './cena.js';

const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const raiz = document.documentElement;

function estatico() { raiz.classList.remove('animado'); }

/* ---------- abertura 3D ---------- */
if (!reduz) {
  raiz.classList.add('animado');
  const p2 = $('#painel2'), p3 = $('#painel3'), p4 = $('#painel4'), p1 = $('#painel1'), t3 = p3.querySelector('.texto');
  let ativo = 0;
  try {
    iniciar({ canvas: $('#cena'), palco: $('#palco'), aoAtualizar({ p, e, xA, xB, w }) {
      p2.style.clipPath = `inset(0 0 0 ${(xA * w).toFixed(1)}px)`;
      p3.style.clipPath = `inset(0 ${((1 - xB) * w).toFixed(1)}px 0 0)`;
      t3.style.opacity = Math.max(0, 1 - Math.max(0, p - .72) / .05);
      p4.style.visibility = e > 0 ? 'visible' : 'hidden'; // troca enquanto a câmera está dentro do contêiner
      p4.firstElementChild.style.opacity = Math.min(1, Math.max(0, (e - .76) / .08));
      const n = e > 0 ? 4 : p < .22 ? 1 : p < .53 ? 2 : 3; // só o painel à vista recebe foco e clique
      if (n !== ativo) { ativo = n; [p1, p2, p3, p4].forEach((e, i) => e.inert = i + 1 !== n); }
    } });
  } catch (e) { console.warn('3D indisponível, versão estática:', e); estatico(); [p1, p2, p3, p4].forEach(e => e.inert = false); }
}

/* ---------- comboio do passo a passo: anda de lado ao rolar ---------- */
const rota = $('#como-funciona'), trilho = $('.trilho'), barra = $('.progresso i');
let x = 0;
function passo() {
  requestAnimationFrame(passo);
  if (!raiz.classList.contains('animado')) return;
  const r = rota.getBoundingClientRect();
  if (r.top < innerHeight && r.bottom > 0) {
    // começa antes de fixar, para o comboio já entrar em movimento
    const t = Math.min(1, Math.max(0, (innerHeight * .6 - r.top) / (r.height - innerHeight * .4)));
    const fim = trilho.scrollWidth - innerWidth, alvo = innerWidth * .55 - t * (fim + innerWidth * .55);
    x += (alvo - x) * .16;
    trilho.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
  }
  barra.style.transform = `scaleX(${scrollY / Math.max(1, raiz.scrollHeight - innerHeight)})`;
}
requestAnimationFrame(passo);

/* ---------- AIH KIDS: o logo se monta como quebra-cabeça ---------- */
const kids = $('#brinquedos'), pecas = [...document.querySelectorAll('.kids [data-de]')].map((el, i) => {
  const [x, y, r, cx, cy] = el.dataset.de.split(',').map(Number); return { el, x, y, r, cx, cy, i }; });
const acenos = [...document.querySelectorAll('.kids [data-braco]')];
let tk = 0;
function montar(agora) {
  requestAnimationFrame(montar);
  if (!raiz.classList.contains('animado')) return;
  const r = kids.getBoundingClientRect();
  if (r.top > innerHeight || r.bottom < 0) return;
  // começa ao entrar na tela e termina no meio do trecho fixo
  const alvo = Math.min(1, Math.max(0, (innerHeight * .75 - r.top) / (innerHeight * .75 + (r.height - innerHeight) * .7)));
  tk += (alvo - tk) * .14;
  for (const { el, x, y, r: g, cx, cy, i } of pecas) {
    const a = Math.min(1, Math.max(0, (tk - i * .075) / .42)), k = a - 1, e = 1 + 2.1 * k ** 3 + 1.1 * k ** 2, f = 1 - e; // passa um pouco e encaixa
    el.setAttribute('transform', `translate(${(x * f).toFixed(2)} ${(y * f).toFixed(2)}) rotate(${(g * f).toFixed(2)} ${cx} ${cy})`);
    el.style.opacity = Math.min(1, a * 4);
  }
  const ok = Math.min(1, Math.max(0, (tk - .9) / .1)); // montado: as mãos acenam
  acenos.forEach((el, i) => el.setAttribute('transform', `rotate(${(ok * Math.sin(agora / (i ? 190 : 420)) * (i ? 6 : 3)).toFixed(2)} ${el.dataset.braco})`));
}
requestAnimationFrame(montar);

/* ---------- menu ---------- */
const bot = $('.hamb'), menu = $('#menu');
const fecha = () => { menu.classList.remove('aberto'); bot.setAttribute('aria-expanded', 'false'); };
bot.addEventListener('click', () => bot.setAttribute('aria-expanded', menu.classList.toggle('aberto')));
menu.addEventListener('click', e => e.target.closest('a') && fecha());
addEventListener('keydown', e => e.key === 'Escape' && fecha());

/* ---------- formulário → WhatsApp ---------- */
const form = $('#pedido'), aviso = $('#aviso');
let vez = Math.floor(Math.random() * 2); // os envios se alternam entre os números; cada visitante começa num deles ao acaso
form.addEventListener('submit', e => {
  e.preventDefault();
  const nums = [].concat(window.WHATSAPP || []).map(n => String(n).replace(/\D/g, '')).filter(Boolean);
  const num = nums.length ? nums[vez++ % nums.length] : '';
  if (!num) { aviso.textContent = 'O WhatsApp da loja ainda não foi configurado neste site.'; return; }
  const f = new FormData(form);
  const t = `Olá! Sou ${f.get('nome')}${f.get('empresa') ? ', da ' + f.get('empresa') : ''}.\nInteresse: ${f.get('interesse')}${f.get('msg') ? '\n' + f.get('msg') : ''}`;
  open(`https://wa.me/${num}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
});
$('#ano').textContent = new Date().getFullYear();
