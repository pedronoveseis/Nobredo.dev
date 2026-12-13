import test from "node:test";
import assert from "node:assert/strict";
import { VOCE_SAI, FLORES_INICIO, FLORES_FIM, fracaoFlores, fracaoCaules, CAULES_INICIO, crescimentoDoCaule, NASCE_ATE, DURACAO_CAULE, BOTAO_FECHADO, ABRE_ONDA_MS, ABRE_ESPALHA_MS, atrasoDeAbrir, estadoDaFlor, planejarJardim, planejarGrama, pontosDoCaule, paletaDeFlores, misturaHex } from "../site/assets/flores.js";

test("datas: o VOCE sai antes das flores, e a tela cheia é em 29/12 00h (-03:00)", () => {
  assert.ok(VOCE_SAI < FLORES_INICIO && FLORES_INICIO < FLORES_FIM);
  assert.equal(FLORES_FIM, Date.parse("2026-12-29T00:00:00-03:00"));
});

test("fracaoCaules: nenhum caule antes de 20/12, todos prontos em 29/12 00h", () => {
  assert.equal(CAULES_INICIO, Date.parse("2026-12-20T00:00:00-03:00"));
  assert.equal(fracaoCaules(CAULES_INICIO - 1), 0);
  assert.equal(fracaoCaules(FLORES_FIM), 1);
  assert.ok(fracaoCaules(Date.parse("2026-12-24T12:00:00-03:00")) > 0.4 && fracaoCaules(Date.parse("2026-12-24T12:00:00-03:00")) < 0.6);
});

test("fracaoFlores: 0 antes, 1 em 29/12, cresce sem parar", () => {
  assert.equal(fracaoFlores(FLORES_INICIO - 1), 0);
  assert.equal(fracaoFlores(FLORES_FIM), 1);
  assert.equal(fracaoFlores(FLORES_FIM + 1e9), 1);
  let ant = 0;
  for (let k = 0; k <= 100; k++) { const f = fracaoFlores(FLORES_INICIO + ((FLORES_FIM - FLORES_INICIO) * k) / 100); assert.ok(f >= ant); ant = f; }
});

test("crescimentoDoCaule: 0 no começo, 1 antes de 29/12, só sobe e devagar (dias), cada caule na sua hora", () => {
  assert.ok(NASCE_ATE + DURACAO_CAULE <= 1); // o último caule termina em f = 1 (29/12 00h)
  for (const rank of [0, 40, 99]) {
    assert.equal(crescimentoDoCaule(0, rank, 100) === 0 || rank === 0, true);
    assert.equal(crescimentoDoCaule(1, rank, 100), 1);
    let ant = 0;
    for (let k = 0; k <= 400; k++) { const c = crescimentoDoCaule(k / 400, rank, 100); assert.ok(c >= ant && c <= 1); ant = c; }
  }
  // de um dia para o outro (1/17 do caminho) a mudança é pequena para todos os caules
  for (let rank = 0; rank < 100; rank += 7) for (let k = 0; k < 16; k++) assert.ok(crescimentoDoCaule((k + 1) / 17, rank, 100) - crescimentoDoCaule(k / 17, rank, 100) < 0.6);
  // quantos caules já brotaram sobe de pouco a pouco
  const brotados = (f) => Array.from({ length: 100 }, (_, r) => crescimentoDoCaule(f, r, 100)).filter((c) => c > 0).length;
  assert.ok(brotados(0.04) <= 8);
  assert.ok(brotados(0.5) > 40 && brotados(0.5) < 70);
  assert.equal(brotados(0.99), 100);
});

test("abrir: botões fechados até 29/12 00h e depois uma onda da esquerda para a direita", () => {
  assert.equal(BOTAO_FECHADO.abertura, 0);
  const W = 1000, esq = { x: 0, fase: 0 }, dir = { x: 1000, fase: 0.99 };
  assert.equal(atrasoDeAbrir(esq, W), 0);
  assert.ok(atrasoDeAbrir(dir, W) > atrasoDeAbrir(esq, W) && atrasoDeAbrir(dir, W) <= ABRE_ONDA_MS + ABRE_ESPALHA_MS);
  assert.ok(atrasoDeAbrir({ x: 300, fase: 0.5 }, W) < atrasoDeAbrir({ x: 700, fase: 0.5 }, W));
});

