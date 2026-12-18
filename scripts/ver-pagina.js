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
 * carregou, bloco que continua invisível depois de rolar a página toda, texto
 * encoberto por outra camada.
 * Aviso: chamada pra ação abaixo da primeira tela no celular, texto miúdo,
 * alvo de toque pequeno, imagem sem largura e altura, mais de um h1, linha de
 * texto longa demais pra ler, título mais perto do bloco de cima que do seu.
 *
 * Linha longa, título colado e texto encoberto vêm do detector do impeccable
 * (github.com/pbakaus/impeccable, Apache-2.0), com os limiares dele (80
 * caracteres por linha; espaço acima menor que 75% do de baixo e 12px de
 * diferença), reescritos em JavaScript. Créditos em templates/design/creditos.md.
 *
 * Página com módulo JS (a peça 3D do `tres.js`, por exemplo) abre por um
 * servidor local em 127.0.0.1, porque o Chrome não carrega módulo de file://.
 * O WebGL roda na CPU (SwiftShader), então a peça 3D aparece na foto.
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
    // WebGL na CPU: sem isso a peça 3D sai em branco na foto (e o tres.js conferir não mede nada)
    "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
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

// ─────────────────────────── servidor local ───────────────────────────

const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json",
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".avif": "image/avif", ".gif": "image/gif",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".txt": "text/plain; charset=utf-8",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mp3": "audio/mpeg", ".wasm": "application/wasm" };

/** Serve uma pasta em 127.0.0.1 (só nessa máquina). Devolve { url, fechar }. */
function servirPasta(raiz, porta = 0) {
  const http = require("http");
  const base = path.resolve(raiz);
  const servidor = http.createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400); return res.end(); }
    let arq = path.join(base, rel);
    if (arq !== base && !arq.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, "index.html");
    if (!fs.existsSync(arq)) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("não existe"); }
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(arq).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(arq).pipe(res);
  });
  return new Promise((ok, falha) => {
    servidor.once("error", falha);
    servidor.listen(porta, "127.0.0.1", () => ok({
      url: `http://127.0.0.1:${servidor.address().port}/`,
      fechar: () => new Promise((f) => servidor.close(() => f())),
    }));
  });
}

