// Cara de IA no código (verificar.js generico) e checagem no navegador
// (ver-pagina.js). Rodar com `node --test testes/*.test.js`.
//
// Duas páginas de exemplo em testes/fixtures/: a "de IA" junta os sinais
// clássicos de propósito, e todos têm que aparecer; a "limpa" é uma página
// feita com cuidado, e nenhum pode aparecer. Alarme falso é defeito também:
// detector que grita à toa ensina a ignorar o detector.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { analisarHtml, aceitas } = require("../scripts/generico.js");
const { acharNavegador } = require("../scripts/impressao.js");

const RAIZ = path.resolve(__dirname, "..");
const ler = (f) => fs.readFileSync(path.join(__dirname, "fixtures", f), "utf8");
const ids = (html) => new Set(analisarHtml(html).map((a) => a.id));
const pagina = (css, corpo = "<h1>Título</h1>") =>
  `<!doctype html><html><head><style>${css}</style></head><body>${corpo}</body></html>`;

test("página de IA: todos os sinais montados aparecem", () => {
  const achados = ids(ler("pagina-ia.html"));
  for (const id of ["texto-gradiente", "roxo-ia", "gradiente-saturado", "brilho", "sombra-dura", "fundo-creme", "faixa-lateral",
    "borda-e-sombra", "fonte-reflexo", "olho-caixa-alta", "numeracao-secao", "titulo-quebra-italico", "tracking-extremo",
    "cards-iguais", "tudo-centralizado", "icone-em-caixinha", "transition-all", "scale-zero", "sem-reduced-motion",
    "revelar-ao-rolar", "hover-sem-mouse", "hover-mexe-layout", "quique", "animacao-infinita", "altura-100vh",
    "emoji-icone", "lorem", "ponto-medio", "cta-vazio", "prova-redonda", "envio-desabilitado"])
    assert.ok(achados.has(id), `faltou: ${id}`);
});

test("página limpa: nenhum sinal, nenhum alarme falso", () => {
  assert.deepEqual(analisarHtml(ler("pagina-limpa.html")), []);
});

test("sinais que a página de IA não monta, um por um", () => {
  const casos = [
    ["vidro", pagina(".a,.b,.c{backdrop-filter: blur(12px)}")],
    ["preto-puro", pagina("body{background:#000}")],
    ["violeta", pagina(".x{color:#6a3fd1}")],
    ["grao", `${pagina("")}<svg><filter><feTurbulence/></filter></svg>`],
    ["fundo-grade", pagina(".f{background: repeating-linear-gradient(45deg,#eee 0 2px,transparent 2px 8px)}")],
    ["justificado", pagina("p{text-align: justify}")],
    ["reduced-motion-zera", pagina(".a{transition: transform .2s}@media (prefers-reduced-motion: reduce){*{animation-duration:0.01ms !important;transition-duration:0.01ms !important}}")],
    ["card-em-card", pagina(".c{border:1px solid #ddd;border-radius:12px;padding:16px}", '<div class="c"><div class="c">x</div></div>')],
    ["espacamento-monotono", pagina(".a{padding:16px;margin:16px;gap:16px}.b{padding:16px;margin:16px}.c{padding:16px 16px;margin:16px;gap:16px}.d{padding:16px}")],
    ["numero-zero-esquerda", pagina("", "<div><span>01</span><h3>A</h3></div><div><span>02</span><h3>B</h3></div><div><span>03</span><h3>C</h3></div>")],
    ["ilustracao-improvisada", pagina("", `<svg width="320" height="240">${'<rect fill="#a1"/><circle fill="#b2"/><rect fill="#c3"/><ellipse fill="#a1"/>'.repeat(2)}</svg>`)],
  ];
  for (const [id, html] of casos) assert.ok(ids(html).has(id), `faltou: ${id}`);
});

test("o que parece sinal mas não é: não acusa", () => {
  // hover que DESLIGA movimento, dentro do bloco de redução
  assert.ok(!ids(pagina(".a{transition: transform .2s}@media (prefers-reduced-motion: reduce){.a:hover{transform:none}}")).has("hover-sem-mouse"));
  // hover com movimento dentro de (hover: hover)
  assert.ok(!ids(pagina("@media (hover: hover) and (pointer: fine){.a:hover{transform:translateY(-1px)}}")).has("hover-sem-mouse"));
  // 100vh só na impressão
  assert.ok(!ids(pagina("@media print{.p{height:100vh}}")).has("altura-100vh"));
  // botão com borda e raio não é "card dentro de card"
  assert.ok(!ids(pagina(".c{border:1px solid #ddd;border-radius:12px;padding:16px}.b{border:1px solid #333;border-radius:8px}", '<div class="c"><a class="b" href="/x">Pedir</a></div>')).has("card-em-card"));
  // ✓ e → são marcação, não emoji de ícone
  assert.ok(!ids(pagina("", "<ul><li>✓ Entrega no dia</li><li>→ Retirada na loja</li></ul>")).has("emoji-icone"));
  // passo numerado sem zero à esquerda é ordem de verdade
  assert.ok(!ids(pagina("", "<ol><li><h3>Pedir</h3></li><li><h3>Pagar</h3></li><li><h3>Retirar</h3></li></ol>")).has("numero-zero-esquerda"));
});

