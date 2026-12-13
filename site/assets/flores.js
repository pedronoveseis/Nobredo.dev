// Flores: depois que o VOCE sai, flores germinam, abrem, soltam uma pétala, murcham e dão lugar a outras, e a grama
// cresce no rodapé. Em FLORES_FIM a tela inteira está florida. Lógica pura (sem DOM) e o desenho em canvas, cores chapadas
// (sem gradientes). Testada em tools/flores.test.mjs. Referências: CodePens "Hadifff/wvVRxgo" e "CSS Blossoming Flowers".
import { mulberry32, ordem } from "./core.js";

// O VOCE deixa de existir em VOCE_SAI (as palavras se dissolvem uma vez); as flores começam logo depois.
export const VOCE_SAI = Date.parse("2026-12-12T00:00:00-03:00");
export const FLORES_INICIO = VOCE_SAI + 10_000;
export const FLORES_FIM = Date.parse("2026-12-29T00:00:00-03:00");

// Primeiro só a grama cresce (desde FLORES_INICIO); os caules só começam em CAULES_INICIO e terminam em FLORES_FIM.
export const CAULES_INICIO = Date.parse("2026-12-20T00:00:00-03:00");

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rampa = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
export const suave = (v) => { const p = clamp(v, 0, 1); return p * p * (3 - 2 * p); };

// Quanto do caminho dos caules já passou (0 antes de CAULES_INICIO, 1 em FLORES_FIM).
export const fracaoCaules = (n) => clamp((n - CAULES_INICIO) / (FLORES_FIM - CAULES_INICIO), 0, 1);

// Quanto do caminho até a tela cheia já passou (0 antes de FLORES_INICIO, 1 em FLORES_FIM).
export const fracaoFlores = (n) => clamp((n - FLORES_INICIO) / (FLORES_FIM - FLORES_INICIO), 0, 1);

// Crescimento (0..1) do caule do lugar de ordem `rank` (de `total`) com a fração `f` do caminho dos caules (fracaoCaules): cada caule começa a brotar numa hora
// diferente e leva ~1,4 dia para chegar ao tamanho final (a fração 0,15 dos 9 dias de 20/12 a 29/12). Os últimos terminam em f = 1
// (29/12 00h), quando as flores abrem. Sobe devagar, um pouco todo dia.
export const NASCE_ATE = 0.85, DURACAO_CAULE = 0.15;
export function crescimentoDoCaule(f, rank, total) {
  const nasce = (rank / Math.max(1, total)) * NASCE_ATE;
  return suave(rampa(f, nasce, nasce + DURACAO_CAULE));
}

// Estado da cabeça na posição `u` (0..1) do seu ciclo (em tempo real, 18 a 30 s). O caule já está pronto (cresce em dias, ver
// crescimentoDoCaule) e fica; a cabeça nasce como botão, abre, solta uma pétala, murcha e some, e no ciclo seguinte nasce outra.
export function estadoDaFlor(u) {
  return {
    botao: suave(rampa(u, 0, 0.12)), // o botão surge na ponta do caule
    abertura: suave(rampa(u, 0.2, 0.36)),
    solta: rampa(u, 0.55, 0.85), // 0 = pétala presa, 1 = chegou ao fim da queda
    murcha: suave(rampa(u, 0.84, 0.97)),
  };
}
// Até 29/12 00h as flores ficam fechadas (botões na ponta dos caules); só abrem em FLORES_FIM, em onda da esquerda para a direita.
export const BOTAO_FECHADO = { botao: 1, abertura: 0, solta: 0, murcha: 0 };
export const ABRE_ONDA_MS = 40_000, ABRE_ESPALHA_MS = 8_000; // a onda cruza a tela em 40 s; cada flor se atrasa até mais 8 s
export const atrasoDeAbrir = (fl, W) => (fl.x / Math.max(1, W)) * ABRE_ONDA_MS + fl.fase * ABRE_ESPALHA_MS;
export const ESTADO_FINAL = { botao: 1, abertura: 1, solta: 0, murcha: 0 }; // movimento reduzido: flor aberta, parada

