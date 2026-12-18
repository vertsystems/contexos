#!/usr/bin/env node
/**
 * Contex OS — tres.js
 * A peça 3D da página (three.js), do encaixe à conferência, sem npm.
 *
 * Uso:
 *   node scripts/tres.js embutir <pagina.html> [--peca torno,modelo] [--local <prefixo>]
 *       põe na página o mapa de importação do three.js (versão fixa, com hash) e o runtime
 *       com as peças, tudo dentro do próprio HTML. É o caminho da landing de um arquivo só.
 *   node scripts/tres.js poster <pagina.html> [--saida img/poster.webp] [--largura 1440]
 *       fotografa o primeiro quadro da peça: a imagem que fica no lugar sem WebGL, com
 *       movimento reduzido e antes de o three.js chegar.
 *   node scripts/tres.js conferir <pagina.html>
 *       abre a página no Chrome e mede: a peça sobe, redesenha ao rolar, pausa fora da tela,
 *       fica em até 30 chamadas de desenho e 100 mil triângulos, não trava a página, cabe no
 *       peso, cai na imagem sem WebGL e não baixa o three.js com movimento reduzido.
 *   node scripts/tres.js baixar <pasta>
 *       copia o three.js (conferido pelo hash), o runtime e as peças pra <pasta>/3d/. É o
 *       caminho do site com pasta, que não depende de CDN.
 *   node scripts/tres.js mapa [--local <prefixo>]
 *       só imprime o mapa de importação.
 *   node scripts/tres.js servir <pasta> [--porta 8080]
 *       abre a pasta em http://127.0.0.1 pra ver a página (módulo JS não roda em file://).
 *
 * Existe porque 3D em página quebra de jeitos que ninguém vê na máquina de quem montou:
 * versão do three.js solta ("latest") que muda debaixo da página, laço de desenho que roda
 * com a aba escondida e esquenta o celular, densidade de pixel 3 no iPhone desenhando nove
 * vezes mais pixel, área vazia quando falta WebGL. Tudo isso se mede; nada disso se vê lendo.
 *
 * Versão fixa: 0.185.0, a última que publica o build minificado (a 0.186 parou). O minificado
 * que o jsDelivr gera na hora não serve pra hash: ele mesmo avisa pra não usar com SRI.
 * Subir de versão é trocar VERSAO e os hashes abaixo, e rodar o `conferir` de novo.
 *
 * Node 18+, sem dependência. poster e conferir precisam de Chrome, Chromium, Edge ou Brave.
 * Regras de quando usar 3D e como: templates/design/3d.md.
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { acharNavegador } = require("./impressao.js");
const { abrirNavegador, servirPasta, urlDoArquivo } = require("./ver-pagina.js");

const VERSAO = "0.185.0";
const CDN = `https://cdn.jsdelivr.net/npm/three@${VERSAO}/`;
const ARQUIVOS = {
  "build/three.module.min.js": "sha384-QHQk1LzjJlJYNdthXjKCmffpDRZL3EqJ7LfqBzyKyvGgjAYM2ZVuYtFGg42NcAJ/",
  "build/three.core.min.js": "sha384-hVJglfJ3ExjEf/gZlu5Oiq3Zi9zgxOs4Kut5eM2Ts9j5xj0UcGQ6Np1eU3Qpw/5c",
  "examples/jsm/environments/RoomEnvironment.js": "sha384-/H49oz0ZtMgJNgMZ+OhhuMuKBOsaiC3kY0/PZSvgJJXAOJJwmSBJjzlV5lJul3MB",
  "examples/jsm/loaders/GLTFLoader.js": "sha384-3CnKaFWE2emo2DOUQi/yFm4SMemUgSZ9IAJe/V2pyJTw9KXWYSmR0MiX/7RoPyiJ",
  "examples/jsm/utils/BufferGeometryUtils.js": "sha384-05mkYituMJObxUkTK7xbW9SA45DEaxOge7FQUGrhW3dsFz0fckzykM6RMAPN26rD",
  "examples/jsm/utils/SkeletonUtils.js": "sha384-Pozn8j5+YFr3ak8Pm90ayqDrGYn/DV7vVs/YIIqzJhzeJT0LQksoS1fZQ5lfsYlw",
  "examples/jsm/libs/meshopt_decoder.module.js": "sha384-YKlVxw0Ht6uxCaezkIewhHjoClZrdlnGlSNqpPmMueyfs69BYllzxpCFMLSR7ox8",
  "LICENSE": "sha384-dZIEXnc8kDiJUEWlKdsN+V7yvZT/HbLEL7IFgYWNSRkA0ErUhU5jIL71XpYCHvDY",
};
const PASTA_3D = path.join(__dirname, "..", "templates", "design", "3d");
const ORCAMENTO = { chamadas: 30, triangulos: 100000, jsAvisoKiB: 950, jsErroKiB: 1100, travaMs: 1000 };
const MARCA_MAPA = ["<!-- contexos:3d:mapa -->", "<!-- /contexos:3d:mapa -->"];
const MARCA_CODIGO = ["<!-- contexos:3d -->", "<!-- /contexos:3d -->"];

function morrer(msg, dica) {
  console.error(`\n✖ ${msg}`);
  if (dica) console.error(`\n  ${dica}\n`);
  process.exit(1);
}

const sha384 = (buf) => "sha384-" + crypto.createHash("sha384").update(buf).digest("base64");

// ─────────────────────────── mapa de importação ───────────────────────────

function mapa(prefixo = CDN) {
  const p = prefixo.endsWith("/") ? prefixo : prefixo + "/";
  const integrity = {};
  for (const [arq, h] of Object.entries(ARQUIVOS)) if (arq.endsWith(".js")) integrity[p + arq] = h;
  return { imports: { three: p + "build/three.module.min.js", "three/addons/": p + "examples/jsm/" }, integrity };
}

const blocoMapa = (prefixo) =>
  `${MARCA_MAPA[0]}\n<script type="importmap">\n${JSON.stringify(mapa(prefixo), null, 2)}\n</script>\n${MARCA_MAPA[1]}`;

// ─────────────────────────── runtime + peças num módulo só ───────────────────────────

function codigoPeca(id) {
  const arq = path.join(PASTA_3D, "pecas", `${id}.js`);
  if (!fs.existsSync(arq)) morrer(`peça desconhecida: ${id}`, `Peças: ${fs.readdirSync(path.join(PASTA_3D, "pecas")).map((f) => f.replace(/\.js$/, "")).join(", ")}`);
  const src = fs.readFileSync(arq, "utf8");
  if ((src.match(/^export default\b/gm) || []).length !== 1) morrer(`${id}.js precisa de exatamente um "export default" no começo da linha`);
  // cada peça vira uma função: nome de ajuda dela não colide com o do runtime
  return `config.pecas[${JSON.stringify(id)}] = (() => {\n${src.replace(/^export default\b/m, "return")}\n})();`;
}

function blocoCodigo(pecas) {
  const runtime = fs.readFileSync(path.join(PASTA_3D, "cena.js"), "utf8");
  const corpo = [runtime, ...pecas.map(codigoPeca), "montarTudo();"].join("\n\n");
  if (/<\/script/i.test(corpo)) morrer("o código da peça tem </script> dentro: quebraria a página");
  return `${MARCA_CODIGO[0]}\n<script type="module">\n${corpo}\n</script>\n${MARCA_CODIGO[1]}`;
}

const tirarBloco = (html, [ini, fim]) => html.replace(new RegExp(`\\n?${ini.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}[\\s\\S]*?${fim.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}\\n?`, "g"), "\n");

function embutir(arq, op) {
  let html = fs.readFileSync(arq, "utf8");
  html = tirarBloco(tirarBloco(html, MARCA_MAPA), MARCA_CODIGO);
  if (/<script\b[^>]*type\s*=\s*["']?importmap/i.test(html)) morrer("a página já tem outro <script type=\"importmap\">", "Junte as entradas num mapa só ou tire o antigo; dois mapas confundem navegador mais velho.");
  const achadas = [...new Set([...html.matchAll(/data-cena\s*=\s*["']([\w-]+)["']/g)].map((m) => m[1]))];
  const pecas = op.peca ? op.peca.split(",").map((s) => s.trim()).filter(Boolean) : achadas;
  if (!pecas.length) morrer("nenhuma peça na página", 'Ponha o lugar dela antes: <div class="cena" data-cena="torno" data-cena-opcoes=\'{"forma":"garrafa"}\'>…</div> (ver templates/design/3d.md)');
  if (!/<\/head>/i.test(html) || !/<\/body>/i.test(html)) morrer("a página precisa de <head> e <body> fechados");
  // o mapa vem antes de qualquer módulo: logo depois do <meta charset>, ou no começo do <head>
  const mapaHtml = blocoMapa(op.local || CDN);
  html = /<meta\s+charset[^>]*>/i.test(html) ? html.replace(/<meta\s+charset[^>]*>/i, (m) => `${m}\n${mapaHtml}`) : html.replace(/<head[^>]*>/i, (m) => `${m}\n${mapaHtml}`);
  html = html.replace(/<\/body>/i, `${blocoCodigo(pecas)}\n</body>`);
  fs.writeFileSync(arq, html.replace(/\n{3,}/g, "\n\n"));
  console.log(`\n✓ ${path.basename(arq)}: three.js ${VERSAO} ${op.local ? `local (${op.local})` : "pelo jsDelivr"}, com hash; peça(s): ${pecas.join(", ")}`);
  if (!pecas.every((p) => achadas.includes(p))) console.log(`  ⚠ peça embutida sem lugar na página: ${pecas.filter((p) => !achadas.includes(p)).join(", ")}`);
  console.log(`  Próximo: node scripts/tres.js poster ${arq} --saida <img/poster.webp>   e depois   node scripts/tres.js conferir ${arq}\n`);
}

// ─────────────────────────── baixar (site com pasta) ───────────────────────────

async function baixar(pasta) {
  const destino = path.resolve(pasta, "3d", "three");
  let baixados = 0;
  for (const [arq, hash] of Object.entries(ARQUIVOS)) {
    const alvo = path.join(destino, arq);
    if (fs.existsSync(alvo) && sha384(fs.readFileSync(alvo)) === hash) continue;
    const r = await fetch(CDN + arq).catch((e) => morrer(`sem conexão com o jsDelivr: ${e.message}`));
    if (!r.ok) morrer(`o jsDelivr respondeu ${r.status} pra ${arq}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (sha384(buf) !== hash) morrer(`${arq} chegou diferente do esperado (hash não bate)`, "Não usar. Pode ser troca no meio do caminho; tentar de novo mais tarde.");
    fs.mkdirSync(path.dirname(alvo), { recursive: true });
    fs.writeFileSync(alvo, buf);
    baixados++;
  }
  const pastaPecas = path.resolve(pasta, "3d", "pecas");
  fs.mkdirSync(pastaPecas, { recursive: true });
  fs.copyFileSync(path.join(PASTA_3D, "cena.js"), path.resolve(pasta, "3d", "cena.js"));
  for (const f of fs.readdirSync(path.join(PASTA_3D, "pecas"))) fs.copyFileSync(path.join(PASTA_3D, "pecas", f), path.join(pastaPecas, f));
  console.log(`\n✓ three.js ${VERSAO} em ${path.relative(process.cwd(), destino) || destino} (${baixados} arquivo(s) baixado(s), todos conferidos pelo hash), runtime e peças em ${path.relative(process.cwd(), path.resolve(pasta, "3d"))}/`);
  console.log(`\nNo <head> de cada página com peça 3D, antes de qualquer outro script:\n\n${blocoMapa("./3d/three/")}\n`);
  console.log(`Antes do </body>:\n\n<script type="module">import { montarTudo } from "./3d/cena.js"; montarTudo();</script>\n`);
  console.log("Em subpasta (site/servicos/), o caminho começa com ../3d/. Pra ver: node scripts/tres.js servir <pasta>\n");
}

// ─────────────────────────── navegador ───────────────────────────

async function abrirPagina(arq) {
  const chrome = acharNavegador();
  if (!chrome) morrer("não achei Chrome, Chromium, Edge nem Brave nessa máquina", "Instale o Google Chrome e rode de novo.");
  const abs = path.resolve(arq);
  if (!fs.existsSync(abs)) morrer(`arquivo não existe: ${arq}`);
  const alvo = await urlDoArquivo(abs);
  const nav = abrirNavegador(chrome);
  return { nav, url: alvo.url, fechar: async () => { await nav.fechar(); await alvo.fechar(); } };
}

async function aba(nav, { largura = 1440, altura = 900, dpr = 1, celular = false, reduzido = false } = {}) {
  const { targetId } = await nav.enviar("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await nav.enviar("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => nav.enviar(m, p, sessionId);
  await s("Page.enable");
  // aba nova nasce escondida no Chrome sem janela: a peça pausaria (é o que ela deve fazer com a aba escondida)
  await s("Page.bringToFront");
  await s("Emulation.setFocusEmulationEnabled", { enabled: true });
  await s("Emulation.setDeviceMetricsOverride", { width: largura, height: altura, deviceScaleFactor: dpr, mobile: celular });
  if (reduzido) await s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  const avaliar = async (expr, ms = 60000) => {
    let relogio;
    const r = await Promise.race([
      s("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }),
      new Promise((ok) => { relogio = setTimeout(() => ok({ exceptionDetails: { text: `passou de ${ms / 1000} s` } }), ms); }),
    ]).finally(() => clearTimeout(relogio));
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const abrir = async (url) => {
    const carregou = nav.esperar("Page.loadEventFired", sessionId, 45000);
    const r = await s("Page.navigate", { url });
    if (r.errorText) throw new Error(`não abriu ${url}: ${r.errorText}`);
    await carregou;
  };
  return { s, avaliar, abrir, fechar: () => nav.enviar("Target.closeTarget", { targetId }).catch(() => {}) };
}

const comParam = (url, k, v) => { const u = new URL(url); u.searchParams.set(k, v); return u.href; };

/** Espera a peça sair de "esperando/carregando". Rola até ela antes, pra disparar a carga. */
const ESPERAR_PECA = (ms) => `new Promise((ok) => {
  const t0 = performance.now();
  const host = document.querySelector("[data-cena]");
  if (!host) return ok({ semPeca: true });
  host.scrollIntoView({ block: "center" });
  (function olhar() {
    const r = (window.__contexos3d || [])[0];
    const pronto = r && !["esperando", "carregando"].includes(r.estado) && (r.estado !== "viva" || r.quadros > 0) && (r.estado !== "pausada" || r.quadros > 0 || performance.now() - t0 > 1500);
    if (pronto || performance.now() - t0 > ${ms}) return ok(r ? { estado: r.estado, motivo: r.motivo, quadros: r.quadros, erro: r.erro, info: r.info } : { semRegistro: true });
    setTimeout(olhar, 100);
  })();
})`;