test("estadoDaFlor: botão surge, abre, solta a pétala, murcha; tudo em 0..1", () => {
  const a = estadoDaFlor(0), b = estadoDaFlor(0.4), c = estadoDaFlor(0.7), d = estadoDaFlor(0.99);
  assert.deepEqual([a.botao, a.abertura, a.murcha], [0, 0, 0]);
  assert.equal(b.botao, 1); assert.equal(b.abertura, 1); assert.equal(b.murcha, 0);
  assert.ok(c.solta > 0 && c.solta < 1);
  assert.equal(d.murcha, 1);
  for (let k = 0; k <= 100; k++) for (const v of Object.values(estadoDaFlor(k / 100))) assert.ok(v >= 0 && v <= 1);
});

test("planejarJardim: determinístico, flores dentro da tela, sem encostar, ranks distintos, ordenadas de cima para baixo", () => {
  for (const [W, H] of [[1440, 900], [390, 844]]) {
    const j = planejarJardim(W, H, 110, 3), k = planejarJardim(W, H, 110, 3);
    assert.deepEqual(j, k);
    assert.ok(j.length >= 30 && j.length <= 140, `${W}x${H}: ${j.length}`);
    assert.ok(j.every((f) => f.x >= 0 && f.x <= W && f.y >= 0 && f.y <= H && f.ry > H));
    assert.equal(new Set(j.map((f) => f.rank)).size, j.length);
    for (let i = 1; i < j.length; i++) assert.ok(j[i].y >= j[i - 1].y);
    for (let a = 0; a < j.length; a++) for (let b = a + 1; b < j.length; b++) assert.ok(Math.hypot(j[a].x - j[b].x, j[a].y - j[b].y) >= ((j[a].tam + j[b].tam) / 2) * 0.78 - 1e-6);
  }
  assert.notDeepEqual(planejarJardim(800, 600, 100, 1), planejarJardim(800, 600, 100, 2));
});

test("planejarJardim: as flores cobrem a tela (cada quarto da tela tem flores)", () => {
  const W = 1440, H = 900, j = planejarJardim(W, H, 110, 5);
  for (const [x0, y0] of [[0, 0], [W / 2, 0], [0, H / 2], [W / 2, H / 2]]) assert.ok(j.filter((f) => f.x >= x0 && f.x < x0 + W / 2 && f.y >= y0 && f.y < y0 + H / 2).length >= 5);
});

test("pontosDoCaule: começa na raiz, termina na cabeça (balanço só mexe na ponta) e respeita a fração", () => {
  const fl = { x: 200, y: 100, rx: 180, ry: 700, curva: 0.4 };
  const cheio = pontosDoCaule(fl, 1, 0).pts;
  assert.deepEqual([cheio[0].x, cheio[0].y], [180, 700]);
  assert.ok(Math.abs(cheio.at(-1).x - 200) < 1e-9 && Math.abs(cheio.at(-1).y - 100) < 1e-9);
  const meio = pontosDoCaule(fl, 0.5, 0).pts;
  assert.ok(meio.at(-1).y > 100 && meio.at(-1).y < 700);
  assert.ok(pontosDoCaule(fl, 1, 1).pts.at(-1).x > 200);
  assert.equal(pontosDoCaule(fl, 0, 0).pts.length, 11);
});

test("planejarGrama: determinística, na largura da tela, e as lâminas brotam até 85% do caminho", () => {
  const g = planejarGrama(1000, 800, 5);
  assert.deepEqual(g, planejarGrama(1000, 800, 5));
  assert.ok(g.length >= 40 && g.every((b) => b.x >= -30 && b.x <= 1030 && b.h > 0 && b.thr >= 0 && b.thr < 0.85));
});

test("cores: mistura, e a paleta é chapada (só cores hex, sem gradiente)", () => {
  assert.equal(misturaHex("#000000", "#ffffff", 0.5), "#808080");
  const p = paletaDeFlores(["#e8b83f"], ["#efdeb3"], "#689c8e", "#5d5048");
  const hexOk = /^#[0-9a-f]{6}$/;
  assert.ok([p.cores[0].petala, p.cores[0].sombra, p.cores[0].miolo, p.folha, p.folhaEscura, p.folhaClara].every((c) => hexOk.test(c)));
});
