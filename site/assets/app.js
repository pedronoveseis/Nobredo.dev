import { ALVO, JUNTOS_DESDE, dprEfetivo, priorizarUnicas, fracao, curva, ordem, embaralhar, encaixadas, partes, empacotar, linhasBloco } from "./core.js";
import { PALETAS, ESCALA_NUVEM, misturar, planejarNuvens, posicao, desenharNuvem, desenharSombra, desenharChuva } from "./nuvens.js";
import { fracaoSol, curvaDoSol, velocidadeGiro, planejarSol, faseDisco, posicaoDisco, anguloDaPalavra, letrasNoArco, angulo } from "./sol.js";
import { VOCE_SAI, FLORES_FIM, fracaoFlores, fracaoCaules, crescimentoDoCaule, estadoDaFlor, atrasoDeAbrir, BOTAO_FECHADO, ESTADO_FINAL, paletaDeFlores, planejarJardim, planejarGrama, desenharCaule, desenharCabeca, desenharGrama } from "./flores.js";
import { ATUALIZAR_MS, neutro, nuvensParaCobertura, nuvensComChuva, fatorVento, lerSimulado, carregarTempo, buscarTempo, lerBruto, normalizarTempo, URL_TEMPO } from "./tempo.js";

const SEED_PALAVRAS = 4;   // ordem das palavras ao longo da forma
const SEED_ENCAIXE = 22;   // ordem em que as palavras se encaixam
const ESCALA_FORMA = 0.65; // fração da área útil ocupada pelo desenho
const FONTE_MAX = 28;
const FATOR_FONTE = 0.7;  // a forma usa essa fração da maior fonte possível: mais slots, pontos menores
const FONTE_MIN = 6.5;    // piso (px) para não ficar ilegível no celular
const ONDA_MS = 6000;     // a transformação em VOCE varre a tela da esquerda para a direita nesse tempo
const ESPERA_MS = 1500;   // numa primeira visita depois de ALVO, o bloco aparece e só então começa a onda
const CHAVE = "nobredo-viu-transformacao";
const VOO_MS = 2500;      // duração do deslocamento de cada palavra, do bloco ao lugar na forma
const NEGRITO = 0.09;      // espessura (× fonte) do contorno que deixa "em negrito" a palavra única; a largura não muda
const ALFA_ESTRELA = 0.22; // palavras que não cabem no disco do sol ficam vagando fracas ao redor
const CHAVE_SAIDA = "nobredo-viu-saida";
const SAIDA_MS = 5000;     // as palavras do VOCE se dissolvem nesse tempo (uma vez, na primeira visita depois de VOCE_SAI)
const PUFF_MS = 1600, PUFF_ATRASO_MS = 120; // as nuvens estufam ao abrir o site, uma depois da outra

// ?data=2026-11-10T12:00:00-03:00 simula outra data (o tempo segue correndo a partir dela).
const simulada = Date.parse(new URLSearchParams(location.search).get("data") ?? "");
const deslocamento = Number.isNaN(simulada) ? 0 : simulada - Date.now();
// ?acelerar=N faz o relógio do site correr N vezes mais rápido (só para gravar a evolução dos dias); ?giro=K multiplica a
// velocidade de giro do sol (só para vídeo).
const _q = new URLSearchParams(location.search);
const ACELERAR = Number(_q.get("acelerar")) || 1, GIRO = Number(_q.get("giro")) || 1, T00 = Date.now();
const agora = () => (Date.now() - T00) * ACELERAR + T00 + deslocamento;

// Quando a transformação em VOCE começa. Antes de ALVO: em ALVO. Depois de ALVO: na primeira visita (logo
// depois de abrir); nas seguintes (marca no localStorage), ou se ele estiver bloqueado, já está pronto.
const lerMarca = () => { try { return localStorage.getItem(CHAVE) === "1"; } catch { return true; } };
const gravarMarca = () => { try { localStorage.setItem(CHAVE, "1"); } catch { /* sem armazenamento: ok */ } };
const lerMarcaSaida = () => { try { return localStorage.getItem(CHAVE_SAIDA) === "1"; } catch { return true; } };
const gravarMarcaSaida = () => { try { localStorage.setItem(CHAVE_SAIDA, "1"); } catch { /* sem armazenamento: ok */ } };
if (new URLSearchParams(location.search).has("reset")) { try { localStorage.removeItem(CHAVE); localStorage.removeItem(CHAVE_SAIDA); } catch { /* ok */ } }
const PRONTA = -Infinity;
const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
// A partir de VOCE_SAI (flores.js) o VOCE não existe mais: quem já passou por ALVO abre direto na forma pronta e as
// palavras se dissolvem uma vez (marca no localStorage); nas visitas seguintes já abre sem palavras.
let inicioTransf = agora() < ALVO ? ALVO : agora() >= VOCE_SAI || reduzido || lerMarca() ? PRONTA : agora() + ESPERA_MS;
let saida = agora() < VOCE_SAI ? 0 : reduzido || lerMarcaSaida() ? 1 : 0; // 0..1: quanto o VOCE já se dissolveu
let saidaT0 = null;
let marcado = inicioTransf === PRONTA;
const FIM_TRANSF = ONDA_MS + 700 + VOO_MS;

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const flo = document.getElementById("flores"); // camada das flores e da grama, por baixo das palavras
const fctx = flo.getContext("2d");
const comFlores = new URLSearchParams(location.search).get("flores") !== "0", comLuzes = new URLSearchParams(location.search).get("luzes") !== "0";
const ceu = document.getElementById("ceu"); // camada das nuvens, por cima do relógio
const cctx = ceu.getContext("2d");
const params = new URLSearchParams(location.search);
const paletaDia = PALETAS[params.get("paleta")] ?? PALETAS.creme;
// Feature flag: nuvens e chuva. Desligadas por enquanto (não combinam com as flores). Para religar, troque
// NUVENS_LIGADAS por true ou abra o site com ?nuvens=1 (?nuvens=0 força desligar). Desligadas, o site também não consulta o tempo.
const NUVENS_LIGADAS = false;
const comNuvens = params.has("nuvens") ? params.get("nuvens") === "1" : NUVENS_LIGADAS;
document.getElementById("credito").hidden = !comNuvens; // o crédito da Open-Meteo só aparece com as nuvens (que usam o tempo)
const comSombra = params.get("sombra") !== "0"; // ?sombra=0 desliga
const comSol = params.get("sol") !== "0"; // ?sol=0 volta ao bloco antigo (para comparar)
// Semente: muda a cada visita (nuvens sorteadas para chover, flores em outro lugar). ?seed=N repete um resultado.
const SEMENTE = params.has("seed") ? Number(params.get("seed")) | 0 : (Math.random() * 2 ** 31) | 0;
const css = getComputedStyle(document.documentElement);
const cor = (n) => css.getPropertyValue(n).trim();
const OURO = cor("--color-accent"); // dourado das palavras da forma (lido uma vez, não por palavra por quadro)