// Cores. Chapadas: a "sombra" é a mesma cor misturada ao fundo, só para separar as pétalas.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const misturaHex = (a, b, f) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * f).toString(16).padStart(2, "0")).join("");
export function paletaDeFlores(petalas, miolos, folha, fundo) {
  return {
    cores: petalas.map((p, i) => ({ petala: p, sombra: misturaHex(p, fundo, 0.28), miolo: miolos[i] ?? miolos[0] })),
    folha, folhaEscura: misturaHex(folha, fundo, 0.3), folhaClara: misturaHex(folha, "#efdeb3", 0.18),
  };
}

// Jardim: cabeças espalhadas (sem encostar muito), cada uma com caule que sobe da borda de baixo.
export function planejarJardim(W, H, rodape, seed = 17) {
  const rnd = mulberry32(seed);
  const alvo = clamp(Math.round((W * H) / (W < 600 ? 7500 : 12000)), 40, 140);
  const tam = Math.sqrt((W * H) / (alvo * 1.15));
  const lista = [];
  const yMax = H - rodape - tam * 0.1; // as cabeças ficam acima do contador (só os caules passam por trás dele)
  for (let tentativa = 0; tentativa < 7000 && lista.length < alvo; tentativa++) {
    const t = tam * (0.8 + 0.35 * rnd());
    const x = W * (0.02 + 0.96 * rnd()), y = tam * 0.3 + (yMax - tam * 0.3) * rnd();
    if (lista.some((o) => Math.hypot(o.x - x, o.y - y) < ((o.tam + t) / 2) * 0.78)) continue;
    const ry = H + 6, rx = clamp(x + (rnd() - 0.5) * tam * 1.6, 0, W);
    const nF = 2 + Math.floor(rnd() * 3);
    const folhas = Array.from({ length: nF }, (_, k) => ({ f: 0.3 + (0.5 * (k + rnd() * 0.6)) / nF, lado: k % 2 ? 1 : -1, esc: 0.7 + 0.5 * rnd() }));
    lista.push({ x, y, tam: t, rx, ry, curva: (rnd() - 0.5) * 0.9, tipo: Math.floor(rnd() * 3), cor: Math.floor(rnd() * 5),
      fase: rnd(), ciclo: 18 + 12 * rnd(), folhas, entra: rnd() });
  }
  ordem(lista.length, seed + 7).forEach((r, i) => (lista[i].rank = r)); // ordem em que cada lugar ganha a primeira flor
  return lista.sort((a, b) => a.y - b.y); // de cima para baixo: as de baixo (mais perto) são pintadas por cima
}

// Pontos do caule (curva quadrática da raiz à cabeça) até a fração `frac`; `sway` (-1..1) balança só a ponta.
// Devolve { pts, ang } com `ang` = inclinação da ponta em relação à vertical (rad).
export function pontosDoCaule(fl, frac, sway = 0, passos = 10) {
  const dx = fl.x - fl.rx, dy = fl.y - fl.ry, L = Math.hypot(dx, dy) || 1;
  const cx = (fl.rx + fl.x) / 2 - (dy / L) * fl.curva * L * 0.25, cy = (fl.ry + fl.y) / 2 + (dx / L) * fl.curva * L * 0.25;
  const tx = fl.x + sway * L * 0.03, ty = fl.y;
  const f = clamp(frac, 0, 1);
  const pts = [];
  for (let k = 0; k <= passos; k++) {
    const s = (f * k) / passos, m = 1 - s;
    pts.push({ x: m * m * fl.rx + 2 * m * s * (cx + (tx - fl.x) / 2) + s * s * tx, y: m * m * fl.ry + 2 * m * s * cy + s * s * ty });
  }
  const a = pts[Math.max(0, pts.length - 2)], b = pts[pts.length - 1];
  return { pts, ang: Math.atan2(b.x - a.x, -(b.y - a.y)) };
}

// Grama: lâminas na borda de baixo, brotam aos poucos ao longo dos dias (a grama chega um pouco antes das flores).
export function planejarGrama(W, H, seed = 5) {
  const rnd = mulberry32(seed);
  const esc = clamp(Math.min(W, H) / 700, 0.6, 1.3);
  const n = clamp(Math.round(W / 7), 40, 220);
  return Array.from({ length: n }, (_, i) => ({
    x: ((i + rnd()) / n) * W * 1.04 - W * 0.02,
    h: (26 + rnd() ** 2 * 80) * esc, w: (5 + rnd() * 5) * esc, bend: (rnd() - 0.5) * 0.7,
    thr: rnd() * 0.7, fase: rnd() * 6.28, tom: Math.floor(rnd() * 3), entra: rnd(),
  }));
}

