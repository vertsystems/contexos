/**
 * Contex OS — generico.js
 * Os sinais de "cara de IA" que dá pra pegar lendo o HTML e o CSS de uma página.
 * Quem chama é o `node scripts/verificar.js generico <arquivo.html>`; a lista em
 * prosa, com o porquê de cada item, é `templates/design/anti-generico.md`.
 *
 * Existe porque a lista anti-genérico era conferida lendo, e "número não se
 * confere lendo" vale pra isso também: transition: all, gradiente roxo, fonte
 * de reflexo e entrada ao rolar em todo bloco passam por qualquer revisão
 * apressada e não passam por um regex.
 *
 * Origem das regras (créditos e licenças em templates/design/creditos.md):
 *   - a lista anti-genérico do próprio Contex OS;
 *   - o detector do impeccable (github.com/pbakaus/impeccable, Apache-2.0):
 *     limiares de texto em gradiente, paleta roxa, brilho, faixa lateral, sombra
 *     dura, espaçamento monótono, curva com quique, ilustração montada com
 *     formas e fontes de reflexo. Lógica reescrita em JavaScript, adaptada;
 *   - taste-skill (github.com/Leonxlnx/taste-skill, MIT), skills do Emil
 *     Kowalski (github.com/emilkowalski/skills, MIT) e ui-ux-pro-max
 *     (github.com/nextlevelbuilder/ui-ux-pro-max-skill, MIT): entrada ao rolar,
 *     hover só com mouse, 100svh, botão de envio desabilitado.
 *
 * Nível: "erro" é o que a lista anti-genérico proíbe e o que mais de uma fonte
 * reprova; "aviso" é sinal que pode ser escolha da marca. Escolha declarada se
 * registra no próprio arquivo, e aí a regra vira "aceito":
 *   <!-- contexos:generico-ok fonte-reflexo, fundo-creme: fonte e fundo da marca -->
 *
 * Node 18+, sem dependência.
 */

// ─────────────────────────── CSS com contexto ───────────────────────────

/** Regras do CSS com o @media/@keyframes em volta. [{ sel, decls, ctx }] */
function blocosCSS(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [], pilha = [];
  let ini = 0;
  for (let j = 0; j < css.length; j++) {
    const c = css[j];
    if (c === "{") {
      // CSS aninhado: o que vem antes do bloco interno é declaração do bloco de fora
      let trecho = css.slice(ini, j);
      const corte = trecho.lastIndexOf(";");
      if (pilha.length && corte >= 0) { pilha[pilha.length - 1].decls += trecho.slice(0, corte + 1); trecho = trecho.slice(corte + 1); }
      pilha.push({ prel: trecho.trim(), decls: "" });
      ini = j + 1;
    } else if (c === "}") {
      const bloco = pilha.pop();
      if (!bloco) { ini = j + 1; continue; }
      bloco.decls += css.slice(ini, j);
      if (bloco.prel && !bloco.prel.startsWith("@") && /\S/.test(bloco.decls)) {
        const ctx = pilha.filter((p) => p.prel.startsWith("@")).map((p) => p.prel).join(" ");
        for (const sel of bloco.prel.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean)) out.push({ sel, decls: bloco.decls, ctx });
      }
      ini = j + 1;
    } else if (c === ";" && !pilha.length) ini = j + 1;   // @import, @charset
  }
  return out;
}