let DPR = 1;           // devicePixelRatio (as letras do disco são desenhadas com setTransform)
const largLetra = new Map(); // largura de cada letra na fonte atual da forma (limpo em montar())
let W = 0, H = 0, RODAPE = 120, fonteForma = 12; // RODAPE: altura medida do relógio (px)
let palavras = [];    // palavras pessoais (vazio se não carregarem: nada de forma)
let final = "";       // palavra final; vem de palavra-final.txt
let forma = [];       // { texto, slot, base, fase, periodo, rank, p }
let rank = [];
let bloco = [];       // [{ x, y }]: posição de cada palavra no bloco, antes da transformação
let geoSol = null;    // o sol (sol.js): disco de palavras + raios de luz; as palavras que não cabem no disco são estrelas
let rotSol = 0;
let camada = null;    // camada do disco (canvas #disco): palavras já assentadas, desenhadas uma vez e giradas por CSS
const discoEl = document.getElementById("disco");
// rotSol: quanto o disco já girou (rad), acumulado: a velocidade cresce enquanto o bloco vira círculo
let nuvens = [];      // layout das nuvens (nuvens.js)
let ultimoFlores = -Infinity, intervaloFlores = 33, dtMedio = 1 / 60; // as flores se movem devagar: redesenhadas a 30 quadros/s (menos, se o aparelho sofrer)
let jardim = [], grama = [], palFlores = null, fDesde = []; // flores: ver flores.js
let t0 = null;        // instante do primeiro quadro (para o intro das nuvens)

// ---------- tempo no Rio (tempo.js): cobertura → quantas nuvens, vento → velocidade, dia/noite → cor ----------
let tempo = lerSimulado(location.search) ?? neutro(agora());
let tempoAplicado = false;
let fatorAtual = 1, fatorAlvo = 1, derivaT = 0, noite = 0; // suavizados nos quadros
function aplicarTempo(d) {
  if (!d) return;
  tempo = d;
  fatorAlvo = fatorVento(d.vento);
  if (!tempoAplicado) { fatorAtual = fatorAlvo; noite = d.dia ? 0 : 1; tempoAplicado = true; }
  const n = nuvensParaCobertura(d.cobertura, nuvens.length);
  nuvens.forEach((nv, i) => (nv.alvoV = i < n ? 1 : 0)); // as n primeiras ficam; as outras murcham
  // chuva: entre as nuvens ativas, chovem as k de menor `rank` (sorteado por visita)
  const k = nuvensComChuva(d.chuva ?? 0, n);
  const ativas = nuvens.filter((nv) => nv.alvoV === 1).sort((a, b) => a.rank - b.rank);
  nuvens.forEach((nv) => (nv.alvoCh = 0));
  ativas.slice(0, k).forEach((nv) => (nv.alvoCh = d.chuva ?? 0));
}
aplicarTempo(tempo);
if (params.has("depurar")) window.__tempo = (d) => aplicarTempo({ ...tempo, ...d });

// Log da Open-Meteo sob demanda: no console do navegador, digite __tempoLog(). Consulta a API na hora (sem cache),
// mostra a resposta crua, o que o site entende dela e o que está usando agora. Não altera o site.
window.__tempoLog = async () => {
  const r = await lerBruto();
  console.group(`%cOpen-Meteo • ${new Date().toLocaleTimeString("pt-BR")} • HTTP ${r.status} • ${r.ms} ms`, "font-weight:bold");
  console.log("URL:", URL_TEMPO);
  if (r.erro) console.warn("Falhou:", r.erro);
  console.log("Resposta crua:", r.json);
  if (r.json?.current) console.table(r.json.current);
  const n = normalizarTempo(r.json);
  console.log("O site entende (cobertura 0..1, vento km/h, dia, chuva 0..1):", n ?? "resposta inválida: o site usa cache ou o tempo neutro");
  console.log("Em uso agora no site:", { ...tempo });
  console.log("Nuvens:", { naTela: nuvens.length, ativas: nuvens.filter((nv) => nv.alvoV === 1).length, chovendo: nuvens.filter((nv) => nv.alvoCh > 0).length, fatorVento: Number(fatorAtual.toFixed(2)) });
  console.groupEnd();
  return r.json;
};
if (params.has("depurar")) console.info("Digite __tempoLog() para ver a resposta da Open-Meteo.");