/** Arquivo local → URL. Com módulo JS ou mapa de importação, por http (o Chrome não carrega módulo de file://). */
async function urlDoArquivo(abs) {
  const html = fs.readFileSync(abs, "utf8");
  if (!/<script\b[^>]*type\s*=\s*["']?(module|importmap)/i.test(html)) return { url: "file://" + abs.split(path.sep).map(encodeURIComponent).join("/"), fechar: async () => {} };
  let raiz = path.dirname(abs);
  for (let i = 0; i < 2 && /(?:src|href)\s*=\s*["']\.\.\//i.test(html); i++) raiz = path.dirname(raiz);
  const srv = await servirPasta(raiz);
  return { url: srv.url + path.relative(raiz, abs).split(path.sep).map(encodeURIComponent).join("/"), fechar: srv.fechar };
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
  // (só suspeitos: o CONFIRMAR, depois, rola até cada um e espera a animação)
  out.invisiveis = todos.filter((el) => {
    if (!el.innerText || el.innerText.trim().length < 3) return false;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== "none" && r.height > 0 && parseFloat(s.opacity) < 0.05;
  }).filter((el, _, xs) => !xs.some((o) => o !== el && o.contains(el))).slice(0, 12)
    .map((el) => { el.setAttribute("data-contexos-suspeito", ""); return nome(el); });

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
  // linha longa demais: caracteres por linha renderizada, nos blocos de texto corrido
  out.linhasLongas = [];
  if (!celular) {
    for (const el of todos.filter((e) => /^(P|LI|DD|BLOCKQUOTE)$/.test(e.tagName) && visivel(e) && e.innerText.trim().length > 160)) {
      const faixa = document.createRange();
      faixa.selectNodeContents(el);
      const linhas = new Set([...faixa.getClientRects()].filter((r) => r.width > 2).map((r) => Math.round(r.top / 4))).size;
      const porLinha = el.innerText.trim().length / Math.max(1, linhas);
      if (linhas >= 2 && porLinha > 80) out.linhasLongas.push(`${nome(el)} (~${Math.round(porLinha)} por linha)`);
    }
  }

  // título colado no bloco de cima: o espaço acima do título tem que ser maior que o de baixo,
  // senão a seção parece legenda da anterior
  out.titulosColados = [];
  const irmao = (el, lado) => {
    for (let s = el[lado]; s; s = s[lado]) { const r = s.getBoundingClientRect(); if (getComputedStyle(s).display !== "none" && r.width >= 1 && r.height >= 1) return s; }
    return null;
  };
  for (const h of document.querySelectorAll("h2, h3")) {
    if (!visivel(h)) continue;
    let antes = irmao(h, "previousElementSibling");
    const depois = irmao(h, "nextElementSibling");
    if (!antes || !depois) continue;
    const r = h.getBoundingClientRect();
    let topo = r.top;
    // rótulo curto colado em cima do título faz parte do título (o impeccable chama de "eyebrow fold")
    const ra = antes.getBoundingClientRect(), lh = parseFloat(getComputedStyle(antes).lineHeight) || parseFloat(getComputedStyle(antes).fontSize) * 1.3;
    if ((antes.innerText || "").trim().length <= 60 && ra.height <= lh * 1.6 && r.top - ra.bottom <= 28) {
      topo = ra.top;
      antes = irmao(antes, "previousElementSibling");
      if (!antes) continue;
    }
    const acima = topo - antes.getBoundingClientRect().bottom, abaixo = depois.getBoundingClientRect().top - r.bottom;
    if (abaixo < 6 || abaixo > 160) continue;
    const colado = acima < abaixo * 0.75 && abaixo - acima >= 12;
    const igualSobreTexto = !colado && acima <= abaixo + 0.5 && antes.tagName === "P" && (antes.innerText || "").trim().length > 80;
    if (colado || igualSobreTexto) out.titulosColados.push(`${h.tagName.toLowerCase()} "${h.innerText.trim().slice(0, 36)}" (${Math.round(acima)}px acima, ${Math.round(abaixo)}px abaixo)`);
  }

  out.h1 = document.querySelectorAll("h1").length;
  out.altura = document.documentElement.scrollHeight;
  return out;
}

/** Roda no navegador: rola até cada suspeito de invisível e espera a animação. Página que
 *  esconde o bloco de novo quando ele sai da tela não é defeito; bloco que nunca aparece é. */
const CONFIRMAR_INVISIVEIS = `(async () => {
  const nome = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : "");
  const fica = [];
  for (const el of document.querySelectorAll("[data-contexos-suspeito]")) {
    el.scrollIntoView({ block: "center" });
    await new Promise((r) => setTimeout(r, 700));
    // entrada com atraso declarado (data-atraso, transition-delay) ganha mais um tempo
    if (parseFloat(getComputedStyle(el).opacity) < 0.05) await new Promise((r) => setTimeout(r, 1500));
    if (parseFloat(getComputedStyle(el).opacity) < 0.05) fica.push(nome(el));
    el.removeAttribute("data-contexos-suspeito");
  }
  scrollTo(0, 0); await new Promise((r) => setTimeout(r, 400));
  return fica.slice(0, 5);
})()`;

/** Roda no navegador: rola tela por tela e procura texto com outra camada por cima. */
const ENCOBERTOS = `(async () => {
  const fixo = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === "fixed" || p === "sticky") return true; } return false; };
  const nome = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : "");
  const comTexto = [...document.body.querySelectorAll("h1,h2,h3,h4,p,li,a,button,span,label,dd,figcaption,blockquote")]
    .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length >= 3) && !fixo(el)
      && !(el.closest("details:not([open])") && !el.closest("summary")) && !el.closest("[aria-hidden=true]"));
  // cobre de verdade: imagem, vídeo, canvas, svg, fundo opaco, ou outro texto por cima
  // (a caixa vazia de um <svg> não cobre nada: só o desenho dentro dele; texto só cobre onde há letra)
  // (imagem que pode ter transparência, PNG, WebP, SVG, ou com mix-blend-mode, e canvas decorativo não contam:
  //  o elementFromPoint não enxerga o pixel transparente, e o texto atrás continua legível)
  const opaco = (el, x, y) => { if (/^(VIDEO|IFRAME)$/i.test(el.tagName)) return true;
    if (el.tagName === "CANVAS") return false;
    if (el.tagName === "IMG") return /[.]jpe?g([?#]|$)|^data:image[/]jpeg/i.test(el.currentSrc || el.src) && getComputedStyle(el).mixBlendMode === "normal";
    if (el.tagName.toLowerCase() === "svg") return false;
    if (el instanceof SVGElement) return true;
    const s = getComputedStyle(el); const a = (s.backgroundColor.match(/[\\d.]+/g) || []).map(Number);
    if (s.backgroundImage !== "none" || (a.length === 3 || (a.length === 4 && a[3] > 0.5))) return true;
    const f = document.createRange(); f.selectNodeContents(el);
    return [...f.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom); };
  const soLeitor = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width <= 2 || r.height <= 2 || (s.clip && s.clip !== "auto") || /inset\\(50%/.test(s.clipPath); };
  /** Quem cobre a primeira linha do texto (2 de 3 pontos), ou null. */
  function coberto(el, soNaTela) {
    const faixa = document.createRange(); faixa.selectNodeContents(el);
    const linha = [...faixa.getClientRects()].find((r) => r.width > 8 && r.height > 4);
    if (!linha || (soNaTela && (linha.top < 0 || linha.bottom > innerHeight)) || soLeitor(el)) return null;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || parseFloat(s.opacity) < 0.05) return null;
    const pontos = [linha.left + 4, (linha.left + linha.right) / 2, linha.right - 4].map((x) => [x, (linha.top + linha.bottom) / 2]);
    let cobertos = 0, quem = null;
    for (const [x, yy] of pontos) {
      const topo = document.elementFromPoint(x, yy);
      if (!topo || topo === el || el.contains(topo) || topo.contains(el) || fixo(topo) || !opaco(topo, x, yy)) continue;
      cobertos++; quem = topo;
    }
    return cobertos >= 2 ? nome(quem) : null;
  }
  const achados = new Map();
  const passo = innerHeight * 0.9;
  for (let y = 0, n = 0; y < document.documentElement.scrollHeight && n < 60; y += passo, n++) {
    scrollTo(0, y); await new Promise((r) => setTimeout(r, 200));
    for (const el of comTexto) {
      if (achados.has(el)) continue;
      const quem = coberto(el, true);
      if (quem) achados.set(el, quem);
    }
  }
  // confirmação: animação de entrada no meio do caminho cobre o vizinho por um instante. Só
  // fica o que continua coberto com a página parada em cima dele
  const fica = [];
  for (const el of [...achados.keys()].slice(0, 12)) {
    el.scrollIntoView({ block: "center" });
    await new Promise((r) => setTimeout(r, 1200));
    const quem = coberto(el, false);
    if (quem) fica.push(nome(el) + " embaixo de " + quem);
  }
  scrollTo(0, 0);
  return fica.slice(0, 6);
})()`;

// ─────────────────────────── uma largura ───────────────────────────

async function verEm(nav, url, largura, pastaSaida, base) {
  const celular = largura < 700;
  const altura = celular ? TELAS.celular.altura : TELAS.computador.altura;
  const { targetId } = await nav.enviar("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await nav.enviar("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => nav.enviar(m, p, sessionId);
  // consulta dentro da página com teto de tempo: página que trava não trava a conferência
  const avaliar = (expression, ms = 90000) => {
    let relogio;
    return Promise.race([
      s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }),
      new Promise((ok) => { relogio = setTimeout(() => ok({ exceptionDetails: { text: `passou de ${ms / 1000} s` } }), ms); }),
    ]).finally(() => clearTimeout(relogio));
  };
  try {
    await s("Page.enable");
    // aba nova nasce escondida no Chrome sem janela, e aba escondida tem cronômetro congelado
    await s("Page.bringToFront");
    await s("Emulation.setFocusEmulationEnabled", { enabled: true });
    await s("Emulation.setDeviceMetricsOverride", { width: largura, height: altura, deviceScaleFactor: 1, mobile: celular });
    if (celular) await s("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    const carregou = nav.esperar("Page.loadEventFired", sessionId, 45000);
    const nav0 = await s("Page.navigate", { url });
    if (nav0.errorText) throw new Error(`não abriu ${url}: ${nav0.errorText}`);
    await carregou;
    await avaliar("document.fonts.ready.then(() => true)", 30000);
    await avaliar(ROLAR);
    const r = await s("Runtime.evaluate", { expression: `(${medirPagina.toString()})(${celular}, ${largura}, ${altura})`, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`a medição falhou dentro da página: ${r.exceptionDetails.text}`);
    const med = r.result.value;
    if (med.invisiveis.length) {
      const c = await avaliar(CONFIRMAR_INVISIVEIS);
      if (!c.exceptionDetails) med.invisiveis = c.result.value;
    }
    const enc = await avaliar(ENCOBERTOS);
    med.encobertos = enc.exceptionDetails ? [] : enc.result.value;
    await avaliar("new Promise((r) => setTimeout(r, 300))", 10000);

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
    if (m.invisiveis.length) erro(`texto que continua invisível mesmo com a página parada em cima dele (animação de entrada que não dispara): ${m.invisiveis.join(", ")}`);
    if (m.encobertos.length) erro(`texto encoberto por outra camada (não dá pra ler): ${m.encobertos.join("; ")}`);
    if (m.cta === null) aviso("nenhum botão de chamada pra ação encontrado");
    else if (r.celular && !m.cta.naDobra) aviso(`o primeiro botão de chamada está em ${m.cta.topo}px: abaixo da primeira tela do celular (${r.altura}px)`);
    else if (r.celular) ok("botão de chamada na primeira tela");
    if (r.celular && m.corrido && m.textoMiudo) aviso(`${m.textoMiudo} de ${m.corrido} bloco(s) de texto corrido abaixo de 15px no celular`);
    if (r.celular && m.alvosPequenos.length) aviso(`alvo de toque menor que 44px: ${m.alvosPequenos.join(", ")}`);
    if (m.semMedida && !r.celular) aviso(`${m.semMedida} imagem(ns) sem width e height no HTML: a página pula enquanto carrega`);
    if (m.pesadas.length && !r.celular) aviso(`imagem muito maior que o espaço dela: ${m.pesadas.join(", ")}`);
    if (m.h1 !== 1 && !r.celular) aviso(`${m.h1} h1 na página (o certo é um)`);
    if (m.linhasLongas.length >= 2) aviso(`${m.linhasLongas.length} blocos com linha longa demais pra ler (mais de 80 caracteres): ${m.linhasLongas.slice(0, 4).join(", ")}. max-width: 65ch no texto`);
    if (m.titulosColados.length >= 2) aviso(`${m.titulosColados.length} títulos mais perto do bloco de cima que do próprio conteúdo: ${m.titulosColados.slice(0, 3).join("; ")}. Abrir espaço acima do título`);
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
  let url, fecharServidor = async () => {};
  if (/^https?:\/\//i.test(alvo)) url = alvo;
  else {
    const abs = path.resolve(alvo);
    if (!fs.existsSync(abs)) morrer(`arquivo não existe: ${alvo}`);
    ({ url, fechar: fecharServidor } = await urlDoArquivo(abs));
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
    await fecharServidor();
    morrer(e.message);
  }
  await nav.fechar();
  await fecharServidor();
  const erros = relatar(res);
  console.log(`\nFotos em: ${pastaSaida}`);
  console.log("Olhar a primeira tela de cada tamanho e a página inteira contra templates/design/anti-generico.md antes de entregar.\n");
  process.exit(erros ? 1 : 0);
}

module.exports = { medirPagina, abrirNavegador, servirPasta, urlDoArquivo, pausa, ROLAR };
if (require.main === module) main().catch((e) => morrer(e.message));