// ─────────────────────────── poster ───────────────────────────

async function poster(arq, op) {
  const largura = parseInt(op.largura || "1440", 10);
  const celular = largura < 700;
  const saida = path.resolve(op.saida || path.join(path.dirname(arq), "poster-3d.webp"));
  const { nav, url, fechar } = await abrirPagina(arq);
  try {
    const t = await aba(nav, { largura, altura: celular ? 844 : 900, dpr: 1.5, celular });
    await t.abrir(comParam(url, "cena", "parado"));
    const r = await t.avaliar(ESPERAR_PECA(30000), 40000);
    if (r.semPeca) morrer("a página não tem peça 3D ([data-cena])");
    if (r.estado !== "parado") morrer(`a peça não desenhou (${r.estado}${r.motivo ? ": " + r.motivo : ""})`, "Sem conexão o three.js do jsDelivr não chega; com --local, a pasta precisa do `tres.js baixar`.");
    const dados = await t.avaliar(`window.__contexos3d[0].foto("image/webp", ${op.qualidade || 0.8})`);
    const buf = Buffer.from(dados.split(",")[1], "base64");
    fs.mkdirSync(path.dirname(saida), { recursive: true });
    fs.writeFileSync(saida, buf);
    const tam = await t.avaliar(`(() => { const r = document.querySelector("[data-cena]").getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()`);
    const mostrar = (p) => (path.relative(process.cwd(), p).startsWith("..") ? p : path.relative(process.cwd(), p));
    console.log(`\n✓ ${mostrar(saida)}: ${Math.round(buf.length / 1024)} KB, ${Math.round(tam[0] * 1.5)}×${Math.round(tam[1] * 1.5)} (a peça tem ${tam[0]}×${tam[1]} na tela de ${largura}px)`);
    if (buf.length > 120 * 1024) console.log("  ⚠ passou de 120 KB: baixar --qualidade (0.7) ou o tamanho da peça");
    console.log(`  Na página: <img class="cena-poster" src="${path.relative(path.dirname(path.resolve(arq)), saida).split(path.sep).join("/")}" alt="<o objeto, pra quem não vê>" width="${Math.round(tam[0] * 1.5)}" height="${Math.round(tam[1] * 1.5)}">\n`);
    await t.fechar();
  } finally { await fechar(); }
}