// ---------- conteúdo pessoal (texto simples em site/assets/*.txt) ----------
// Se os arquivos faltarem ou falharem, não há forma: só ruído e relógio.
const linhas = (txt) => txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

async function carregarPessoais() {
  try {
    const [rp, rf] = await Promise.all([fetch("assets/pessoais.txt", { cache: "no-cache" }), fetch("assets/palavra-final.txt", { cache: "no-cache" })]);
    if (!rp.ok || !rf.ok) return;
    const lista = linhas(await rp.text());
    const palavra = linhas(await rf.text())[0];
    if (palavra && lista.length) {
      final = palavra.toLocaleUpperCase("pt-BR"); // a palavra final é sempre maiúscula
      palavras = ordem(lista.length, SEED_PALAVRAS).map((i) => lista[i]);
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", final);
    }
  } catch {
    /* sem rede ou arquivo ausente: só ruído */
  }
}

const temForma = () => final !== "" && palavras.length > 0;

// ---------- forma (palavra final) ----------
function mascara() {
  const letras = [...final];
  const meio = Math.ceil(letras.length / 2);
  const linhas = W < H && letras.length > 3 ? [letras.slice(0, meio).join(""), letras.slice(meio).join("")] : [final];
  const util = H - RODAPE;
  const area = { w: W * ESCALA_FORMA, h: util * ESCALA_FORMA };
  const off = document.createElement("canvas");
  off.width = W; off.height = H;
  const c = off.getContext("2d", { willReadFrequently: true });
  const familia = cor("--font-body");
  let tam = 200;
  c.font = `900 ${tam}px ${familia}`;
  const largura = Math.max(...linhas.map((l) => c.measureText(l).width));
  tam = Math.min(tam * (area.w / largura), area.h / linhas.length);
  c.font = `900 ${tam}px ${familia}`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.fillStyle = c.strokeStyle = "#000";
  c.lineJoin = "round";
  c.lineWidth = tam * 0.09; // engrossa as letras para caberem mais palavras
  const alturaTotal = tam * 0.82 * linhas.length + tam * 0.18 * (linhas.length - 1);
  let y = (util - alturaTotal) / 2 + tam * 0.82 + tam * 0.1;
  for (const l of linhas) {
    c.fillText(l, W / 2, y);
    c.strokeText(l, W / 2, y);
    y += tam;
  }
  const px = c.getImageData(0, 0, W, H).data;
  const m = new Uint8Array(W * H);
  for (let i = 0; i < m.length; i++) m[i] = px[i * 4 + 3] > 128 ? 1 : 0;
  return m;
}

// Trechos contíguos da máscara na linha y (a palavra ocupa y - h/2 .. y + h/2): [{ x0, x1 }].
function trechos(m, y, h) {
  const linhas = [y - h / 2, y, y + h / 2].map((yy) => Math.floor(yy) * W);
  const trs = [];
  let ini = -1;
  for (let x = 0; x <= W; x++) {
    const ok = x < W && linhas.every((r) => m[r + x]);
    if (ok && ini < 0) ini = x;
    else if (!ok && ini >= 0) { trs.push({ x0: ini, x1: x }); ini = -1; }
  }
  return trs;
}

// Preenche toda a forma, repetindo as palavras em ciclo. Cada trecho de cada linha é justificado
// (palavras curtas fecham as bordas). Devolve [{ i, x, y }].
function preencher(m, f) {
  ctx.font = `${f}px ${cor("--font-body")}`;
  const larguras = palavras.map((p) => ctx.measureText(p).width);
  const folga = f * 0.4;
  const minimo = Math.min(...larguras);
  const slots = [];
  const passo = f * 1.15;
  const pend = [];
  let k = 0;
  const gerar = () => k++ % palavras.length;
  for (let y = passo; y < H - RODAPE; y += passo) {
    for (const { x0, x1 } of trechos(m, y, f * 0.6)) {
      const ini = x0 + folga / 2, L = x1 - x0 - folga; // margem para trechos vizinhos não encostarem
      if (L < minimo) continue;
      for (const it of empacotar(larguras, pend, gerar, L, folga, 12, f * 1.2)) slots.push({ i: it.i, x: ini + it.x, y });
    }
  }
  return slots;
}

// Bloco: as mesmas palavras, na mesma ordem das linhas da forma, em um retângulo quase quadrado.
// Antes de ALVO elas ficam aqui; em ALVO cada uma segue para o seu slot.
function montarBloco(slots) {
  if (!slots.length) return [];
  ctx.font = `${fonteForma}px ${cor("--font-body")}`;
  const larguras = slots.map((s) => ctx.measureText(palavras[s.i]).width);
  const folga = fonteForma * 0.4, passo = fonteForma * 1.15;
  const util = H - RODAPE;
  const area = larguras.reduce((a, w) => a + w + folga, 0) * passo;
  const L = Math.min(W - 24, Math.max(Math.max(...larguras), Math.sqrt(area * 1.1)));
  const pos = linhasBloco(larguras, L, folga);
  const linhas = pos[pos.length - 1].linha + 1;
  const x0 = (W - L) / 2, y0 = (util - (linhas - 1) * passo) / 2;
  return pos.map((p) => ({ x: x0 + p.x, y: y0 + p.linha * passo }));
}

