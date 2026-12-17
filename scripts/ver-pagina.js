#!/usr/bin/env node
/**
 * Contex OS — ver-pagina.js
 * Abre a página no navegador de verdade, no tamanho do celular e do computador,
 * tira a foto da página inteira e mede o que só existe renderizado.
 *
 * Uso:
 *   node scripts/ver-pagina.js <arquivo.html | https://...> [--larguras 390,1440] [--saida <pasta>]
 *
 * Existe porque página conferida só no código sai com defeito que ninguém viu:
 * rolagem pro lado no celular, botão de chamada abaixo da dobra, fonte da marca
 * que não carregou e caiu na do sistema, seção inteira invisível porque a
 * animação de entrada nunca disparou. E porque "cara de IA" se reconhece
 * olhando: as fotos saem pra quem montou a página olhar antes de entregar.
 *
 * Como mede: a janela fica do tamanho real da tela (390×844 no celular,
 * 1440×900 no computador), a página é rolada inteira antes da foto (pra
 * disparar entrada ao rolar e imagem preguiçosa), e a foto da página toda sai
 * em partes: a primeira é exatamente a primeira tela, o que a pessoa vê sem
 * rolar. Fala com o Chrome pelo protocolo de depuração num canal interno
 * (--remote-debugging-pipe), sem porta aberta e sem biblioteca.
 *
 * Erro (sai com código 1): rolagem lateral, imagem quebrada, fonte que não
 * carregou, bloco que continua invisível depois de rolar a página toda.
 * Aviso: chamada pra ação abaixo da primeira tela no celular, texto miúdo,
 * alvo de toque pequeno, imagem sem largura e altura, mais de um h1.
 *
 * Node 18+, sem dependência. Precisa de Chrome, Chromium, Edge ou Brave.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { acharNavegador } = require("./impressao.js");

const TELAS = { celular: { altura: 844 }, computador: { altura: 900 } };

function morrer(msg, dica) {
  console.error(`\n✖ ${msg}`);
  if (dica) console.error(`\n  ${dica}\n`);
  process.exit(1);
}

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

// ─────────────────────────── navegador ───────────────────────────

/** Chrome sem janela, comandado por JSON no canal 3 (ida) e 4 (volta). */
function abrirNavegador(chrome) {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-chrome-"));
  const p = spawn(chrome, [
    "--headless=new", "--remote-debugging-pipe", "--disable-gpu", "--hide-scrollbars",
    "--no-first-run", "--no-default-browser-check", "--mute-audio", "--allow-file-access-from-files",
    `--user-data-dir=${perfil}`,
    // no CI (Ubuntu 24) o sandbox do Chrome não sobe sem privilégio; na máquina do usuário fica ligado
    ...(process.env.CI ? ["--no-sandbox"] : []),
    "about:blank",
  ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });

  let seq = 0, resto = Buffer.alloc(0);
  const pendentes = new Map(), ouvintes = new Set();
  const falharTudo = (e) => { for (const { falha } of pendentes.values()) falha(e); pendentes.clear(); };
  p.on("exit", () => falharTudo(new Error("o navegador fechou no meio da conferência")));
  p.on("error", (e) => falharTudo(e));
  p.stdio[4].on("data", (parte) => {
    resto = Buffer.concat([resto, parte]);
    for (let i; (i = resto.indexOf(0)) >= 0;) {
      const msg = JSON.parse(resto.subarray(0, i).toString("utf8"));
      resto = resto.subarray(i + 1);
      if (msg.id && pendentes.has(msg.id)) {
        const { ok, falha } = pendentes.get(msg.id);
        pendentes.delete(msg.id);
        if (msg.error) falha(new Error(msg.error.message)); else ok(msg.result);
      } else for (const f of ouvintes) f(msg);
    }
  });

  const enviar = (method, params = {}, sessionId) => new Promise((ok, falha) => {
    const m = { id: ++seq, method, params };
    if (sessionId) m.sessionId = sessionId;
    pendentes.set(m.id, { ok, falha });
    p.stdio[3].write(JSON.stringify(m) + "\0");
  });
  const esperar = (method, sessionId, ms) => new Promise((ok, falha) => {
    const f = (msg) => { if (msg.method === method && msg.sessionId === sessionId) { clearTimeout(t); ouvintes.delete(f); ok(msg.params); } };
    const t = setTimeout(() => { ouvintes.delete(f); falha(new Error(`a página não terminou de carregar em ${ms / 1000} s`)); }, ms);
    ouvintes.add(f);
  });
  const fechar = async () => {
    try { await Promise.race([enviar("Browser.close"), pausa(2000)]); } catch {}
    p.kill();
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {}
  };
  return { enviar, esperar, fechar };
}