// ---------- desenho ----------
const elipse = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, Math.PI * 2); c.fill(); };

// Cabeça da flor com a origem na ponta do caule (para cima = -y), tamanho `s`, abertura 0..1.
function cabeca(c, tipo, s, ab, cor) {
  if (tipo === 0) { // leque (CodePen 1): seis pétalas abrem de fechadas, com a cúpula no centro
    for (const [grau, tom] of [[70, "sombra"], [50, "sombra"], [30, "petala"]]) {
      for (const lado of [-1, 1]) {
        c.save(); c.rotate(lado * grau * (Math.PI / 180) * ab);
        c.fillStyle = cor[tom]; elipse(c, 0, -0.32 * s, 0.13 * s, 0.34 * s); c.restore();
      }
    }
    c.fillStyle = cor.petala; elipse(c, 0, -0.34 * s, 0.14 * s, 0.34 * s);
    c.fillStyle = cor.miolo; elipse(c, 0, -0.06 * s, 0.2 * s * (0.4 + 0.6 * ab), 0.17 * s * (0.4 + 0.6 * ab));
  } else if (tipo === 1) { // três pétalas e um disco achatado (CodePen 2)
    for (const lado of [-1, 1]) {
      c.save(); c.rotate(lado * 38 * (Math.PI / 180) * ab);
      c.fillStyle = cor.sombra; elipse(c, 0, -0.3 * s, 0.17 * s, 0.32 * s); c.restore();
    }
    c.fillStyle = cor.petala; elipse(c, 0, -0.34 * s, 0.19 * s, 0.34 * s);
    c.fillStyle = cor.miolo; elipse(c, 0, -0.04 * s, 0.26 * s * (0.5 + 0.5 * ab), 0.09 * s * (0.5 + 0.5 * ab));
  } else { // margarida: nove pétalas em volta de um miolo
    const raio = 0.2 * s;
    for (let k = 0; k < 9; k++) {
      c.save(); c.translate(0, -0.34 * s); c.rotate((k / 9) * Math.PI * 2);
      c.fillStyle = k % 2 ? cor.sombra : cor.petala; elipse(c, 0, -raio * (0.4 + 0.6 * ab), 0.09 * s, 0.2 * s * (0.35 + 0.65 * ab)); c.restore();
    }
    c.fillStyle = cor.miolo; elipse(c, 0, -0.34 * s, 0.14 * s, 0.14 * s);
  }
}

// Cada cabeça (tipo × cor × passo de abertura) é desenhada uma vez num canvas pequeno e depois só escalada e girada:
// um drawImage por flor, no lugar de dezenas de elipses por quadro.
const PASSOS = 12, REF = 100, SP_ESC = 1.5, SP_OX = 0.75 * REF, SP_OY = 0.95 * REF; // REF: tamanho de referência (px); SP_OX/OY: onde fica a ponta do caule
const sprites = new Map();
function spriteDaCabeca(tipo, cor, passo) {
  const chave = `${tipo}|${cor.petala}|${passo}`;
  let sp = sprites.get(chave);
  if (!sp) {
    sp = document.createElement("canvas");
    sp.width = Math.ceil(1.5 * REF * SP_ESC); sp.height = Math.ceil(1.25 * REF * SP_ESC);
    const c = sp.getContext("2d");
    c.setTransform(SP_ESC, 0, 0, SP_ESC, SP_OX * SP_ESC, SP_OY * SP_ESC);
    cabeca(c, tipo, REF, passo / PASSOS, cor);
    sprites.set(chave, sp);
  }
  return sp;
}

// Primeira passada: caule e folhas. `cresce` = quanto o caule já cresceu (0..1, em dias), `ent` (0..1) = entrada ao abrir o site, `sway` (-1..1).
export function desenharCaule(c, fl, cresce, ent, sway, pal) {
  const frac = cresce * ent;
  if (frac <= 0.001) return;
  const { pts } = pontosDoCaule(fl, frac, sway);
  c.strokeStyle = pal.folha; c.lineWidth = Math.max(2, fl.tam * 0.07); c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke();
  fl.folhas.forEach((fo, i) => {
    const g = suave((frac - fo.f) / 0.25);
    if (g <= 0) return;
    const ref = pontosDoCaule(fl, fo.f, sway, 6), p = ref.pts[ref.pts.length - 1];
    const len = fl.tam * 0.42 * fo.esc * g;
    c.save(); c.translate(p.x, p.y); c.rotate(ref.ang + fo.lado * 1.15);
    c.fillStyle = i % 2 ? pal.folhaEscura : pal.folhaClara; elipse(c, 0, -len / 2, len * 0.26, len / 2); c.restore();
  });
}