// Maior fonte que ainda usa todas as palavras ao menos uma vez.
function montar() {
  W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
  const dpr = dprEfetivo(devicePixelRatio || 1, W, H); // limite de pixels: telas grandes e Retina pintam menos por quadro
  DPR = dpr; largLetra.clear();
  RODAPE = (document.getElementById("relogio").offsetHeight || 100) + 16;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ceu.width = canvas.width; ceu.height = canvas.height;
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const dprF = Math.min(dpr, 1.5); // formas chapadas e sem texto: 1,5× basta e custa bem menos pixels
  flo.width = Math.round(W * dprF); flo.height = Math.round(H * dprF);
  fctx.setTransform(dprF, 0, 0, dprF, 0, 0);
  ultimoFlores = -Infinity;
  jardim = planejarJardim(W, H, RODAPE, SEMENTE + 11);
  grama = planejarGrama(W, H, SEMENTE + 13);
  palFlores = paletaDeFlores([1, 2, 3, 4, 5].map((i) => cor(`--color-flor-${i}`)), [1, 2, 3, 4, 5].map((i) => cor(`--color-miolo-${i}`)), cor("--color-folha"), cor("--color-bg"));
  fDesde = jardim.map(() => null);

  let slots = [];
  if (temForma()) {
    const m = mascara();
    let lo = 3, hi = FONTE_MAX;
    slots = preencher(m, lo);
    for (let n = 0; n < 9; n++) {
      const mid = (lo + hi) / 2;
      const s = preencher(m, mid);
      if (s.length >= palavras.length) { lo = mid; slots = s; } else hi = mid;
    }
    // fonte menor que a máxima: cabem mais slots e as palavras se repetem mais
    fonteForma = Math.max(Math.min(lo, FONTE_MIN), lo * FATOR_FONTE);
    slots = preencher(m, fonteForma);
    bloco = montarBloco(slots);
  }

  const rnd = (a) => Math.abs((Math.sin(a * 127.1) * 43758.5453) % 1);
  const antigos = forma;
  rank = new Array(slots.length);
  ordem(slots.length, SEED_ENCAIXE).forEach((idx, r) => (rank[idx] = r));
  // as primeiras a entrar são uma cópia de cada palavra única (todas aparecem cedo); essas cópias ficam em negrito até a onda
  const prior = priorizarUnicas(slots.map((s) => palavras[s.i]), rank);
  rank = prior.rank;
  forma = slots.map((s, i) => ({
    texto: palavras[s.i],
    slot: { x: s.x, y: s.y },
    bloco: bloco[i] ?? { x: s.x, y: s.y },
    unica: prior.unicas[i],
    atraso: (s.x / W) * ONDA_MS + rnd(i + 33) * 700,
    dSaida: rnd(i + 111) * 0.5,
    base: { x: rnd(i + 1) * W, y: rnd(i + 77) * (H - RODAPE) },
    fase: rnd(i + 5) * 6.28,
    periodo: 1800 + rnd(i + 9) * 2200,
    p: antigos[i]?.p ?? null,
  }));
  // Sol: o bloco vira um círculo. O disco leva as palavras que surgem primeiro (todas, se couberem); as outras são estrelas.
  ctx.font = `${fonteForma}px ${cor("--font-body")}`;
  forma.forEach((it) => { it.w = ctx.measureText(it.texto).width; it.disco = null; it.cacheado = false; });
  geoSol = null; camada = null;
  if (comSol && forma.length) {
    geoSol = planejarSol(W, H - RODAPE, fonteForma, forma.map((it) => it.w), rank);
    forma.forEach((it, i) => { it.disco = geoSol.membros[i]; });
  }
  montarLuz(geoSol); luzAnt = { ha: -1, ra: -1 };
  const antes = nuvens;
  nuvens = planejarNuvens(W, H);
  const rk = ordem(nuvens.length, SEMENTE + 3);
  nuvens.forEach((nv, i) => { nv.v = antes[i]?.v ?? null; nv.ch = antes[i]?.ch ?? 0; nv.rank = rk[i]; });
  aplicarTempo(tempo);
  nuvens.forEach((nv) => { nv.v ??= nv.alvoV; }); // primeira vez: já nasce no estado certo
}

