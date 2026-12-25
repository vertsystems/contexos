#!/usr/bin/env node
/**
 * Contex OS — gerar-png.js
 * HTML → um PNG por slide, no tamanho exato, conferido. É o passo do /carrossel
 * que transforma o `carrossel.html` nos arquivos que vão pro Instagram.
 *
 * Uso:
 *   node scripts/gerar-png.js <carrossel.html> [--saida <pasta>] [--tamanho 1080x1350]
 *                             [--seletor .slide] [--prefixo slide] [--margem 60]
 *
 *   --saida     pasta dos PNGs (padrão: a pasta do HTML). Nasce se não existir
 *   --tamanho   tamanho que cada slide tem que ter: 1080x1350 (carrossel, padrão),
 *               1080x1920 (story, TikTok), 1080x1080 (quadrado). Slide de outro
 *               tamanho é erro: o Instagram corta ou põe tarja
 *   --seletor   o que é um slide (padrão: .slide). Post único: --seletor body
 *   --prefixo   nome dos arquivos: slide-01.png, slide-02.png… (padrão: slide)
 *   --margem    distância mínima do texto até a borda, em px (padrão: 60; 0 desliga)
 *
 * Existe porque o caminho antigo pedia `npm install playwright` e o download de um
 * Chromium de uns 150 MB na primeira vez, mais um render.js escrito à mão a cada
 * carrossel. Aqui é o Chrome que já está na máquina, falando pelo mesmo canal
 * interno do `ver-pagina.js`, sem instalar nada. E porque foto de slide conferida
 * a olho deixa passar o que se mede: título que estourou a caixa, fonte da marca
 * que não carregou e caiu na do sistema, foto de fundo com o caminho errado.
 *
 * Erro (sai com código 1): nenhum slide no HTML, slide fora do tamanho, texto que
 * sai do slide ou é cortado pela caixa, imagem quebrada, fonte que não carregou.
 * Aviso: texto mais perto da borda que a margem, PNG acima de 2 MB.
 *
 * Sempre em escala 1: o Instagram reduz tudo pra 1080 de largura, então 2160 px só
 * deixa o arquivo pesado (perto do limite de 8 MB da API da Meta) e lento pro celular.
 *
 * Node 18+, sem dependência. Precisa de Chrome, Chromium, Edge ou Brave.
 */

const fs = require("fs");
const path = require("path");
const { acharNavegador } = require("./impressao.js");
const { abrirNavegador, urlDoArquivo, pausa } = require("./ver-pagina.js");

let problemas = 0;
const ok = (m) => console.log(`  ✓ ${m}`);
const erro = (m) => { problemas++; console.log(`  ✖ ${m}`); };
const aviso = (m) => console.log(`  ⚠ ${m}`);
const info = (m) => console.log(`  · ${m}`);

/** Caminho curto quando está abaixo da pasta atual; inteiro quando não está (escada de ../ não ajuda ninguém). */
const curto = (p) => { const r = path.relative(process.cwd(), p); return !r ? "." : r.startsWith("..") ? p : r; };

function morrer(msg, dica) {
  console.error(`\n✖ ${msg}`);
  if (dica) console.error(`\n  ${dica}\n`);
  process.exit(1);
}

function opcoes(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const prox = argv[i + 1];
      if (prox !== undefined && !prox.startsWith("--")) { o[a.slice(2)] = prox; i++; } else o[a.slice(2)] = true;
    } else o._.push(a);
  }
  return o;
}

/** Largura e altura gravadas no cabeçalho do PNG (IHDR): a prova do tamanho, sem abrir a imagem. */
function tamanhoPNG(buf) {
  if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") return null;
  return { largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20) };
}

/**
 * Roda dentro da página. Mede cada slide e o que só existe renderizado. Vai como
 * função (toString), não como texto: barra invertida dentro de texto de modelo
 * some no caminho, e foi assim que uma checagem do ver-pagina ficou morta.
 */