test("escolha da marca se registra no arquivo e vira 'aceito'", () => {
  const html = `<!-- contexos:generico-ok fonte-reflexo, fundo-creme: Montserrat e creme são do manual da marca -->${pagina('body{font-family:"Montserrat";background:#F5EEDC}')}`;
  const ok = aceitas(html);
  assert.equal(ok.get("fonte-reflexo"), "Montserrat e creme são do manual da marca");
  assert.ok(ok.has("fundo-creme"));
  const r = spawnSync(process.execPath, [path.join(RAIZ, "scripts", "verificar.js"), "generico", path.join(__dirname, "fixtures", "pagina-ia.html")], { encoding: "utf8" });
  assert.equal(r.status, 1, "página de IA reprova no comando");
  const l = spawnSync(process.execPath, [path.join(RAIZ, "scripts", "verificar.js"), "generico", path.join(__dirname, "fixtures", "pagina-limpa.html")], { encoding: "utf8" });
  assert.equal(l.status, 0, l.stdout);
});

// ── navegador ──
const chrome = acharNavegador();

test("navegador: acusa rolagem lateral, imagem quebrada, bloco invisível e botão abaixo da dobra", { skip: !chrome && "sem Chrome nesta máquina" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-ver-"));
  const arq = path.join(dir, "defeitos.html");
  fs.writeFileSync(arq, `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>t</title>
<style>body{margin:0;font-family:Georgia,serif}.heroi{min-height:100vh}.faixa{width:600px;height:40px;background:#c33}.revela{opacity:0}.cta{background:#1d4d3a;color:#fff;display:inline-block;min-height:48px}</style></head>
<body><section class="heroi"><h1>Padaria</h1><div class="faixa"></div></section>
<section><a class="cta" href="https://wa.me/5511999999999">Pedir no WhatsApp</a><p class="revela">Nunca aparece porque ninguém liga a classe.</p><img src="nao-existe.jpg" alt="x"></section></body></html>`);
  const r = spawnSync(process.execPath, [path.join(RAIZ, "scripts", "ver-pagina.js"), arq, "--larguras", "390", "--saida", dir], { encoding: "utf8", timeout: 90000 });
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /rola pro lado: a página tem 6\d\dpx numa tela de 390px/);
  assert.match(r.stdout, /imagem quebrada: nao-existe\.jpg/);
  assert.match(r.stdout, /invisível depois de rolar.*p\.revela/);
  assert.match(r.stdout, /abaixo da primeira tela do celular \(844px\)/);
});

test("navegador: página sem defeito passa, e a primeira foto é a primeira tela", { skip: !chrome && "sem Chrome nesta máquina" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-ver-"));
  const arq = path.join(dir, "ok.html");
  fs.writeFileSync(arq, `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>t</title>
<style>body{margin:0;font-family:Georgia,serif;font-size:17px}.heroi{min-height:100svh;padding:24px}.cta{display:inline-flex;align-items:center;min-height:48px;padding:0 20px;background:#1d4d3a;color:#fff}</style></head>
<body><header class="heroi"><h1>Padaria Exemplo</h1><p>Pão de fermentação natural, assado às seis da manhã.</p><a class="cta" href="https://wa.me/5511999999999">Encomendar pelo WhatsApp</a></header><section><p>Segunda a sábado, das 6h às 19h, na Rua Sete de Setembro.</p></section></body></html>`);
  const r = spawnSync(process.execPath, [path.join(RAIZ, "scripts", "ver-pagina.js"), arq, "--saida", dir], { encoding: "utf8", timeout: 90000 });
  const fotos = fs.readdirSync(dir).filter((f) => f.endsWith(".png"));
  const dims = (f) => { const b = fs.readFileSync(path.join(dir, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  const primeira = fotos.find((f) => /-390-01-primeira-tela/.test(f));
  const tamanho = primeira && dims(primeira);
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /botão de chamada na primeira tela/);
  assert.deepEqual(tamanho, [390, 844], "a primeira foto do celular é exatamente a tela de 390×844");
});

test("todo sinal do detector está explicado no anti-generico.md, e vice-versa", () => {
  const doc = fs.readFileSync(path.join(RAIZ, "templates", "design", "anti-generico.md"), "utf8");
  const codigo = fs.readFileSync(path.join(RAIZ, "scripts", "generico.js"), "utf8");
  const noCodigo = new Set([...codigo.matchAll(/achar\("([\w-]+)"/g)].map((m) => m[1]));
  const noDoc = new Set([...doc.matchAll(/`\[([\w-]+)\]`/g)].map((m) => m[1]));
  assert.deepEqual([...noCodigo].filter((x) => !noDoc.has(x)), [], "regra sem explicação no molde");
  assert.deepEqual([...noDoc].filter((x) => !noCodigo.has(x)), [], "identificador no molde sem regra no código");
});

test("texto: tiques de página e os que só viram vício quando repetem", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-texto-"));
  const corpo = "A padaria abre às seis e o forno fica aceso até a última fornada, que sai às cinco da tarde. ".repeat(4);
  const escrever = (nome, txt) => { const f = path.join(dir, nome); fs.writeFileSync(f, `# T\n\n${txt}\n\n${corpo}\n`); return f; };
  const rodar = (f) => spawnSync(process.execPath, [path.join(RAIZ, "scripts", "verificar.js"), "texto", f], { encoding: "utf8" }).stdout;
  const com = rodar(escrever("com.md", "Nesta seção você conhece a casa. Sem fila, sem espera. Sem cadastro, sem complicação. Abre cedo, garantindo pão quente. O forno fica aceso, proporcionando fornadas à tarde. Tudo feito com carinho."));
  assert.match(com, /nesta seção/);
  assert.match(com, /feito com carinho/);
  assert.match(com, /"sem X, sem Y" 2×/);
  assert.match(com, /rabicho de gerúndio/);
  const uma = rodar(escrever("uma.md", "Parcelamos em dez vezes sem juros, sem entrada. O pão sai às seis da manhã, todo dia, menos domingo."));
  assert.doesNotMatch(uma, /sem X, sem Y/, "uma vez é oferta de verdade, não molde");
  fs.rmSync(dir, { recursive: true, force: true });
});