// ---------- flores (flores.js) ----------
// A fração f cresce de 0 a 1 entre o fim do VOCE e FLORES_FIM; quantasAtivas diz quantos lugares já têm flor. Cada flor vive
// o seu ciclo em tempo real (nasce, abre, solta uma pétala, murcha e renasce no mesmo lugar). Nas primeiras visitas do
// quadro, as flores já ativas entram aos poucos e em fases diferentes do ciclo.
function desenharFlores(n, t, tp, dt) {
  const f = comFlores ? fracaoFlores(n) : 0;
  // aparelho lento (quadros do site acima de ~22 ms): menos redesenhos das flores (o canvas guarda o último) até o resto voltar a ~60 fps
  dtMedio += (dt - dtMedio) * 0.05;
  if (dtMedio > 0.022) intervaloFlores = Math.min(400, intervaloFlores * 1.04 + 1);
  else if (dtMedio < 0.0185) intervaloFlores = Math.max(33, intervaloFlores * 0.98);
  if (t - ultimoFlores < intervaloFlores) return;
  ultimoFlores = t;
  fctx.clearRect(0, 0, W, H);
  if (f <= 0 || !palFlores) return;
  const seg = t / 1000;
  const estados = [];
  jardim.forEach((fl, i) => {
    const cresce = crescimentoDoCaule(fracaoCaules(n), fl.rank, jardim.length); // caules só de 20/12 a 29/12; crescem aos poucos e ficam
    if (cresce <= 0) return;
    // As flores só abrem em 29/12 00h (FLORES_FIM): antes disso são botões fechados na ponta dos caules. Depois, abrem em
    // onda da esquerda para a direita e cada cabeça passa a viver o seu ciclo (abre, solta uma pétala, murcha, renasce).
    const idade = (n - FLORES_FIM - atrasoDeAbrir(fl, W)) / 1000; // s desde que esta flor começou a abrir (< 0: ainda fechada)
    const abre = idade >= 0;
    let est = abre ? ESTADO_FINAL : BOTAO_FECHADO, ciclo = 0;
    if (!reduzido) {
      if (cresce < 0.98 || !abre) fDesde[i] = null; // o ciclo só começa quando o caule terminou e chegou a hora de abrir
      else {
        if (fDesde[i] === null) fDesde[i] = tp < 600 && idade > fl.ciclo * 0.8 ? seg - fl.fase * fl.ciclo : seg - 0.2 * fl.ciclo - idade; // aberta há tempo: qualquer fase; senão, começa a abrir
        const x = (seg - fDesde[i]) / fl.ciclo;
        ciclo = Math.floor(x);
        est = estadoDaFlor(x - ciclo);
      }
    }
    fl.tipo0 ??= fl.tipo;
    fl.tipo = (fl.tipo0 + ciclo) % 3;
    estados.push({ fl, cresce, est, ent: reduzido ? 1 : suave((tp - fl.entra * 1500) / 1500), cor: palFlores.cores[(fl.cor + ciclo) % palFlores.cores.length], sway: reduzido ? 0 : Math.sin(seg * 0.9 + fl.fase * 6.28) });
  });
  for (const { fl, cresce, ent, sway } of estados) desenharCaule(fctx, fl, cresce, ent, sway, palFlores);
  for (const { fl, cresce, est, ent, cor: c, sway } of estados) desenharCabeca(fctx, fl, cresce, est, ent, sway, seg, c, comLuzes && fl.rank < 40, OURO);
  desenharGrama(fctx, grama, H, f, seg, reduzido ? 1 : suave(tp / 2500), palFlores, reduzido);
}

// ---------- quadro ----------
let ultimo = performance.now();