// ─────────────────────────── conferir ───────────────────────────

async function conferir(arq) {
  const { analisarHtml, aceitas } = require("./generico.js");
  let erros = 0;
  const erro = (m) => { console.log(`  ✗ ${m}`); erros++; };
  const aviso = (m) => console.log(`  ⚠ ${m}`);
  const ok = (m) => console.log(`  ✓ ${m}`);

  const html = fs.readFileSync(path.resolve(arq), "utf8");
  console.log(`\nPEÇA 3D: ${arq}\n\nNO CÓDIGO`);
  const ok3d = aceitas(html);
  const estaticos = analisarHtml(html).filter((a) => a.id.startsWith("3d-") && !ok3d.has(a.id));
  for (const a of estaticos) (a.nivel === "erro" ? erro : aviso)(`[${a.id}] ${a.msg}${a.exemplos.length ? ` (${a.exemplos.join(", ")})` : ""}`);
  if (!estaticos.length) ok("versão fixa, pausa, densidade, imagem de reserva e movimento reduzido no lugar");
  const temPoster = /class\s*=\s*["'][^"']*\bcena-poster\b/.test(html);

  const { nav, url, fechar } = await abrirPagina(arq);
  try {
    // 1. no computador: sobe, redesenha ao rolar, não trava, cabe no orçamento, pausa fora da tela
    console.log("\nNO COMPUTADOR (1440px)");
    const t = await aba(nav);
    await t.abrir(url);
    const r = await t.avaliar(ESPERAR_PECA(30000), 40000);
    if (r.semPeca) { erro("a página não tem peça 3D ([data-cena])"); return erros; }
    if (!["viva", "pausada"].includes(r.estado)) {
      erro(`a peça não subiu: ${r.estado}${r.motivo ? " (" + r.motivo + ")" : ""}`);
      if (/jsdelivr|fetch|import|Failed/i.test(r.erro || "")) console.log("    sem conexão o three.js do jsDelivr não chega; com --local, rodar o `tres.js baixar` na pasta");
    } else {
      ok(`subiu e desenhou (${r.quadros} quadro(s))`);
      // aquecimento: os primeiros quadros compilam shader e o governador se acerta; a medida é do
      // regime normal, depois de 3 s rodando (o mesmo critério do teste do kit do taste-skill)
      await t.avaliar(`new Promise((ok) => { const h = document.querySelector("[data-cena]"); const topo = h.getBoundingClientRect().top + scrollY; const t0 = performance.now();
        (function mexe() { const agora = performance.now(); if (agora - t0 > 3000) return ok(true); scrollTo(0, Math.max(0, topo - innerHeight / 2) + Math.sin((agora - t0) / 500) * innerHeight * 0.3); setTimeout(mexe, 60); })(); })`, 30000);
      const m = await t.avaliar(`new Promise((ok) => {
        const rec = window.__contexos3d[0], host = document.querySelector("[data-cena]");
        const q0 = rec.quadros, t0 = performance.now(); let antes = t0, pior = 0;
        const topo = host.getBoundingClientRect().top + scrollY;
        (function sonda() { const agora = performance.now(); pior = Math.max(pior, agora - antes - 50); antes = agora;
          if (agora - t0 < 4000) { scrollTo(0, Math.max(0, topo - innerHeight / 2) + Math.sin((agora - t0) / 700) * innerHeight * 0.35); return setTimeout(sonda, 50); }
          ok({ quadros: rec.quadros - q0, pior: Math.round(pior), info: rec.info, gov: rec.governador }); })();
      })`, 20000);
      if (m.quadros < 2) erro("não redesenha quando a página rola: o giro preso no lugar parece imagem quebrada");
      else ok(`redesenha ao rolar (${m.quadros} quadros em 4 s)`);
      if (m.pior >= ORCAMENTO.travaMs) erro(`travou a página por ${m.pior} ms (limite ${ORCAMENTO.travaMs}): o governador não segurou`);
      else ok(`a página continua respondendo (pior espera ${m.pior} ms)`);
      if (m.info) {
        (m.info.chamadas > ORCAMENTO.chamadas ? aviso : ok)(`${m.info.chamadas} chamada(s) de desenho por quadro (até ${ORCAMENTO.chamadas})`);
        (m.info.triangulos > ORCAMENTO.triangulos ? aviso : ok)(`${m.info.triangulos.toLocaleString("pt-BR")} triângulos (até ${ORCAMENTO.triangulos.toLocaleString("pt-BR")}: simplificar o modelo no gltfpack -si)`);
      }
      if (m.gov && (m.gov.dpr < 1 || m.gov.cada > 1)) console.log(`  · o governador baixou pra densidade ${m.gov.dpr}, um quadro a cada ${m.gov.cada} (mediana ${m.gov.mediana} ms): aqui o WebGL roda na CPU, então é o pior caso; aparelho de verdade desenha bem mais rápido`);
      const pesoJs = await t.avaliar(`performance.getEntriesByType("resource").filter((e) => /three|cena|pecas\\//.test(e.name) && /\\.m?js(\\?|$)/.test(e.name)).reduce((s, e) => s + (e.decodedBodySize || 0), 0)`);
      const kib = Math.round(pesoJs / 1024);
      if (kib > ORCAMENTO.jsErroKiB) erro(`${kib} KiB de JS de 3D (limite ${ORCAMENTO.jsErroKiB})`);
      else if (kib > ORCAMENTO.jsAvisoKiB) aviso(`${kib} KiB de JS de 3D (passa de ${ORCAMENTO.jsAvisoKiB}): só carrega perto da tela, mas pesa no celular`);
      else if (kib) ok(`${kib} KiB de JS de 3D, baixado só quando a peça chega perto da tela`);
      // página curta: o teste estica o fim dela pra peça conseguir sair da tela
      const fora = await t.avaliar(`new Promise((ok) => { document.body.style.paddingBottom = "250vh"; scrollTo(0, document.documentElement.scrollHeight); const h = document.querySelector("[data-cena]");
        setTimeout(() => ok({ estado: window.__contexos3d[0].estado, naTela: h.getBoundingClientRect().bottom > 0 && h.getBoundingClientRect().top < innerHeight }), 700); })`);
      if (fora.naTela) aviso("a página é curta demais pra peça sair da tela: pausa fora da tela não conferida");
      else if (fora.estado === "viva") erro("continua desenhando fora da tela: gasta bateria de quem já passou");
      else ok("para de desenhar quando sai da tela");
    }
    await t.fechar();

    // 2. sem WebGL: a imagem fica no lugar
    console.log("\nSEM WEBGL (?cena=poster)");
    const t2 = await aba(nav);
    await t2.abrir(comParam(url, "cena", "poster"));
    const p = await t2.avaliar(`new Promise((ok) => { const h = document.querySelector("[data-cena]"); h.scrollIntoView({ block: "center" });
      setTimeout(() => { const i = h.querySelector(".cena-poster"); ok({ img: !!i, carregou: !!(i && i.complete && i.naturalWidth), alt: i ? i.getAttribute("alt") : null,
        ar: getComputedStyle(h).aspectRatio, altura: Math.round(h.getBoundingClientRect().height) }); }, 900); })`);
    if (!p.img) aviso("sem imagem de reserva (.cena-poster): sem WebGL a área fica vazia. `node scripts/tres.js poster` faz uma");
    else if (!p.carregou) erro("a imagem de reserva não carregou: conferir o src");
    else ok("a imagem de reserva aparece no lugar");
    if (p.img && !p.alt) aviso("a imagem de reserva está sem alt: quem usa leitor de tela não sabe o que é o objeto");
    if (p.altura < 40) erro(`a peça tem ${p.altura}px de altura sem o canvas: dar height ou aspect-ratio ao .cena`);
    await t2.fechar();

    // 3. movimento reduzido: fica a imagem, o three.js nem baixa
    console.log("\nCOM MOVIMENTO REDUZIDO");
    const t3 = await aba(nav, { reduzido: true });
    await t3.abrir(url);
    const rr = await t3.avaliar(ESPERAR_PECA(6000), 12000);
    const baixou = await t3.avaliar(`performance.getEntriesByType("resource").some((e) => /three(\\.module|\\.core)/.test(e.name))`);
    if (temPoster && baixou) erro("com movimento reduzido o three.js foi baixado mesmo assim");
    else if (temPoster) ok("fica a imagem, e o three.js não é baixado");
    else if (rr.estado === "parado") ok("sem imagem de reserva: desenha um quadro e não roda laço");
    else aviso(`com movimento reduzido a peça ficou em "${rr.estado}"`);
    await t3.fechar();

    // 4. celular: a peça não vaza nem ocupa mais que a tela
    console.log("\nNO CELULAR (390px)");
    const t4 = await aba(nav, { largura: 390, altura: 844, dpr: 3, celular: true });
    await t4.abrir(url);
    await t4.avaliar(ESPERAR_PECA(30000), 40000);
    const c = await t4.avaliar(`(() => { const h = document.querySelector("[data-cena]"), r = h.getBoundingClientRect(); const rec = window.__contexos3d[0];
      return { larguraDoc: document.documentElement.scrollWidth, altura: Math.round(r.height), estado: rec.estado, dpr: rec.governador ? rec.governador.dpr : null }; })()`);
    if (c.larguraDoc > 391) erro(`a página rola pro lado no celular (${c.larguraDoc}px)`);
    else ok("sem rolagem lateral");
    if (c.altura > 844) aviso(`a peça tem ${c.altura}px de altura, mais que a tela do celular: usar height: min(86svh, 820px)`);
    if (c.dpr && c.dpr > 1.5) erro(`densidade ${c.dpr} num celular de densidade 3: o limite é 1,5`);
    else if (c.dpr) ok(`densidade limitada a ${c.dpr} num celular de densidade 3`);
    await t4.fechar();
  } finally { await fechar(); }
  return erros;
}

// ─────────────────────────── main ───────────────────────────

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const op = { _: [] };
  for (let i = 1; i < argv.length; i++) {
    if (/^--(peca|local|saida|largura|porta|qualidade)$/.test(argv[i])) op[argv[i].slice(2)] = argv[++i];
    else if (argv[i].startsWith("--")) morrer(`opção desconhecida: ${argv[i]}`);
    else op._.push(argv[i]);
  }
  const alvo = op._[0];
  switch (cmd) {
    case "mapa": console.log(JSON.stringify(mapa(op.local || CDN), null, 2)); break;
    case "embutir": if (!alvo) morrer("uso: node scripts/tres.js embutir <pagina.html> [--peca torno] [--local ./3d/three/]"); embutir(alvo, op); break;
    case "baixar": if (!alvo) morrer("uso: node scripts/tres.js baixar <pasta-do-site>"); await baixar(alvo); break;
    case "poster": if (!alvo) morrer("uso: node scripts/tres.js poster <pagina.html> [--saida img/poster.webp] [--largura 1440]"); await poster(alvo, op); break;
    case "conferir": {
      if (!alvo) morrer("uso: node scripts/tres.js conferir <pagina.html>");
      const erros = await conferir(alvo);
      console.log(erros ? `\n${erros} erro(s). Regras: templates/design/3d.md\n` : "\nTudo certo com a peça 3D.\n");
      process.exit(erros ? 1 : 0);
    }
    case "servir": {
      if (!alvo) morrer("uso: node scripts/tres.js servir <pasta> [--porta 8080]");
      const srv = await servirPasta(alvo, parseInt(op.porta || "8080", 10)).catch((e) => morrer(`não abriu a porta: ${e.message}`, "Outra porta: --porta 8081"));
      console.log(`\nAbrindo ${path.resolve(alvo)} em ${srv.url} (só nesta máquina). Ctrl+C fecha.\n`);
      break;
    }
    default:
      console.log("uso: node scripts/tres.js <embutir|poster|conferir|baixar|mapa|servir> ...   (ver o começo do arquivo)");
      process.exit(cmd ? 1 : 0);
  }
}

module.exports = { VERSAO, ARQUIVOS, mapa, embutir, conferir, sha384 };
if (require.main === module) main().catch((e) => morrer(e.message));