function cssDe(html) {
  const regras = [];
  for (const st of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) regras.push(...blocosCSS(st[1]));
  for (const m of html.matchAll(/<([a-z][\w-]*)\b[^>]*\sstyle\s*=\s*(["'])([\s\S]*?)\2/gi)) regras.push({ sel: `${m[1].toLowerCase()}[style]`, decls: m[3], ctx: "" });
  return regras;
}

const valor = (decls, prop) => {
  const m = decls.match(new RegExp(`(?:^|[;{\\s])${prop}\\s*:\\s*([^;}]+)`, "i"));
  return m ? m[1].trim() : null;
};

// ─────────────────────────── cor ───────────────────────────

const NOMES_COR = { black: "#000000", white: "#ffffff" };

/** Cores de um trecho de CSS: [{ r, g, b, a, txt }] (hex, rgb(a), black/white). */
function coresDe(txt) {
  const out = [];
  for (const m of txt.matchAll(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)|\b(black|white)\b/gi)) {
    let r, g, b, a = 1;
    if (m[1]) {
      let h = m[1];
      if (h.length <= 4) h = h.split("").map((c) => c + c).join("");
      [r, g, b] = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
      if (h.length === 8) a = parseInt(h.substr(6, 2), 16) / 255;
    } else if (m[2] !== undefined) {
      [r, g, b] = [m[2], m[3], m[4]].map(Number);
      if (m[5] !== undefined) a = m[5].endsWith("%") ? parseFloat(m[5]) / 100 : Number(m[5]);
    } else {
      const h = NOMES_COR[m[6].toLowerCase()].slice(1);
      [r, g, b] = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
    }
    out.push({ r, g, b, a, txt: m[0] });
  }
  return out;
}

function hsl({ r, g, b }) {
  const [R, G, B] = [r, g, b].map((x) => x / 255);
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s, l };
}

const colorida = (c) => Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) >= 30;

// Hex que aparecem em página gerada sem direção (impeccable, html_patterns.rs).
const ROXOS_IA = new Set(["7c3aed", "8b5cf6", "a855f7", "9333ea", "7e22ce", "6d28d9", "6366f1", "764ba2", "667eea", "4f46e5", "818cf8"]);

// ─────────────────────────── HTML em árvore ───────────────────────────

const VAZIOS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

function atributos(bruto) {
  const a = {};
  for (const m of bruto.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) a[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return a;
}

/** Árvore mínima: só o necessário pra saber quem é irmão e quem está dentro de quem. */
function arvore(html) {
  const limpo = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, "");
  const raiz = { tag: "#raiz", attrs: {}, classes: [], filhos: [], texto: "" };
  const pilha = [raiz];
  let pos = 0;
  for (const m of limpo.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g)) {
    const txt = limpo.slice(pos, m.index);
    if (txt.trim()) pilha[pilha.length - 1].filhos.push({ tag: "#texto", texto: txt.replace(/\s+/g, " ") });
    pos = m.index + m[0].length;
    const tag = m[2].toLowerCase();
    if (m[1]) {
      const i = pilha.map((n) => n.tag).lastIndexOf(tag);
      if (i > 0) pilha.length = i;
      continue;
    }
    const topo = pilha[pilha.length - 1];
    if ((tag === "p" || tag === "li") && topo.tag === tag) pilha.pop();
    const attrs = atributos(m[3]);
    const no = { tag, attrs, classes: (attrs.class || "").split(/\s+/).filter(Boolean), filhos: [], pai: pilha[pilha.length - 1] };
    pilha[pilha.length - 1].filhos.push(no);
    if (!VAZIOS.has(tag) && !m[3].trim().endsWith("/")) pilha.push(no);
  }
  return raiz;
}

const elementos = (no) => no.filhos.filter((f) => f.tag !== "#texto");
const textoDe = (no) => (no.tag === "#texto" ? no.texto : no.filhos.map(textoDe).join(" ")).replace(/\s+/g, " ").trim();
function* todos(no) { for (const f of elementos(no)) { yield f; yield* todos(f); } }

function casa(sel, no) {
  const s = (sel.split(/\s+|>|\+|~/).filter(Boolean).pop() || "").replace(/::?[a-z-]+(\([^)]*\))?/gi, "");
  if (!s || s === "*") return false;
  const tag = (s.match(/^[a-z][a-z0-9]*/i) || [])[0];
  if (tag && tag.toLowerCase() !== no.tag) return false;
  const cls = [...s.matchAll(/\.([\w-]+)/g)].map((x) => x[1]);
  if (!tag && !cls.length) return false;
  return cls.every((c) => no.classes.includes(c));
}

const declsDe = (regras, no) => regras.filter((r) => !r.ctx.includes("keyframes") && casa(r.sel, no)).map((r) => r.decls).join(";");

// ─────────────────────────── as regras ───────────────────────────

const FONTES_REFLEXO = ["inter", "roboto", "open sans", "lato", "montserrat", "poppins", "space grotesk", "plus jakarta sans",
  "dm sans", "dm serif display", "outfit", "syne", "fraunces", "instrument serif", "instrument sans", "ibm plex sans",
  "ibm plex serif", "playfair display", "lora", "cormorant", "cormorant garamond", "newsreader"];

const CTA_VAZIO = new Set(["saiba mais", "clique aqui", "descubra", "explore", "confira"]);
const EMOJI = /\p{Extended_Pictographic}/u;
const NAO_EMOJI = /[✓✔✗✕★☆→←↑↓©®™]/u;

function px(v) {
  const m = String(v).match(/(-?[\d.]+)(px|rem|em)?/);
  if (!m) return null;
  return m[2] === "rem" || m[2] === "em" ? parseFloat(m[1]) * 16 : parseFloat(m[1]);
}

/** Camadas de box-shadow/text-shadow: [{ x, y, blur, inset, cor }] */
function sombras(v) {
  return v.split(/,(?![^(]*\))/).map((camada) => {
    const cor = coresDe(camada)[0] || null;
    const semCor = camada.replace(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\b(black|white)\b/gi, " ");
    const nums = [...semCor.matchAll(/(-?[\d.]+)(px|rem|em)?/g)].map((m) => px(m[0]));
    return { x: nums[0] || 0, y: nums[1] || 0, blur: nums[2] || 0, inset: /inset/i.test(camada), cor };
  });
}