function quadro(t) {
  const dt = Math.min(0.1, (t - ultimo) / 1000);
  ultimo = t;
  const n = agora();
  const feitas = encaixadas(forma.length, geoSol ? curvaDoSol(n) : curva(fracao(n))); // com o sol, o disco fecha em 18/11 13h
  const k = reduzido ? 0 : t / 1000;
  if (n >= VOCE_SAI && saida < 1) { // o VOCE se dissolve (uma vez); depois disso as palavras nem são desenhadas
    saidaT0 ??= t;
    saida = Math.min(1, (t - saidaT0) / SAIDA_MS);
    if (saida >= 1) gravarMarcaSaida();
  }

  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = "middle";

  if (t0 === null) t0 = t;
  const tp = t - t0; // ms desde o primeiro quadro (as nuvens estufam ao abrir)

  // Palavras da forma.
  ctx.font = `${fonteForma}px ${cor("--font-body")}`;
  // Sol: s = quanto o bloco já virou círculo (0 antes de 11/11 08h, 1 em 15/11 00h); o disco gira cada vez mais rápido.
  const sol = fracaoSol(n);
  if (!reduzido) rotSol += dt * velocidadeGiro(sol) * GIRO;
  const saiDoSol = inicioTransf === PRONTA ? 1 : Math.min(1, Math.max(0, (n - inicioTransf) / FIM_TRANSF));
  luz.hidden = saida >= 1 || !geoSol; // sem o VOCE também não há sol: a luz nem existe mais
  if (geoSol && saida < 1) desenharBrilho(geoSol, rotSol, sol, 1 - saiDoSol);
  ctx.textAlign = "center";
  // Palavras do disco já assentadas (no anel, inteiras, sem animação) ficam numa camada que só gira; na onda de 21/11
  // cada palavra sai sozinha, então a camada deixa de ser usada.
  const usaCamada = !!geoSol && !(n >= inicioTransf);
  const novas = [];
  sprNovos = 0;
  // a camada é um canvas HTML (#disco) que o navegador gira (transform), sem redesenhar nada por quadro
  discoEl.hidden = saida >= 1 || !(usaCamada && camada);
  if (!discoEl.hidden) discoEl.style.transform = `rotate(${rotSol}rad)`;
  (saida >= 1 ? [] : forma).forEach((it, i) => {
    const alvo = rank[i] < feitas ? 1 : 0;
    if (it.p === null) it.p = alvo; // primeira vez: não anima o que já estava encaixado
    else it.p += Math.sign(alvo - it.p) * Math.min(Math.abs(alvo - it.p), dt / 1.8);

    if (it.p <= 0 && alvo === 0) return; // ainda não é a vez dela: só surge ao encaixar
    const e = it.p * it.p * (3 - 2 * it.p);
    // transformação em VOCE: cada palavra sai do bloco (ou do disco) para o slot, em onda, a partir de ALVO
    const mm = reduzido ? (n >= inicioTransf ? 1 : 0) : Math.min(1, Math.max(0, (n - inicioTransf - it.atraso) / VOO_MS));
    const ms = mm * mm * (3 - 2 * mm);
    // soltas: vagam pela tela toda; ao entrar, vão para o lugar no bloco
    const fx = it.base.x + Math.sin(k * 0.22 + it.fase) * W * 0.28 + Math.sin(k * 0.61 + it.fase * 2) * 30;
    const fy = it.base.y + Math.cos(k * 0.19 + it.fase * 1.3) * (H - RODAPE) * 0.28 + Math.cos(k * 0.53 + it.fase) * 24;
    const vx = Math.min(W - 10, Math.max(10, fx)), vy = Math.min(H - RODAPE, Math.max(10, fy));
    // origem da transformação: no bloco; no disco do sol, o bloco já virou círculo (m = quanto); as estrelas ficam onde vagam
    let ox = it.bloco.x, oy = it.bloco.y, ang = 0, a = e, curva = 0, fija = false, m = 0;
    if (geoSol) {
      if (it.disco) {
        m = faseDisco(sol, it.disco.r, geoSol.Rd);
        const pd = posicaoDisco(it.disco, geoSol, rotSol);
        ox = (it.bloco.x + it.w / 2) * (1 - m) + pd.x * m - it.w / 2;
        oy = it.bloco.y * (1 - m) + pd.y * m;
        // o texto segue o anel: reto no bloco, dobrado no arco quando chega (m = 1); contínuo, sem pulo ao dar a volta.
        // Na onda de 21/11 ele endireita enquanto voa ao VOCE.
        ang = (ms > 0 ? angulo(anguloDaPalavra(it.disco, rotSol)) : anguloDaPalavra(it.disco, rotSol)) * m * (1 - ms);
        curva = (m / it.disco.r) * (1 - ms);
        fija = it.p >= 1 && m >= 0.9995 && ms === 0; // assentada (a diferença para m = 1 é < 0,3 px)
      } else { ox = vx; oy = vy; a = e * (ALFA_ESTRELA + (1 - ALFA_ESTRELA) * ms); } // estrela: fraca até a onda de 21/11
    }
    const dx = ox * (1 - ms) + it.slot.x * ms, dy = oy * (1 - ms) + it.slot.y * ms;
    const x = vx * (1 - e) + dx * e;
    const sv = saida > 0 ? suave((saida - it.dSaida) / 0.5) : 0; // dissolvendo o VOCE: a palavra sobe e some
    if (sv >= 1) return;
    const y = vy * (1 - e) + dy * e - sv * fonteForma * 3;

    let texto = it.texto;
    if (!reduzido && it.p < 1) {
      const emTransito = it.p > 0.02;
      const ciclo = ((t + it.fase * 900) % it.periodo) / it.periodo;
      if (emTransito || ciclo < 0.7) texto = embaralhar(it.texto, Math.floor(t / (emTransito ? 90 : 160)) * 977 + ((it.fase * 1000) | 0));
    }
    if (fija && usaCamada) { if (it.cacheado) return; if (novas.length < 30) novas.push(it); } // já está na camada; as novas entram nela depois deste quadro
    const neg = it.unica ? 1 - ms : 0; // negrito (contorno) da palavra única: some na onda de 21/11
    ctx.fillStyle = ctx.strokeStyle = OURO; // dourado, como sempre
    ctx.lineJoin = "round";
    ctx.globalAlpha = a * (1 - sv); // surge em fade enquanto vai para o lugar
    if (it.w * it.w * curva > 2.8) { // dobra visível (flecha do arco > 0,35 px)
      const sp = ms === 0 && texto === it.texto ? spriteDaPalavra(it, m) : null; // palavra pronta: um drawImage em vez de letra a letra
      if (sp) {
        const co = Math.cos(ang) * DPR, si = Math.sin(ang) * DPR;
        ctx.setTransform(co, si, -si, co, (x + it.w / 2) * DPR, y * DPR);
        ctx.drawImage(sp.cv, -sp.ox, -sp.oy, sp.w, sp.h);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      } else desenharNoArco(ctx, texto, x + it.w / 2, y, ang, curva, 0, 0, neg);
    }
    else if (ang) { ctx.save(); ctx.translate(x + it.w / 2, y); ctx.rotate(ang); ctx.fillText(texto, 0, 0); if (neg > 0.02) { ctx.lineWidth = fonteForma * NEGRITO * neg; ctx.strokeText(texto, 0, 0); } ctx.restore(); }
    else { ctx.fillText(texto, x + it.w / 2, y); if (neg > 0.02) { ctx.lineWidth = fonteForma * NEGRITO * neg; ctx.strokeText(texto, x + it.w / 2, y); } }
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
  if (novas.length) acrescentarNaCamada(novas);

  desenharFlores(n, t, tp, dt);
  desenharCeu(t, tp, dt);
  if (!marcado && temForma() && n > inicioTransf + FIM_TRANSF) { gravarMarca(); marcado = true; }
  relogio(n);
  requestAnimationFrame(quadro);
}

const suave = (v) => { const p = Math.min(1, Math.max(0, v)); return p * p * (3 - 2 * p); };

// Palavra dobrada no arco do anel (curva = 1/r), letra por letra, em `c`: centro (cx, cy), ângulo `ang` da tangente,
// origem deslocada de (ox, oy) px. Usa setTransform (sem save/restore por letra); cada letra é centralizada.
const avancoDe = (ch) => { let w = largLetra.get(ch); if (w === undefined) { w = ctx.measureText(ch).width; largLetra.set(ch, w); } return w; };

// Palavra em trânsito (dobrada, mas ainda não assentada): desenhada uma vez num sprite com a curva do momento e só
// girada/colocada a cada quadro (um drawImage em vez de uma chamada de texto por letra). A curva muda devagar (dias), por
// isso o sprite só é refeito quando a fase `m` anda STEP_SPRITE; no máximo ORC_SPRITES refeitos por quadro.
const STEP_SPRITE = 0.04, ORC_SPRITES = 40;
let sprNovos = 0;
function spriteDaPalavra(it, m) {
  const q = Math.round(m / STEP_SPRITE);
  let sp = it.spr;
  if (sp && sp.q === q) return sp;
  if (sprNovos >= ORC_SPRITES) return sp ?? null;
  sprNovos++;
  const r = it.disco.r, letras = [...it.texto];
  const pos = letrasNoArco(letras.map(avancoDe), (q * STEP_SPRITE) / r);
  if (!sp) {
    const sagMax = (it.w * it.w) / (8 * r) + 2;
    const w = Math.ceil(it.w + fonteForma * 0.9), h = Math.ceil(fonteForma * 1.3 + sagMax); // folga mínima: o custo do drawImage cresce com a área
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(w * DPR); cv.height = Math.ceil(h * DPR);
    sp = it.spr = { cv, c: cv.getContext("2d"), w, h, ox: w / 2, oy: fonteForma * 0.65, q: -1 };
  }
  const c = sp.c;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, sp.cv.width, sp.cv.height);
  c.font = ctx.font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = c.strokeStyle = OURO; c.lineJoin = "round"; c.lineWidth = fonteForma * NEGRITO;
  for (let i = 0; i < letras.length; i++) {
    const { lx, ly, a } = pos[i], ca = Math.cos(a) * DPR, sa = Math.sin(a) * DPR;
    c.setTransform(ca, sa, -sa, ca, (sp.ox + lx) * DPR, (sp.oy + ly) * DPR);
    c.fillText(letras[i], 0, 0);
    if (it.unica) c.strokeText(letras[i], 0, 0);
  }
  sp.q = q;
  return sp;
}

function desenharNoArco(c, texto, cx, cy, ang, curva, ox, oy, neg = 0) {
  const letras = [...texto];
  const av = letras.map(avancoDe);
  const pos = letrasNoArco(av, curva);
  const co = Math.cos(ang), si = Math.sin(ang);
  if (neg > 0.02) { c.strokeStyle = OURO; c.lineJoin = "round"; c.lineWidth = fonteForma * NEGRITO * neg; }
  for (let i = 0; i < letras.length; i++) {
    const { lx, ly, a } = pos[i];
    const th = ang + a, ct = Math.cos(th) * DPR, st = Math.sin(th) * DPR;
    c.setTransform(ct, st, -st, ct, (ox + cx + co * lx - si * ly) * DPR, (oy + cy + si * lx + co * ly) * DPR);
    c.fillText(letras[i], 0, 0);
    if (neg > 0.02) c.strokeText(letras[i], 0, 0);
  }
  c.setTransform(DPR, 0, 0, DPR, ox * DPR, oy * DPR);
}

// Camada do disco: o canvas #disco guarda as palavras assentadas (em rotação 0, centro do disco no meio) e é girado por CSS.
// Cada palavra é desenhada nela uma única vez, quando assenta; a camada só é recriada em montar() (redimensionamento).
function acrescentarNaCamada(novas) {
  const meia = Math.ceil(geoSol.Rd + fonteForma);
  if (!camada || camada.meia !== meia) {
    discoEl.width = discoEl.height = Math.ceil(2 * meia * DPR);
    discoEl.style.cssText = `left:${geoSol.cx - meia}px;top:${geoSol.cy - meia}px;width:${2 * meia}px;height:${2 * meia}px`;
    camada = { cv: discoEl, c: discoEl.getContext("2d"), meia };
    forma.forEach((it) => { it.cacheado = false; });
  }
  const c = camada.c;
  c.setTransform(DPR, 0, 0, DPR, meia * DPR, meia * DPR);
  c.font = ctx.font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = OURO;
  for (const it of novas) {
    const d = it.disco;
    desenharNoArco(c, it.texto, d.r * Math.cos(d.th), d.r * Math.sin(d.th), anguloDaPalavra(d, 0), 1 / d.r, meia, meia, it.unica ? 1 : 0);
    it.cacheado = true; it.spr = null;
  }
}

// Luz do sol, por baixo das palavras (como no CodePen: disco com brilho e raios em gradiente, aqui dourados). Fica em
// elementos HTML (#luz), não no canvas: o halo, o núcleo e os raios são gradientes CSS que o navegador desenha uma vez e a
// GPU compõe; o giro é só um `transform: rotate` no contêiner dos raios. Antes, esses gradientes grandes eram recriados e
// preenchidos no canvas a cada quadro, o custo mais pesado em telas grandes.
const luz = document.getElementById("luz");
const luzHalo = luz.querySelector(".halo"), luzNucleo = luz.querySelector(".nucleo"), luzRaios = luz.querySelector(".raios");
const caixa = (el, cx, cy, r) => { el.style.cssText = `left:${cx - r}px;top:${cy - r}px;width:${2 * r}px;height:${2 * r}px`; };
function montarLuz(g) {
  luz.hidden = !g;
  luzRaios.textContent = "";
  if (!g) return;
  caixa(luzHalo, g.cx, g.cy, g.Rd * 1.7);
  caixa(luzNucleo, g.cx, g.cy, g.rMin * 1.2);
  luzRaios.style.cssText = `left:${g.cx}px;top:${g.cy}px`;
  for (const rg of g.raios) {
    const d = document.createElement("i");
    d.style.cssText = `left:${rg.r0}px;top:${-rg.larg / 2}px;width:${rg.rFim - rg.r0}px;height:${rg.larg}px;transform:rotate(${rg.ang}rad);transform-origin:${-rg.r0}px 50%`;
    luzRaios.append(d);
  }
}
let luzAnt = { ha: -1, ra: -1 };
// `sol` = progresso 0..1 (o halo cresce nos primeiros 15%; os raios surgem entre 20% e 80%); `vivo` = 1 → 0 na onda de 21/11.
function desenharBrilho(g, rot, sol, vivo) {
  const ha = Math.min(1, sol / 0.15) * vivo, ra = suave((sol - 0.2) / 0.6) * vivo; // o halo já aparece nas primeiras horas; os raios, no 1º dia
  if (Math.abs(ha - luzAnt.ha) > 0.002) { luzHalo.style.opacity = luzNucleo.style.opacity = ha > 0.004 ? ha : 0; luzAnt.ha = ha; }
  if (Math.abs(ra - luzAnt.ra) > 0.002) { luzRaios.style.setProperty("--ra", ra > 0.004 ? ra : 0); luzAnt.ra = ra; }
  luzRaios.style.transform = `rotate(${rot}rad)`;
}

// ---------- nuvens (camada #ceu, por cima de tudo, inclusive do relógio) ----------
function desenharCeu(t, tp, dt) {
  cctx.clearRect(0, 0, W, H);
  if (!comNuvens) return;
  // vento: a velocidade segue o fator suavemente; a deriva é acumulada (nada pula quando o vento muda)
  fatorAtual += (fatorAlvo - fatorAtual) * Math.min(1, dt / 2);
  derivaT += reduzido ? 0 : dt * fatorAtual;
  // dia/noite: a cor muda aos poucos
  noite += ((tempo.dia ? 0 : 1) - noite) * Math.min(1, dt / 3);
  const paleta = noite < 0.002 ? paletaDia : misturar(paletaDia, PALETAS.noite, noite);
  const bob = reduzido ? 0 : 1;
  cctx.textAlign = "center";
  cctx.textBaseline = "middle";
  // Calcula estado e posição de todas as nuvens; as sombras são desenhadas primeiro, para ficarem por baixo
  // de qualquer nuvem (a sombra de uma nuvem nunca cai por cima de outra).
  const vivas = [];
  nuvens.forEach((nv, c) => {
    // nuvens entram estufando e saem murchando quando a cobertura muda (direto, com movimento reduzido)
    nv.v = reduzido ? nv.alvoV : nv.v + Math.sign(nv.alvoV - nv.v) * Math.min(Math.abs(nv.alvoV - nv.v), dt / 1.5);
    const uIntro = reduzido ? 1 : Math.min(1, Math.max(0, (tp - c * PUFF_ATRASO_MS) / PUFF_MS)); // estufam ao abrir, uma depois da outra
    const u = uIntro * nv.v;
    const pos = posicao(nv, derivaT, reduzido ? 0 : t / 1000, bob);
    if (u <= 0) return;
    vivas.push({ nv, c, u, ...pos });
  });
  if (comSombra) for (const { nv, cx, cy, u } of vivas) desenharSombra(cctx, nv, cx, cy, paleta, 0.9 * Math.min(1, u * 2));
  // chuva: depois do intro, com rampa; atrás do corpo das nuvens (que são desenhadas em seguida)
  const rampaChuva = reduzido ? 0 : suave((tp - 2500) / 2000);
  const incl = Math.min(0.25, Math.max(0.02, ((fatorAtual - 0.5) / 2) * 0.25));
  for (const { nv, u, cx, cy } of vivas) {
    const alvo = nv.alvoCh * rampaChuva;
    nv.ch += (alvo - nv.ch) * Math.min(1, dt / 2);
    if (nv.ch < 0.005) { nv.ch = alvo === 0 ? 0 : nv.ch; continue; }
    desenharChuva(cctx, nv, cx, cy, t / 1000, nv.ch, paleta, incl, Math.min(1, u * 1.5));
  }
  for (const { nv, u, cx, cy } of vivas) desenharNuvem(cctx, nv, cx, cy, u, paleta, 0.95);
  cctx.globalAlpha = 1;
}

// ---------- relógio ----------
const nos = [];
function relogio(n) {
  const antes = n < ALVO;
  document.getElementById("rotulo").textContent = antes ? "Falta(m)" : "Juntos há";
  const el = document.getElementById("clock");
  if (!nos.length) {
    ["dias", "horas", "min", "seg"].forEach((r) => {
      const u = document.createElement("div");
      u.className = "unit";
      const v = document.createElement("span"); v.className = "value";
      const l = document.createElement("span"); l.className = "label"; l.textContent = r;
      u.append(v, l);
      el.append(u);
      nos.push(v);
    });
  }
  partes(antes ? ALVO - n : n - JUNTOS_DESDE).forEach((v, i) => (nos[i].textContent = String(v).padStart(2, "0")));
}

let redim;
addEventListener("resize", () => { clearTimeout(redim); redim = setTimeout(montar, 150); });
// O tempo atrasa no máximo 1,5 s o começo; se vier depois, as nuvens ajustam sozinhas.
const simulado = lerSimulado(location.search) !== null;
const pTempo = simulado || !comNuvens ? Promise.resolve() : carregarTempo(Date.now()).then(aplicarTempo);
const atraso = (ms) => new Promise((ok) => setTimeout(ok, ms));
Promise.all([carregarPessoais(), document.fonts?.load(`1em ${cor("--font-display")}`).catch(() => {}), document.fonts?.ready, Promise.race([pTempo, atraso(1500)])]).then(() => { montar(); requestAnimationFrame(quadro); });
// Atualiza a cada 15 min e ao voltar para a aba.
if (!simulado && comNuvens) {
  let ultimaBusca = Date.now();
  const atualizar = () => { ultimaBusca = Date.now(); buscarTempo(ultimaBusca).then(aplicarTempo); };
  setInterval(atualizar, ATUALIZAR_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ultimaBusca > ATUALIZAR_MS) atualizar(); });
}