function medirSlides(seletor, margem) {
  const slides = [...document.querySelectorAll(seletor)];
  const sx = window.scrollX, sy = window.scrollY;
  const textoDe = (el) => (el.innerText || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
  const res = slides.map((s, i) => {
    const r = s.getBoundingClientRect();
    const caixa = { x: r.left + sx, y: r.top + sy, largura: r.width, altura: r.height };
    const fora = [], cortado = [], colado = [];
    const andar = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
    const vistos = new Set();
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement;
      if (el.closest("[aria-hidden=\"true\"]")) continue;   // enfeite que vaza de propósito
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue;
      const g = document.createRange();
      g.selectNodeContents(n);
      for (const t of g.getClientRects()) {
        if (t.width < 1 || t.height < 1) continue;
        const dx = Math.min(t.left - r.left, r.right - t.right);
        const dy = Math.min(t.top - r.top, r.bottom - t.bottom);
        if (dx < -1 || dy < -1) { if (!vistos.has(el)) { vistos.add(el); fora.push(textoDe(el)); } break; }
        if (margem > 0 && Math.min(dx, dy) < margem && !vistos.has(el)) { vistos.add(el); colado.push(`${textoDe(el)} (${Math.max(0, Math.round(Math.min(dx, dy)))}px)`); break; }
      }
    }
    // caixa com overflow escondido e conteúdo maior que ela: o texto some sem aviso
    for (const el of s.querySelectorAll("*")) {
      if (el.closest("[aria-hidden=\"true\"]")) continue;
      const cs = getComputedStyle(el);
      if (!/hidden|clip/.test(cs.overflow + cs.overflowY + cs.overflowX) || !textoDe(el)) continue;
      if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) cortado.push(textoDe(el));
    }
    const imagens = [...s.querySelectorAll("img")].filter((im) => !im.complete || im.naturalWidth === 0).map((im) => im.getAttribute("src") || "(sem src)");
    const fundos = [s, ...s.querySelectorAll("*")]
      .flatMap((el) => [...getComputedStyle(el).backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => m[1]))
      .filter((u) => u.startsWith("file:"));
    return { i: i + 1, caixa, fora, cortado: [...new Set(cortado)], colado, imagens, fundos };
  });
  const fontesFalharam = [...new Set([...document.fonts].filter((f) => f.status === "error").map((f) => f.family.replace(/["']/g, "")))];
  const fontes = [...new Set(slides.flatMap((s) => [...s.querySelectorAll("h1,h2,h3,p,span,strong")].slice(0, 6))
    .map((el) => getComputedStyle(el).fontFamily.split(",")[0].replace(/["']/g, "").trim()))];
  return { slides: res, fontesFalharam, fontes };
}

async function main() {
  const o = opcoes(process.argv.slice(2));
  const html = o._[0];
  if (!html || o.ajuda) {
    const fonte = fs.readFileSync(__filename, "utf8");
    console.log(fonte.slice(fonte.indexOf("/**") + 3, fonte.indexOf("*/")).replace(/^ \* ?/gm, "").trim());
    process.exit(html ? 0 : 1);
  }
  const abs = path.resolve(html);
  if (!fs.existsSync(abs)) morrer(`não achei ${html}`);
  const [largura, altura] = String(o.tamanho && o.tamanho !== true ? o.tamanho : "1080x1350").split(/[x×]/i).map(Number);
  if (!largura || !altura) morrer(`tamanho inválido: ${o.tamanho}`, "Use largura x altura, por exemplo --tamanho 1080x1350");
  const seletor = o.seletor && o.seletor !== true ? String(o.seletor) : ".slide";
  const prefixo = o.prefixo && o.prefixo !== true ? String(o.prefixo) : "slide";
  const margem = o.margem !== undefined && o.margem !== true ? Number(o.margem) : 60;
  const saida = path.resolve(o.saida && o.saida !== true ? o.saida : path.dirname(abs));

  const chrome = acharNavegador();
  if (!chrome) morrer("Não achei Chrome, Chromium, Edge nem Brave nessa máquina.", "Instale um deles (o Chrome resolve: google.com/chrome) e rode de novo.");

  console.log(`\nPNG: ${curto(abs)} → ${curto(saida)}/ (${largura}×${altura}, seletor ${seletor})\n`);
  const nav = abrirNavegador(chrome);
  const alvo = await urlDoArquivo(abs);
  const escritos = [];
  try {
    const { targetId } = await nav.enviar("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await nav.enviar("Target.attachToTarget", { targetId, flatten: true });
    const s = (m, p) => nav.enviar(m, p, sessionId);
    const avaliar = async (expression, ms = 60000) => {
      let relogio;
      const r = await Promise.race([
        s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }),
        new Promise((ok) => { relogio = setTimeout(() => ok({ exceptionDetails: { text: `passou de ${ms / 1000} s` } }), ms); }),
      ]).finally(() => clearTimeout(relogio));
      if (r.exceptionDetails) throw new Error(`a página travou ou deu erro: ${r.exceptionDetails.text}`);
      return r.result.value;
    };
    await s("Page.enable");
    await s("Page.bringToFront");   // aba escondida tem cronômetro congelado
    await s("Emulation.setDeviceMetricsOverride", { width: largura, height: altura, deviceScaleFactor: 1, mobile: false });
    const carregou = nav.esperar("Page.loadEventFired", sessionId, 45000);
    const ida = await s("Page.navigate", { url: alvo.url });
    if (ida.errorText) throw new Error(`não abriu ${alvo.url}: ${ida.errorText}`);
    await carregou;
    await avaliar("document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => null)))).then(() => true)");
    await pausa(250);
    const med = await avaliar(`(${medirSlides.toString()})(${JSON.stringify(seletor)}, ${margem})`);

    if (!med.slides.length) {
      erro(`nenhum elemento "${seletor}" no HTML. O molde do /carrossel põe cada slide num <div class="slide">; post único: --seletor body`);
      return;
    }
    if (med.fontesFalharam.length) erro(`fonte não carregou e caiu na do sistema: ${med.fontesFalharam.join(", ")} (sem internet a fonte do Google não vem; conferir o link)`);
    else ok(`fontes em uso: ${med.fontes.join(", ") || "do sistema"}`);

    fs.mkdirSync(saida, { recursive: true });
    for (const sl of med.slides) {
      const nome = `${prefixo}-${String(sl.i).padStart(2, "0")}.png`;
      const { x, y } = sl.caixa;
      const w = Math.round(sl.caixa.largura), h = Math.round(sl.caixa.altura);
      const quem = `${nome}`;
      const tamanhoErrado = w !== largura || h !== altura;
      if (tamanhoErrado) erro(`${quem}: o slide mede ${w}×${h}, e o pedido é ${largura}×${altura}. Conferir width/height do ${seletor} no CSS`);
      for (const t of sl.fora) erro(`${quem}: texto saindo do slide: "${t}"`);
      for (const t of sl.cortado) erro(`${quem}: texto cortado pela caixa (overflow escondido): "${t}"`);
      for (const im of sl.imagens) erro(`${quem}: imagem quebrada: ${im}`);
      for (const u of sl.fundos) {
        let arq = null;
        try { arq = new URL(u).pathname; arq = decodeURIComponent(process.platform === "win32" ? arq.slice(1) : arq); } catch {}
        if (arq && !fs.existsSync(arq)) erro(`${quem}: foto de fundo não existe: ${path.basename(arq)} (o caminho no CSS é relativo ao HTML)`);
      }
      if (sl.colado.length) aviso(`${quem}: texto a menos de ${margem}px da borda: ${sl.colado.slice(0, 3).join("; ")}`);

      const { data } = await s("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x, y, width: w, height: h, scale: 1 } });
      const buf = Buffer.from(data, "base64");
      const arq = path.join(saida, nome);
      fs.writeFileSync(arq, buf);
      escritos.push(arq);
      const t = tamanhoPNG(buf);
      if (buf.length > 2 * 1024 * 1024) aviso(`${quem}: ${(buf.length / 1048576).toFixed(1)} MB; acima de 2 MB quase sempre é foto de fundo sem otimizar`);
      if (!tamanhoErrado && t && (t.largura !== largura || t.altura !== altura)) erro(`${quem}: o arquivo saiu com ${t.largura}×${t.altura}`);
    }
    await nav.enviar("Target.closeTarget", { targetId }).catch(() => {});
  } finally {
    await alvo.fechar();
    await nav.fechar();
  }
  if (escritos.length) info(`${escritos.length} PNG(s) em ${curto(saida)}/: ${escritos.map((a) => path.basename(a)).join(", ")}`);
}

if (require.main === module) {
  main()
    .then(() => {
      console.log(problemas ? `\n${problemas} problema(s) encontrado(s).` : "\nTudo certo.");
      process.exitCode = problemas ? 1 : 0;
    })
    .catch((e) => morrer(e.message));
}

module.exports = { medirSlides, tamanhoPNG };