function analisarHtml(html) {
  const achados = [];
  const achar = (id, nivel, msg, exemplos = []) => achados.push({ id, nivel, msg, exemplos: exemplos.slice(0, 4) });
  const regras = cssDe(html);
  const tela = regras.filter((r) => !/\bprint\b/.test(r.ctx));
  const css = tela.map((r) => `${r.sel}{${r.decls}}`).join("\n");
  const raiz = arvore(html);
  const nos = [...todos(raiz)];
  const vars = {};
  for (const r of regras) for (const m of r.decls.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) vars[m[1]] = m[2].trim();
  const resolver = (v) => String(v || "").replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_, n, f) => vars[n] || f || "");

  // ── cor e superfície ──
  const textoGradiente = tela.filter((r) => /background-clip\s*:\s*text/i.test(r.decls) && /gradient\(/i.test(resolver(r.decls)));
  if (textoGradiente.length) achar("texto-gradiente", "erro", "texto pintado com gradiente (background-clip: text): o enfeite que mais denuncia página gerada", textoGradiente.map((r) => r.sel));

  const todasCores = coresDe(resolver(css));
  const roxosIa = [...new Set(todasCores.map((c) => c.txt.toLowerCase().replace("#", "")).filter((h) => ROXOS_IA.has(h)))];
  if (roxosIa.length) achar("roxo-ia", "erro", `cor da paleta roxa-índigo padrão de IA: #${roxosIa.join(", #")}`);
  else {
    const violetas = [...new Set(todasCores.filter((c) => { const x = hsl(c); return x.h >= 255 && x.h <= 295 && x.s >= 0.45 && x.l >= 0.25 && x.l <= 0.75 && c.a > 0.3; }).map((c) => c.txt))];
    if (violetas.length) achar("violeta", "aviso", `violeta/índigo na paleta (${violetas.slice(0, 3).join(", ")}): é o matiz que mais denuncia geração automática; só se vier da marca`);
  }

  const gradSaturado = [];
  for (const r of tela) for (const g of resolver(r.decls).matchAll(/(linear|radial|conic)-gradient\(([^;]*?)\)(?=\s*[,;]|\s*$)/gi)) {
    const cs = coresDe(g[2]).filter((c) => { const x = hsl(c); return x.s >= 0.5 && x.l >= 0.2 && x.l <= 0.8 && c.a > 0.3; });
    const hs = cs.map((c) => hsl(c).h);
    if (hs.length >= 2 && Math.max(...hs) - Math.min(...hs) >= 40) gradSaturado.push(r.sel);
  }
  if (gradSaturado.length) achar("gradiente-saturado", "aviso", "gradiente entre duas cores saturadas de matizes diferentes", gradSaturado);

  const brilhos = [], durasSombra = [];
  for (const r of tela) for (const p of ["box-shadow", "text-shadow"]) {
    const v = valor(r.decls, p);
    if (!v || /none/i.test(v)) continue;
    for (const s of sombras(resolver(v))) {
      if (!s.inset && !s.x && !s.y && s.blur >= 12 && s.cor && colorida(s.cor) && s.cor.a >= 0.25) brilhos.push(r.sel);
      if (!s.inset && s.blur === 0 && Math.max(Math.abs(s.x), Math.abs(s.y)) >= 4 && p === "box-shadow") durasSombra.push(r.sel);
    }
  }
  if (brilhos.length) achar("brilho", "aviso", "brilho colorido em volta do elemento (glow)", [...new Set(brilhos)]);
  if (durasSombra.length) achar("sombra-dura", "aviso", "sombra dura deslocada sem desfoque: o visual neo-brutalista que virou molde", [...new Set(durasSombra)]);

  const fundoDe = (sel) => tela.filter((r) => new RegExp(`^(${sel})$`, "i").test(r.sel)).map((r) => resolver(valor(r.decls, "background-color") || valor(r.decls, "background") || "")).filter(Boolean).pop();
  const fundo = coresDe(fundoDe("html|body|:root") || "")[0];
  if (fundo && fundo.r < 24 && fundo.g < 24 && fundo.b < 24 && !fundo.r && !fundo.g && !fundo.b)
    achar("preto-puro", "aviso", "fundo preto puro (#000): off-black com matiz (#0E1116, #121212) parece escolhido");
  if (fundo && Math.min(fundo.r, fundo.g, fundo.b) >= 209 && fundo.r >= fundo.g && fundo.g >= fundo.b && fundo.r - fundo.b >= 6 && fundo.r - fundo.b <= 48)
    achar("fundo-creme", "aviso", "fundo creme: com serifa de título e acento terracota, é um dos quatro looks que denunciam IA. Ok se a cor vier do lugar ou da marca do cliente");

  if (/feTurbulence|fractalNoise/i.test(html)) achar("grao", "aviso", "grão/ruído de textura por SVG: enfeite de molde; negócio que não é de tecnologia fica chapado");
  const vidros = tela.filter((r) => /backdrop-filter\s*:\s*[^;]*blur/i.test(r.decls));
  if (vidros.length >= 3) achar("vidro", "aviso", `vidro fosco (backdrop-filter) em ${vidros.length} regras: vidro em tudo é molde`, vidros.map((r) => r.sel));

  const faixas = tela.filter((r) => {
    const b = valor(r.decls, "border-left") || valor(r.decls, "border-right") || valor(r.decls, "border-inline-start");
    if (!b || !/solid/i.test(b) || (px(b) || 0) < 2) return false;
    const cor = coresDe(resolver(b))[0];
    return cor && colorida(cor) && /border-radius\s*:\s*[1-9]/i.test(r.decls);
  });
  if (faixas.length) achar("faixa-lateral", "aviso", "caixa arredondada com faixa colorida de um lado só: o aviso/destaque de molde", faixas.map((r) => r.sel));

  const listras = tela.filter((r) => /repeating-(linear|radial)-gradient/i.test(r.decls) && !/progress|barra/i.test(r.sel));
  if (listras.length || (css.match(/\d{1,3}px\s*,\s*transparent\s+\d{1,3}px/gi) || []).length >= 2)
    achar("fundo-grade", "aviso", "fundo listrado ou quadriculado desenhado em CSS", listras.map((r) => r.sel));

  const elevaDupla = tela.filter((r) => {
    const b = valor(r.decls, "border");
    const s = valor(r.decls, "box-shadow");
    return b && /solid/i.test(b) && s && !/none/i.test(s) && sombras(resolver(s)).some((x) => x.blur >= 24);
  });
  if (elevaDupla.length) achar("borda-e-sombra", "aviso", "borda e sombra larga no mesmo elemento: elevação se declara uma vez, borda OU sombra", elevaDupla.map((r) => r.sel));

  // ── tipografia ──
  const familias = new Set();
  for (const r of tela) { const f = valor(resolver(r.decls), "font-family"); if (f) familias.add(f.split(",")[0].replace(/["']/g, "").trim().toLowerCase()); }
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'\s>]+)/gi))
    for (const f of m[1].matchAll(/family=([^&:]+)/g)) familias.add(decodeURIComponent(f[1].replace(/\+/g, " ")).trim().toLowerCase());
  const reflexo = [...familias].filter((f) => FONTES_REFLEXO.includes(f));
  if (reflexo.length) achar("fonte-reflexo", "aviso", `fonte de reflexo, a que sai quando ninguém escolhe: ${reflexo.join(", ")}. Só se for a fonte da marca`);

  const olhos = [];
  for (const no of nos) {
    if (!/^h[1-3]$/.test(no.tag) || !no.pai) continue;
    const irmaos = elementos(no.pai);
    const ant = irmaos[irmaos.indexOf(no) - 1];
    if (!ant || !/^(p|span|div|small|strong|em)$/.test(ant.tag)) continue;
    const t = textoDe(ant);
    if (t.length < 2 || t.length > 34) continue;
    const d = declsDe(tela, ant);
    if (/text-transform\s*:\s*uppercase/i.test(d) && /letter-spacing\s*:\s*(0?\.\d+em|[1-9][\d.]*px)/i.test(d)) olhos.push(`${t} → ${no.tag}`);
  }
  if (olhos.length) achar("olho-caixa-alta", "aviso", "rótulo em caixa alta espaçada acima do título (o \"olho\"): em página, rótulo em caixa de frase ou nenhum", olhos);

  // "01 · Presença", "02 / Sobre": número e rótulo juntos fazendo papel de olho
  const olhoNumerado = [...html.matchAll(/>\s*(0[1-9])\s*[\/·—–.|-]\s*([A-Za-zÀ-ÿ][^<]{0,30})</g)].map((m) => `${m[1]} ${m[2].trim()}`);
  if (olhoNumerado.length >= 2) achar("numeracao-secao", "erro", "numeração decorativa como olho de seção (\"01 · Sobre\"): o olho nomeia o assunto, não enumera", olhoNumerado);
  // "01" sozinho ao lado do título de cada passo: a ordem pode ser informação
  const zeroEsquerda = nos.filter((no) => !elementos(no).length && /^0[1-9]$/.test(textoDe(no)) && no.pai && elementos(no.pai).some((f) => /^h[2-5]$/.test(f.tag) || f.tag === "p"));
  if (zeroEsquerda.length >= 3) achar("numero-zero-esquerda", "aviso", `${zeroEsquerda.length} números com zero à esquerda (01, 02…) ao lado de título: se a ordem importa, <ol> com 1, 2, 3; se não importa, tirar`);

  const brItalico = [...html.matchAll(/<h[12][^>]*>(?:(?!<\/h[12]>)[\s\S])*<br\s*\/?>(?:(?!<\/h[12]>)[\s\S])*<(em|i)\b[^>]*>[^<]{1,40}<\/\1>\s*<\/h[12]>/gi)];
  if (brItalico.length) achar("titulo-quebra-italico", "aviso", "título quebrado com <br> e a última palavra em itálico");

  const tracking = tela.filter((r) => { const v = valor(r.decls, "letter-spacing"); return v && ((/em/.test(v) && parseFloat(v) <= -0.05) || (/px/.test(v) && parseFloat(v) <= -3)); });
  if (tracking.length) achar("tracking-extremo", "aviso", "letter-spacing muito negativo: abaixo de −0.04em as letras colam, ainda mais em fonte sem eixo óptico", tracking.map((r) => `${r.sel} ${valor(r.decls, "letter-spacing")}`));

  const justificado = tela.filter((r) => /text-align\s*:\s*justify/i.test(r.decls) && !/hyphens\s*:\s*auto/i.test(r.decls));
  if (justificado.length) achar("justificado", "aviso", "texto justificado sem hifenização: abre rio de espaço entre as palavras no celular", justificado.map((r) => r.sel));

  // ── layout ──
  const cartoes = [];
  for (const no of [raiz, ...nos]) {
    const fs = elementos(no);
    if (fs.length < 3 || fs.length > 4) continue;
    const cls = fs[0].classes.join(" ");
    if (!cls || !fs.every((f) => f.classes.join(" ") === cls && f.tag === fs[0].tag)) continue;
    if (fs.every((f) => [...todos(f)].some((x) => /^h[2-5]$/.test(x.tag)) && [...todos(f)].some((x) => x.tag === "svg" || x.tag === "img" || EMOJI.test(textoDe(x)))))
      cartoes.push(`${fs.length}× .${fs[0].classes[0]}`);
  }
  if (cartoes.length) achar("cards-iguais", "aviso", "fileira de cards iguais (ícone + título + texto): o layout de benefícios mais genérico que existe", cartoes);

  const classeCard = new Set();
  for (const r of tela) {
    const d = r.decls;
    if ((/(^|[;\s])border\s*:\s*[^;]*solid/i.test(d) || (valor(d, "box-shadow") && !/none/i.test(valor(d, "box-shadow")))) && /border-radius\s*:\s*[1-9]/i.test(d))
      for (const c of r.sel.matchAll(/\.([\w-]+)$/g)) classeCard.add(c[1]);
  }
  const caixa = (no) => /^(div|article|section|li|aside|figure)$/.test(no.tag) && no.classes.some((c) => classeCard.has(c));
  const aninhados = nos.filter((no) => caixa(no) && (() => { for (let p = no.pai; p; p = p.pai) if (p.classes && caixa(p)) return true; return false; })());
  if (aninhados.length) achar("card-em-card", "aviso", "card dentro de card: no máximo um nível de caixa", aninhados.map((n) => `.${n.classes[0]}`));

  const espacos = [];
  for (const r of tela) for (const m of r.decls.matchAll(/(?:^|[;\s])(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z]+)?\s*:\s*([^;]+)/gi))
    for (const v of m[1].split(/\s+/)) { const n = px(v); if (n && n > 0 && /px|rem/.test(v)) espacos.push(Math.round(n / 4) * 4); }
  if (espacos.length >= 10) {
    const cont = {};
    for (const e of espacos) cont[e] = (cont[e] || 0) + 1;
    const dominante = Math.max(...Object.values(cont));
    if (dominante / espacos.length > 0.6 && Object.keys(cont).length <= 3)
      achar("espacamento-monotono", "aviso", `espaçamento monótono: ${Object.keys(cont).length} valor(es) em ${espacos.length} declarações. Entre blocos pede mais espaço que dentro do bloco`);
  }

  const centro = tela.filter((r) => /text-align\s*:\s*center/i.test(r.decls) && /(^|\s)(body|main|section|h1|h2|h3|p|header)\b|\.(hero|secao|section|container|titulo)/i.test(r.sel));
  if (centro.length >= 4) achar("tudo-centralizado", "aviso", `${centro.length} regras centralizam título, parágrafo ou seção: tudo centralizado é o primeiro sinal de molde`, centro.map((r) => r.sel));

  const caixinhas = nos.filter((no) => {
    if (!elementos(no).some((f) => f.tag === "svg") && !EMOJI.test(textoDe(no))) return false;
    const d = declsDe(tela, no);
    const w = px(valor(d, "width") || ""), h = px(valor(d, "height") || "");
    return w && h && w >= 32 && w <= 96 && Math.abs(w - h) <= 8 && /border-radius/i.test(d) && /background|border\s*:/i.test(d);
  });
  if (caixinhas.length >= 3) achar("icone-em-caixinha", "aviso", `${caixinhas.length} ícones dentro de quadradinho com fundo, acima de título: o enfeite de lista de benefícios gerada`);

  for (const m of html.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/gi)) {
    const corpo = m[2].replace(/<defs[\s\S]*?<\/defs>/gi, "");
    const formas = (corpo.match(/<(rect|circle|ellipse|polygon)\b/gi) || []).length;
    const fills = new Set((corpo.match(/fill\s*=\s*["']([^"']+)["']/gi) || []).map((x) => x.toLowerCase()));
    const textos = (corpo.match(/<text\b/gi) || []).length;
    const tam = atributos(m[1]);
    const w = px(tam.width || (tam.viewbox || "").split(/\s+/)[2] || ""), h = px(tam.height || (tam.viewbox || "").split(/\s+/)[3] || "");
    if (formas >= 8 && fills.size >= 3 && textos <= 2 && (!w || w >= 200) && (!h || h >= 200)) {
      achar("ilustracao-improvisada", "aviso", "ilustração montada com formas geométricas no próprio SVG: sai com cara de clip-art; sem imagem real, a resposta é layout tipográfico");
      break;
    }
  }

  // ── movimento ──
  const tudo = tela.filter((r) => /transition\s*:\s*(all\b|[\d.]+m?s\b)|transition-property\s*:\s*all\b/i.test(r.decls));
  if (tudo.length) achar("transition-all", "erro", "transition sem propriedade (all): anima o que ninguém pediu. Listar transform e opacity", tudo.map((r) => r.sel));

  if (/scale\(\s*0(\.0*)?\s*(,\s*0(\.0*)?\s*)?\)/i.test(css)) achar("scale-zero", "erro", "scale(0): o elemento nasce do nada e o olho lê como falha. Mínimo 0.92, com opacidade");

  const temMovimento = /@keyframes|animation\s*:|transition\s*:/i.test(css);
  const reduzido = regras.some((r) => /prefers-reduced-motion\s*:\s*reduce/i.test(r.ctx));
  if (temMovimento && !reduzido) achar("sem-reduced-motion", "erro", "tem movimento e nenhum bloco @media (prefers-reduced-motion: reduce)");
  if (regras.some((r) => /prefers-reduced-motion\s*:\s*reduce/i.test(r.ctx) && /^\*|^\*,|^html \*/.test(r.sel) && /0\.01ms|:\s*0s/i.test(r.decls)))
    achar("reduced-motion-zera", "aviso", "o bloco de redução de movimento zera tudo: o certo é tirar deslocamento e escala e manter um fade curto de opacidade (templates/design/movimento.md)");

  const revela = new Set(tela.filter((r) => /opacity\s*:\s*0(\.0*)?\s*(;|$)/i.test(r.decls) && /transform|translate/i.test(r.decls)).flatMap((r) => [...r.sel.matchAll(/\.([\w-]+)/g)].map((x) => x[1])));
  const marcados = nos.filter((no) => no.classes.some((c) => revela.has(c))).length;
  if (marcados >= 3 && /IntersectionObserver|addEventListener\(\s*["']scroll/.test(html))
    achar("revelar-ao-rolar", "erro", `${marcados} blocos aparecem conforme a página rola: segura o conteúdo de quem rola rápido e é o movimento mais reconhecível de página gerada. Uma entrada só, no herói`);

  // transform: none e o que mora no bloco de redução de movimento estão DESLIGANDO movimento
  const hoverMove = tela.filter((r) => /:hover/.test(r.sel) && /transform\s*:\s*(?!none)/i.test(r.decls)
    && !/hover\s*:\s*hover/i.test(r.ctx) && !/prefers-reduced-motion/i.test(r.ctx));
  if (hoverMove.length) achar("hover-sem-mouse", "aviso", "hover que move o elemento fora de @media (hover: hover) and (pointer: fine): no celular o toque deixa o efeito preso", hoverMove.map((r) => r.sel));

  const hoverLayout = tela.filter((r) => /:hover/.test(r.sel) && /(^|[;\s])(padding|margin|border-width|font-weight|width|height|top|left)\s*:/i.test(r.decls));
  if (hoverLayout.length) achar("hover-mexe-layout", "aviso", "hover que muda tamanho, espaço ou peso: o vizinho é empurrado e a página treme", hoverLayout.map((r) => r.sel));

  const quiques = [...css.matchAll(/cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/gi)].filter((m) => [m[2], m[4]].some((y) => +y < -0.1 || +y > 1.1));
  if (quiques.length || /@keyframes\s+[\w-]*(bounce|elastic|wobble|jiggle|spring|quique)/i.test(css))
    achar("quique", "aviso", "curva com quique (passa do ponto e volta): envelhece rápido em peça de negócio");

  const infinitos = tela.filter((r) => /infinite/i.test(r.decls) && !/spin|gira|rota|load|carreg|progress|skeleton|esqueleto|shimmer/i.test(`${r.sel} ${r.decls}`));
  if (infinitos.length || /<marquee/i.test(html))
    achar("animacao-infinita", "aviso", "animação infinita (pulsar, brilhar, letreiro): roda uma vez ou sai; botão de WhatsApp pulsando sem parar cansa", infinitos.map((r) => r.sel));

  const vh = tela.filter((r) => /(^|[;\s])(min-)?height\s*:\s*100vh/i.test(r.decls));
  if (vh.length) achar("altura-100vh", "aviso", "altura em 100vh: no celular passa da tela por causa da barra do navegador. Usar 100svh", vh.map((r) => r.sel));

  // ── conteúdo ──
  const comEmoji = nos.filter((no) => /^(button|a|li|h[1-6]|nav)$/.test(no.tag) && elementos(no).every((f) => !/^(li|ul|ol)$/.test(f.tag)))
    .map(textoDe).filter((t) => EMOJI.test(t.replace(new RegExp(NAO_EMOJI.source, "gu"), "")));
  if (comEmoji.length) achar("emoji-icone", "erro", `${comEmoji.length} emoji fazendo papel de ícone em botão, link, título ou lista`, comEmoji.map((t) => t.slice(0, 40)));

  if (/lorem ipsum|dolor sit amet/i.test(html)) achar("lorem", "erro", "lorem ipsum sobrevivendo na peça");

  const visivel = textoDe(raiz);
  const linhasPonto = nos.filter((no) => /^(p|span|div|li|small)$/.test(no.tag) && !elementos(no).length && (textoDe(no).match(/·/g) || []).length >= 2);
  if (linhasPonto.length) achar("ponto-medio", "aviso", "ponto-médio (·) como separador em série: no máximo um por linha", linhasPonto.map((n) => textoDe(n).slice(0, 50)));

  const ctas = nos.filter((no) => (no.tag === "a" || no.tag === "button") && CTA_VAZIO.has(textoDe(no).toLowerCase().replace(/[^\p{L}\s]/gu, "").trim()));
  if (ctas.length) achar("cta-vazio", "aviso", `botão que não diz o que acontece: ${[...new Set(ctas.map(textoDe))].join(", ")}. Verbo + resultado ("Pedir orçamento no WhatsApp")`);

  const redondos = [...visivel.matchAll(/\+\s?\d[\d.]*\s*(mil\s+)?(clientes|alunos|alunas|pacientes|empresas|pedidos|projetos|famílias)|\b\d{2,3}\s?%\s*de\s*(satisfação|aprovação|clientes satisfeitos)/gi)];
  if (redondos.length) achar("prova-redonda", "aviso", "número de prova sem fonte por perto: só com dado real, e com data (\"312 alunas, dez/2026\")", redondos.map((m) => m[0]));

  if (/<(button|input)\b[^>]*type\s*=\s*["']?submit["']?[^>]*\sdisabled\b/i.test(html))
    achar("envio-desabilitado", "aviso", "botão de enviar já nasce desabilitado: esconde o que falta preencher. Deixar habilitado e dizer o que falta ao enviar");

  achados.push(...analisar3d(html, nos));
  return achados;
}

/**
 * Peça 3D (three.js). Só olha página que usa 3D. Quem usa o runtime do Contex
 * (templates/design/3d/cena.js, posto pelo `tres.js embutir`) já tem pausa, densidade e
 * movimento reduzido resolvidos; aí sobra conferir versão, imagem de reserva e quantidade.
 * Regras em templates/design/3d.md; vêm do kit three.js do taste-skill (MIT).
 */
function analisar3d(html, nos) {
  const achados = [];
  const achar = (id, nivel, msg, exemplos = []) => achados.push({ id, nivel, msg, exemplos: exemplos.slice(0, 4) });
  const js = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join("\n");
  const fontes = [...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => m[1]).join("\n");
  const hosts = nos.filter((no) => "data-cena" in no.attrs);
  const usa3d = hosts.length > 0 || /from\s*["']three["']|import\(\s*["']three["']|\bTHREE\.|three(@[\w.^~-]+)?\/build\/three|WebGLRenderer/.test(js + fontes);
  if (!usa3d) return achados;
  const runtime = /config\.pecas\[|montarTudo\s*\(/.test(js) || /cena\.js["']/.test(js);

  const urls = [...(js + fontes).matchAll(/(?:https?:)?\/\/(?:unpkg\.com|cdn\.jsdelivr\.net\/npm|esm\.sh|cdn\.skypack\.dev|ga\.jspm\.io\/npm:)\/?three(@[^/"'\s]*)?(?=[/"'\s])/g)];
  const soltas = urls.filter((m) => !/^@\d+\.\d+\.\d+$/.test(m[1] || "")).map((m) => m[0]);
  if (soltas.length) achar("3d-versao-solta", "erro", "three.js sem versão exata (latest, faixa ou nenhuma): a biblioteca muda debaixo da página e quebra sem aviso. Fixar three@0.185.0 (`node scripts/tres.js embutir`)", [...new Set(soltas)]);
  const mapa = (html.match(/<script\b[^>]*type\s*=\s*["']?importmap["']?[^>]*>([\s\S]*?)<\/script>/i) || [])[1] || "";
  const scriptCdn = /<script\b[^>]*src\s*=\s*["']https?:\/\/[^"']*three[^"']*["'][^>]*>/i.exec(html);
  if ((/https?:\/\/[^"']*three/.test(mapa) && !/"integrity"\s*:/.test(mapa)) || (scriptCdn && !/\bintegrity\s*=/.test(scriptCdn[0])))
    achar("3d-sem-integridade", "aviso", "three.js de CDN sem hash de integridade: se o arquivo for trocado no caminho, a página roda o que vier. O `tres.js embutir` põe o hash no mapa");

  if (!runtime) {
    const temLaco = /requestAnimationFrame|setAnimationLoop/.test(js);
    const io = /IntersectionObserver/.test(js), aba = /visibilitychange|document\.hidden/.test(js);
    if (temLaco && !io && !aba) achar("3d-sem-pausa", "erro", "laço de desenho sem pausa: continua desenhando fora da tela e com a aba escondida, e esquenta o celular. IntersectionObserver + visibilitychange (ou o runtime do Contex)");
    else if (temLaco && (!io || !aba)) achar("3d-sem-pausa", "aviso", `laço de desenho pausa só ${io ? "fora da tela" : "com a aba escondida"}: falta ${io ? "visibilitychange" : "IntersectionObserver"}`);
    if (temLaco && !/prefers-reduced-motion/.test(js)) achar("3d-sem-reduced-motion", "erro", "cena 3D em movimento sem olhar prefers-reduced-motion: quem pediu menos movimento leva o giro na cara. Mostrar a imagem parada");
    if (!/poster|reserva|fallback|webglcontextlost/i.test(html)) achar("3d-sem-reserva", "aviso", "sem imagem de reserva pro 3D: sem WebGL, sem conexão com o CDN ou com movimento reduzido a área fica vazia");
  }
  if (/setPixelRatio\(\s*(?:window\.)?devicePixelRatio\s*\)/.test(js)) achar("3d-dpr-solto", "aviso", "setPixelRatio(devicePixelRatio) sem teto: num celular de densidade 3 desenha nove vezes os pixels. Math.min(devicePixelRatio, 1.5)");

  for (const h of hosts) {
    const imgs = [...todos(h)].filter((n) => n.tag === "img" && n.classes.includes("cena-poster"));
    if (!imgs.length) achar("3d-sem-reserva", "aviso", `peça 3D "${h.attrs["data-cena"]}" sem <img class="cena-poster">: sem WebGL ou com movimento reduzido a área fica vazia. \`node scripts/tres.js poster\` faz a imagem`);
    else if (!imgs.some((i) => (i.attrs.alt || "").trim())) achar("3d-sem-descricao", "aviso", `a imagem de reserva da peça "${h.attrs["data-cena"]}" está sem alt: o canvas é mudo pra leitor de tela, o alt é o que diz o que é o objeto`);
  }

  const enfeites = [...js.matchAll(/TorusKnotGeometry|IcosahedronGeometry|new\s+(?:THREE\.)?Points\b|PointsMaterial|MeshDistortMaterial|\bparticles?\b/gi)].map((m) => m[0]);
  if (enfeites.length) achar("3d-enfeite", "aviso", "3D de enfeite (forma flutuante, partículas, bolha distorcida): é o 3D de IA. A peça mostra o produto real, o lugar ou o aparelho por dentro, ou não entra", [...new Set(enfeites)]);
  if (/TextGeometry|FontLoader|troika-three-text/.test(js)) achar("3d-texto", "aviso", "texto dentro do WebGL: não se seleciona, não se traduz, leitor de tela não lê e borra no celular. Título e rótulo ficam em HTML por cima do canvas");
  const renderers = (js.match(/new\s+(?:THREE\.)?WebGLRenderer\b/g) || []).length;
  if (hosts.length > 1 || (!runtime && renderers > 1)) achar("3d-mais-de-uma", "aviso", `${Math.max(hosts.length, renderers)} peças 3D na página: uma por página. Cada uma é um contexto WebGL a mais na memória do celular`);
  return achados;
}

/** Regras aceitas no próprio arquivo: <!-- contexos:generico-ok id, id: motivo --> */
function aceitas(html) {
  const out = new Map();
  for (const m of html.matchAll(/<!--\s*contexos:generico-ok\s+([\w\s,-]+?)(?::\s*([\s\S]*?))?\s*-->/g))
    for (const id of m[1].split(/[\s,]+/).filter(Boolean)) out.set(id, (m[2] || "").trim());
  return out;
}

module.exports = { analisarHtml, aceitas, blocosCSS, coresDe, hsl, FONTES_REFLEXO, ROXOS_IA };
