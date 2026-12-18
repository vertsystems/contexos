// Ponto de partida por ramo (scripts/direcao.js e templates/design/dados/). Rodar com
// `node --test testes/*.test.js`.
//
// A base veio do ui-ux-pro-max, traduzida. O que se prova: os dados estão inteiros (contagem,
// hex válido), a busca em português acha o ramo certo, e nada sai daqui sem passar pelo filtro
// anti-genérico: roxo de IA marcado, fonte de reflexo nunca sugerida, "sem gradiente" não lido
// como gradiente.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { spawnSync } = require("child_process");
const { direcao, alertaCor, sinais, contraste } = require("../scripts/direcao.js");
const { FONTES_REFLEXO } = require("../scripts/generico.js");

const RAIZ = path.resolve(__dirname, "..");
const dados = (n) => require(path.join(RAIZ, "templates", "design", "dados", `${n}.json`));

test("dados inteiros: contagem de cada base, paleta com 16 hex válidos, fonte declarada", () => {
  const contagem = { segmentos: 194, estilos: 89, tipografia: 74, landing: 34, ux: 141, graficos: 25 };
  for (const [n, total] of Object.entries(contagem)) {
    const d = dados(n);
    assert.equal(d.itens.length, total, n);
    assert.match(d.fonte, /ui-ux-pro-max.*MIT/, `${n} sem atribuição`);
  }
  for (const s of dados("segmentos").itens) {
    assert.equal(Object.keys(s.paleta).length, 16, s.id);
    // a base traz hex e, em poucas cores de borda, rgba(); as duas formas valem
    for (const [k, v] of Object.entries(s.paleta)) assert.match(v, /^(#[0-9A-Fa-f]{6}|rgba?\([\d.,\s]+\))$/, `${s.id}.${k}`);
    assert.ok(s.nome && s.palavras.length >= 6, `${s.id} sem nome ou palavras em português`);
  }
});

test("busca em português acha o ramo", () => {
  assert.equal(direcao("padaria artesanal").segmento.nome, "Padaria e cafeteria");
  assert.equal(direcao("dentista").segmento.nome, "Consultório odontológico");
  assert.equal(direcao("escritório de advocacia").segmento.id, "legal-services");
  assert.equal(direcao("xyzzy qwerty"), null);
});

test("filtro de cor: roxo de IA, violeta e creme marcados; azul comum passa", () => {
  assert.equal(alertaCor("#7C3AED"), "roxo-ia");
  assert.equal(alertaCor("#6366f1"), "roxo-ia");
  assert.equal(alertaCor("#8A2BE2"), "violeta");
  assert.equal(alertaCor("#F5EBDD"), "fundo-creme");
  assert.equal(alertaCor("#2563EB"), null);
  assert.equal(contraste("#000000", "#FFFFFF"), 21);
  const saas = direcao("saas");
  assert.ok(saas.paleta.ia, "a paleta índigo do SaaS tem que sair marcada como cara de IA");
});

test("filtro de estilo lê negação: 'sem gradiente' não é gradiente", () => {
  assert.deepEqual(sinais("Flat, no gradients, no shadows"), []);
  assert.deepEqual(sinais("evitar brilho e vidro"), []);
  assert.ok(sinais("Glassmorphism, backdrop-filter: blur(12px)").includes("vidro"));
  assert.ok(sinais("neon glow on hover").includes("brilho"));
});

test("fonte de reflexo nunca sai como sugestão", () => {
  for (const q of ["padaria", "dentista", "saas", "academia", "salão de beleza", "advogado", "pet shop", "imobiliária"]) {
    const d = direcao(q);
    for (const t of d.tipografia.pares) {
      assert.ok(!FONTES_REFLEXO.includes(t.titulo.toLowerCase()), `${q}: ${t.titulo}`);
      assert.ok(!FONTES_REFLEXO.includes(t.texto.toLowerCase()), `${q}: ${t.texto}`);
    }
  }
});

test("linha de comando: direção completa, busca por base, e erro claro", () => {
  const cli = (...a) => spawnSync(process.execPath, [path.join(RAIZ, "scripts", "direcao.js"), ...a], { encoding: "utf8" });
  const d = cli("padaria");
  assert.equal(d.status, 0);
  assert.match(d.stdout, /Ramo mais próximo: Padaria e cafeteria/);
  assert.match(d.stdout, /contraste texto sobre fundo/);
  const ux = cli("formulário erro", "--em", "ux", "--n", "3");
  assert.equal(ux.status, 0);
  assert.match(ux.stdout, /3 resultado\(s\) em ux/);
  const nada = cli("xyzzy qwerty");
  assert.equal(nada.status, 1);
  assert.equal(cli("padaria", "--em", "cor").status, 1);
});