// Segunda passada: cabeça, pétala solta e luzinha. `luz` liga a luzinha dourada que sobe da flor aberta.
export function desenharCabeca(c, fl, cresce, e, ent, sway, t, cor, luz, ouro) {
  const { pts, ang } = pontosDoCaule(fl, cresce * ent, sway);
  const tip = pts[pts.length - 1];
  const aberta = cresce >= 0.98; // o caule já chegou ao tamanho final: a cabeça pode nascer
  const alfa = (aberta ? (1 - e.murcha) * e.botao : 1) * ent;
  if (alfa <= 0.01 || cresce <= 0.001) return;
  c.globalAlpha = alfa;
  if (!aberta) { c.fillStyle = cor.petala; elipse(c, tip.x, tip.y, fl.tam * 0.04 * cresce, fl.tam * 0.05 * cresce); c.globalAlpha = 1; return; }
  const ab = e.abertura * (1 - e.murcha);
  const esc = (0.3 + 0.7 * e.abertura) * (0.3 + 0.7 * e.botao) * (1 - 0.35 * e.murcha) * ent;
  c.save(); c.translate(tip.x, tip.y); c.rotate(ang + sway * 0.05 + e.murcha * 0.6 * (fl.curva >= 0 ? 1 : -1));
  const sp = spriteDaCabeca(fl.tipo, cor, Math.round(ab * PASSOS)), k = (fl.tam * esc) / REF; // cabeça pronta (um drawImage), só escalada
  c.drawImage(sp, -SP_OX * k, -SP_OY * k, sp.width / SP_ESC * k, sp.height / SP_ESC * k);
  c.restore();
  if (e.solta > 0 && e.solta < 1) { // a pétala solta cai balançando e some
    const r = e.solta, q = fl.tam;
    c.globalAlpha = (1 - suave(rampa(r, 0.7, 1))) * ent;
    c.save(); c.translate(tip.x + Math.sin(r * 5 + fl.fase * 6) * q * 0.25, tip.y - q * 0.1 + r * q * 2.2); c.rotate(r * 5 + fl.fase * 3);
    c.fillStyle = cor.petala; elipse(c, 0, 0, q * 0.09, q * 0.17); c.restore();
  }
  if (luz && e.abertura >= 1 && e.murcha === 0) { // luzinha dourada que sobe e some
    const p = (t / 4 + fl.fase) % 1;
    c.globalAlpha = Math.sin(p * Math.PI) * 0.9 * ent;
    c.fillStyle = ouro; elipse(c, tip.x + Math.sin(p * 6 + fl.fase * 9) * fl.tam * 0.3, tip.y - fl.tam * (0.3 + p * 1.3), Math.max(1.5, fl.tam * 0.035), Math.max(1.5, fl.tam * 0.035));
  }
  c.globalAlpha = 1;
}

// Grama: `f` = fração das flores, `t` em s, `ent` (0..1) = entrada ao abrir o site. Lâminas curvas, cores chapadas.
export function desenharGrama(c, grama, H, f, t, ent, pal, parada = false) {
  const tons = [pal.folha, pal.folhaEscura, pal.folhaClara];
  for (const b of grama) {
    const g = Math.min(suave(rampa(f, b.thr, b.thr + 0.3)), suave((ent - b.entra * 0.6) / 0.4)); // brota na vez dela e cresce ao longo de ~5 dias
    if (g <= 0.01) continue;
    const h = b.h * g, sw = parada ? 0 : Math.sin(t * 1.3 + b.fase) * h * 0.08;
    const bx = b.x, by = H + 2, tx = b.x + b.bend * h + sw, ty = H - h;
    c.fillStyle = tons[b.tom];
    c.beginPath();
    c.moveTo(bx - b.w / 2, by);
    c.quadraticCurveTo(bx - b.w / 2 + b.bend * h * 0.2, by - h * 0.55, tx, ty);
    c.quadraticCurveTo(bx + b.w / 2 + b.bend * h * 0.2, by - h * 0.55, bx + b.w / 2, by);
    c.fill();
  }
}