// ─────────────────────────── medida (roda dentro da página) ───────────────────────────

/** Rola a página toda devagar, pra disparar entrada ao rolar e imagem preguiçosa. */
const ROLAR = `(async () => {
  const passo = Math.max(200, innerHeight * 0.8);
  for (let y = 0, n = 0; y < document.documentElement.scrollHeight && n < 80; y += passo, n++) {
    scrollTo(0, y); await new Promise((r) => setTimeout(r, 120));
  }
  scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => setTimeout(r, 300));
  scrollTo(0, 0); await new Promise((r) => setTimeout(r, 400));
  return true;
})()`;

/** Roda no navegador; nunca é chamada no Node. Devolve só números e rótulos curtos. */
function medirPagina(celular, largura, altura) {
  // o tamanho da tela vem de fora: se a página vaza pro lado, o celular tira o
  // zoom e innerHeight cresce junto, e a "primeira tela" medida aqui dentro mentiria
  const vw = largura, vh = altura;
  const nome = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") +
    (el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : "");
  const visivel = (el) => {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
  };
  const todos = [...document.body.querySelectorAll("*")];
  const out = {};

  // rolagem lateral: quem passa da borda direita
  out.larguraDoc = document.documentElement.scrollWidth;
  out.vazam = out.larguraDoc > vw + 1
    ? todos.filter((el) => visivel(el) && el.getBoundingClientRect().right > vw + 1 && getComputedStyle(el).position !== "fixed")
      .filter((el, _, xs) => !xs.some((o) => o !== el && o.contains(el)))   // só o mais externo
      .slice(0, 5).map((el) => `${nome(el)} (${Math.round(el.getBoundingClientRect().right)}px)`)
    : [];

  // imagens
  const imgs = [...document.images];
  out.quebradas = imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute("src")).map((i) => i.getAttribute("src").slice(0, 80));
  out.semMedida = imgs.filter((i) => !i.hasAttribute("width") || !i.hasAttribute("height")).length;
  out.pesadas = imgs.filter((i) => i.naturalWidth && i.getBoundingClientRect().width && i.naturalWidth > i.getBoundingClientRect().width * 2.5)
    .slice(0, 5).map((i) => `${(i.getAttribute("src") || "").split("/").pop().slice(0, 40)} (${i.naturalWidth}px pra ${Math.round(i.getBoundingClientRect().width)}px)`);

  // fontes que o navegador tentou e não conseguiu
  out.fontesFalharam = [...new Set([...document.fonts].filter((f) => f.status === "error").map((f) => f.family.replace(/["']/g, "")))];
  out.fontes = [...new Set(["h1", "h2", "p", "a", "button"].map((t) => document.querySelector(t)).filter(Boolean)
    .map((el) => getComputedStyle(el).fontFamily.split(",")[0].replace(/["']/g, "").trim()))];

  // bloco com texto que continua invisível depois de rolar tudo
  out.invisiveis = todos.filter((el) => {
    if (!el.innerText || el.innerText.trim().length < 3) return false;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== "none" && r.height > 0 && parseFloat(s.opacity) < 0.05;
  }).filter((el, _, xs) => !xs.some((o) => o !== el && o.contains(el))).slice(0, 5).map(nome);

  // chamada pra ação na primeira tela
  const ctas = todos.filter((el) => (el.tagName === "BUTTON" || (el.tagName === "A" && el.getAttribute("href") && !el.closest("nav, footer")))
    && visivel(el) && (el.innerText || "").trim().length > 1 && (el.tagName === "BUTTON" || /btn|botao|button|cta/i.test(el.className) || getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)"));
  const primeira = ctas.map((el) => el.getBoundingClientRect().top + scrollY).sort((a, b) => a - b)[0];
  out.cta = primeira === undefined ? null : { topo: Math.round(primeira), naDobra: primeira < vh - 40 };

  // texto miúdo e alvo de toque pequeno (só faz sentido no celular)
  if (celular) {
    const corrido = todos.filter((el) => /^(P|LI|TD|DD|BLOCKQUOTE)$/.test(el.tagName) && visivel(el) && el.innerText.trim().length > 30);
    out.textoMiudo = corrido.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 15).length;
    out.corrido = corrido.length;
    const alvos = todos.filter((el) => el.matches("a[href], button, input:not([type=hidden]), select, summary, textarea") && visivel(el)
      && !(el.tagName === "A" && el.closest("p, li, td, figcaption, blockquote") && !el.className));
    out.alvosPequenos = alvos.filter((el) => { const r = el.getBoundingClientRect(); return r.height < 44 || r.width < 44; })
      .slice(0, 6).map((el) => { const r = el.getBoundingClientRect(); return `${nome(el)} ${Math.round(r.width)}×${Math.round(r.height)}`; });
    out.alvos = alvos.length;
  }
  out.h1 = document.querySelectorAll("h1").length;
  out.altura = document.documentElement.scrollHeight;
  return out;
}

// ─────────────────────────── uma largura ───────────────────────────

async function verEm(nav, url, largura, pastaSaida, base) {
  const celular = largura < 700;
  const altura = celular ? TELAS.celular.altura : TELAS.computador.altura;
  const { targetId } = await nav.enviar("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await nav.enviar("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => nav.enviar(m, p, sessionId);
  try {
    await s("Page.enable");
    await s("Emulation.setDeviceMetricsOverride", { width: largura, height: altura, deviceScaleFactor: 1, mobile: celular });
    if (celular) await s("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    const carregou = nav.esperar("Page.loadEventFired", sessionId, 45000);
    const nav0 = await s("Page.navigate", { url });
    if (nav0.errorText) throw new Error(`não abriu ${url}: ${nav0.errorText}`);
    await carregou;
    await s("Runtime.evaluate", { expression: "document.fonts.ready.then(() => true)", awaitPromise: true });
    await s("Runtime.evaluate", { expression: ROLAR, awaitPromise: true });
    const r = await s("Runtime.evaluate", { expression: `(${medirPagina.toString()})(${celular}, ${largura}, ${altura})`, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`a medição falhou dentro da página: ${r.exceptionDetails.text}`);
    const med = r.result.value;

    const { cssContentSize } = await s("Page.getLayoutMetrics");
    const total = Math.min(Math.ceil(cssContentSize.height), 30000);
    const fotos = [];
    const fatias = [[0, Math.min(altura, total)]];   // a primeira tela, exata
    for (let y = altura, f = altura * 2; y < total; y += f) fatias.push([y, Math.min(f, total - y)]);
    for (const [i, [y, h]] of fatias.entries()) {
      const { data } = await s("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y, width: largura, height: h, scale: 1 } });
      const arq = path.join(pastaSaida, `${base}-${largura}-${String(i + 1).padStart(2, "0")}${i === 0 ? "-primeira-tela" : ""}.png`);
      fs.writeFileSync(arq, Buffer.from(data, "base64"));
      fotos.push(arq);
    }
    return { largura, celular, altura, med, fotos, total: Math.ceil(cssContentSize.height) };
  } finally {
    await nav.enviar("Target.closeTarget", { targetId }).catch(() => {});
  }
}

// ─────────────────────────── relatório ───────────────────────────

function relatar(res) {
  let erros = 0;
  const erro = (m) => { console.log(`  ✗ ${m}`); erros++; };
  const aviso = (m) => console.log(`  ⚠ ${m}`);
  const ok = (m) => console.log(`  ✓ ${m}`);
  for (const r of res) {
    const m = r.med;
    console.log(`\n${r.celular ? "CELULAR" : "COMPUTADOR"} ${r.largura}px — página de ${r.total}px de altura`);
    if (m.vazam.length) erro(`rola pro lado: a página tem ${m.larguraDoc}px numa tela de ${r.largura}px. Passam da borda: ${m.vazam.join(", ")}`);
    else ok("sem rolagem lateral");
    if (m.quebradas.length) erro(`imagem quebrada: ${m.quebradas.join(", ")}`);
    if (m.fontesFalharam.length) erro(`fonte não carregou e caiu na do sistema: ${m.fontesFalharam.join(", ")} (sem internet a fonte do Google não vem; conferir o link)`);
    else ok(`fontes em uso: ${m.fontes.join(", ") || "do sistema"}`);
    if (m.invisiveis.length) erro(`texto que continua invisível depois de rolar a página toda (animação de entrada que não dispara): ${m.invisiveis.join(", ")}`);
    if (m.cta === null) aviso("nenhum botão de chamada pra ação encontrado");
    else if (r.celular && !m.cta.naDobra) aviso(`o primeiro botão de chamada está em ${m.cta.topo}px: abaixo da primeira tela do celular (${r.altura}px)`);
    else if (r.celular) ok("botão de chamada na primeira tela");
    if (r.celular && m.corrido && m.textoMiudo) aviso(`${m.textoMiudo} de ${m.corrido} bloco(s) de texto corrido abaixo de 15px no celular`);
    if (r.celular && m.alvosPequenos.length) aviso(`alvo de toque menor que 44px: ${m.alvosPequenos.join(", ")}`);
    if (m.semMedida && !r.celular) aviso(`${m.semMedida} imagem(ns) sem width e height no HTML: a página pula enquanto carrega`);
    if (m.pesadas.length && !r.celular) aviso(`imagem muito maior que o espaço dela: ${m.pesadas.join(", ")}`);
    if (m.h1 !== 1 && !r.celular) aviso(`${m.h1} h1 na página (o certo é um)`);
    console.log(`  · fotos (${r.fotos.length}): ${r.fotos.map((f) => path.basename(f)).join(", ")}`);
  }
  return erros;
}

// ─────────────────────────── main ───────────────────────────

async function main() {
  const argv = process.argv.slice(2);
  const op = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--larguras" || argv[i] === "--saida") op[argv[i].slice(2)] = argv[++i];
    else if (argv[i].startsWith("--")) morrer(`opção desconhecida: ${argv[i]}`);
    else op._.push(argv[i]);
  }
  const alvo = op._[0];
  if (!alvo) {
    console.log("uso: node scripts/ver-pagina.js <arquivo.html | https://...> [--larguras 390,1440] [--saida <pasta>]");
    process.exit(0);
  }
  let url;
  if (/^https?:\/\//i.test(alvo)) url = alvo;
  else {
    const abs = path.resolve(alvo);
    if (!fs.existsSync(abs)) morrer(`arquivo não existe: ${alvo}`);
    url = "file://" + abs.split(path.sep).map(encodeURIComponent).join("/");
  }
  const larguras = (op.larguras || "390,1440").split(",").map((x) => parseInt(x, 10)).filter((x) => x >= 280 && x <= 3840);
  if (!larguras.length) morrer("--larguras precisa de números entre 280 e 3840, separados por vírgula");

  const chrome = acharNavegador();
  if (!chrome) morrer("não achei Chrome, Chromium, Edge nem Brave nessa máquina", "Instale o Google Chrome e rode de novo.");
  const base = (/^https?:/i.test(alvo) ? new URL(alvo).hostname : path.basename(alvo, path.extname(alvo))).replace(/[^\w.-]+/g, "-");
  const pastaSaida = path.resolve(op.saida || fs.mkdtempSync(path.join(os.tmpdir(), `contexos-ver-${base}-`)));
  fs.mkdirSync(pastaSaida, { recursive: true });

  console.log(`\nPÁGINA: ${alvo}`);
  const nav = abrirNavegador(chrome);
  let res;
  try {
    res = [];
    for (const l of larguras) res.push(await verEm(nav, url, l, pastaSaida, base));
  } catch (e) {
    await nav.fechar();
    morrer(e.message);
  }
  await nav.fechar();
  const erros = relatar(res);
  console.log(`\nFotos em: ${pastaSaida}`);
  console.log("Olhar a primeira tela de cada tamanho e a página inteira contra templates/design/anti-generico.md antes de entregar.\n");
  process.exit(erros ? 1 : 0);
}

module.exports = { medirPagina };
if (require.main === module) main().catch((e) => morrer(e.message));
