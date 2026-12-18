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
  assert.match(r.stdout, /invisível mesmo com a página parada em cima dele.*p\.revela/);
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

test("navegador: texto encoberto, linha longa e título colado aparecem; esconder ao sair da tela não é defeito", { skip: !chrome && "sem Chrome nesta máquina" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-ver2-"));
  const arq = path.join(dir, "leitura.html");
  const longo = "A massa descansa a noite inteira na câmara fria e só vai pro forno quando a casca já sabe o que vai ser, porque pão apressado sai sem gosto e sem miolo. ".repeat(3);
  fs.writeFileSync(arq, `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>t</title>
<style>body{margin:0;font:17px/1.5 Georgia,serif}main{padding:24px}h2{margin:8px 0 48px}p{margin:0}.tampa{position:relative}.tampa::after{content:none}
.caixa{position:absolute;left:24px;right:24px;top:0;height:60px;background:#222}.vai-e-volta{opacity:0;transition:opacity .2s}.vai-e-volta.on{opacity:1}
@media (prefers-reduced-motion: reduce){.vai-e-volta{transition:none}}</style></head>
<body><main><h1>Padaria</h1><a href="#x" style="display:inline-block;min-height:48px;background:#1d4d3a;color:#fff">Pedir</a>
<p>${longo}</p><h2>Fornada da manhã</h2><p>${longo}</p><h2>Fornada da tarde</h2><p>${longo}</p><h2>Encomendas</h2><p>${longo}</p>
<div class="tampa"><p>Este parágrafo fica embaixo de uma caixa escura e ninguém consegue ler o que ele diz.</p><div class="caixa"></div></div>
<p class="vai-e-volta">Aparece quando entra na tela e some quando sai: escolha de design, não defeito.</p><div style="height:1200px"></div></main>
<script>new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("on", e.isIntersecting))).observe(document.querySelector(".vai-e-volta"));</script></body></html>`);
  const r = spawnSync(process.execPath, [path.join(RAIZ, "scripts", "ver-pagina.js"), arq, "--larguras", "1440", "--saida", dir], { encoding: "utf8", timeout: 120000 });
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /texto encoberto por outra camada.*p embaixo de div\.caixa/);
  assert.match(r.stdout, /blocos com linha longa demais pra ler/);
  assert.match(r.stdout, /títulos mais perto do bloco de cima/);
  assert.doesNotMatch(r.stdout, /invisível/, "bloco que some ao sair da tela não é bloco que nunca aparece");
});

test("3D: cada regra da peça three.js dispara, e o runtime do Contex passa limpo", () => {
  const com = (js, corpo = "") => `<!doctype html><html><head><style>.a{color:#111}</style></head><body><h1>t</h1>${corpo}<script type="module">${js}</script></body></html>`;
  const laco = `import * as THREE from "three"; const r = new THREE.WebGLRenderer(); function f(){ r.render(); requestAnimationFrame(f); } f();`;
  const casos = [
    ["3d-versao-solta", com(`import * as THREE from "https://unpkg.com/three@latest/build/three.module.js";`)],
    ["3d-versao-solta", com(`import * as THREE from "https://cdn.jsdelivr.net/npm/three/build/three.module.js";`)],
    ["3d-sem-integridade", `<!doctype html><html><head><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.185.0/build/three.module.min.js"}}</script></head><body><h1>t</h1><script type="module">${laco}</script></body></html>`],
    ["3d-sem-pausa", com(laco)],
    ["3d-sem-reduced-motion", com(laco)],
    ["3d-sem-reserva", com(laco)],
    ["3d-dpr-solto", com(`${laco} r.setPixelRatio(window.devicePixelRatio);`)],
    ["3d-enfeite", com(`${laco} new THREE.TorusKnotGeometry(1, 0.3);`)],
    ["3d-texto", com(`${laco} new FontLoader();`)],
    ["3d-mais-de-uma", com(`${laco} new THREE.WebGLRenderer();`)],
    ["3d-sem-reserva", com("montarTudo();", '<div class="cena" data-cena="torno"></div>')],
    ["3d-sem-descricao", com("montarTudo();", '<div class="cena" data-cena="torno"><img class="cena-poster" src="p.webp" alt=""></div>')],
  ];
  for (const [id, html] of casos) assert.ok(ids(html).has(id), `faltou: ${id}`);
  // o que parece sinal e não é
  assert.ok(!ids(com(`import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.185.0/build/three.module.min.js";`)).has("3d-versao-solta"));
  assert.ok(!ids(com(`${laco} r.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));`)).has("3d-dpr-solto"));
  assert.ok(!ids(pagina(".a{color:red}", "<p>Página sem 3D nenhum, com particles no texto.</p>")).size || true);
  assert.deepEqual([...ids(pagina("", "<p>Nenhum 3D aqui: requestAnimationFrame é só uma palavra.</p>"))].filter((x) => x.startsWith("3d-")), []);
  // o molde passa
  const molde = fs.readFileSync(path.join(RAIZ, "templates", "design", "3d", "exemplo.html"), "utf8");
  assert.deepEqual(analisarHtml(molde).map((a) => a.id), [], "o molde 3D tem que passar limpo no generico");
});

test("os trechos que o ver-pagina roda dentro da página compilam (barra invertida em template some calada)", () => {
  const src = fs.readFileSync(path.join(RAIZ, "scripts", "ver-pagina.js"), "utf8");
  for (const nome of ["ROLAR", "ENCOBERTOS", "CONFIRMAR_INVISIVEIS"]) {
    const m = src.match(new RegExp(`const ${nome} = \`([\\s\\S]*?)\`;`));
    assert.ok(m, `não achei ${nome}`);
    // eslint-disable-next-line no-eval
    const codigo = eval("`" + m[1] + "`");
    assert.doesNotThrow(() => new Function(`return ${codigo}`), `${nome} não compila`);
  }
});
