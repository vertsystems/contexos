#!/usr/bin/env node
/**
 * Contex OS — direcao.js
 * Ponto de partida de direção visual por ramo de negócio: estilo, paleta, par de fontes,
 * ordem de seções e o que evitar, já passado pelo filtro anti-genérico do Contex.
 *
 * Uso:
 *   node scripts/direcao.js "<o negócio em poucas palavras>"     (ex.: "padaria artesanal")
 *   node scripts/direcao.js "<busca>" --em estilo|tipografia|landing|ux|grafico|segmento [--n 5]
 *   node scripts/direcao.js "<busca>" --json
 *
 * Os dados são do ui-ux-pro-max (194 ramos, 89 estilos, 74 pares de fonte, 34 padrões de
 * página, 141 regras de usabilidade, 25 tipos de gráfico), traduzidos em
 * templates/design/dados/. Existe porque a base é boa em dizer o que cada ramo precisa
 * (padaria: cardápio, horário e endereço à vista; clínica: confiança e agendamento), mas as
 * paletas e estilos dela são os padrões do Tailwind que fazem a cara de IA: índigo de SaaS,
 * vidro fosco, brilho no botão. Então tudo que sai daqui passa pelos mesmos critérios do
 * `verificar.js generico`: cor roxa de IA e violeta, fonte de reflexo, vidro, brilho,
 * gradiente, e contraste medido. O que não passa aparece marcado, não escondido.
 *
 * Direção visual é ponto de partida, nunca a resposta: a cor e a fonte da marca, quando
 * existem (identidade/tokens.css), vencem. Ver templates/design/briefing-visual.md.
 *
 * Node 18+, sem dependência.
 */

const fs = require("fs");
const path = require("path");
const { hsl, FONTES_REFLEXO, ROXOS_IA } = require("./generico.js");

const DADOS = path.join(__dirname, "..", "templates", "design", "dados");
const carregar = (n) => JSON.parse(fs.readFileSync(path.join(DADOS, `${n}.json`), "utf8")).itens;

// ─────────────────────────── busca (BM25) ───────────────────────────

const PARADAS = new Set("a o e de da do das dos em no na nos nas para pra por com um uma uns umas que se ao aos the and of for to in on with my meu minha sua seu".split(" "));
const normal = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
function tokens(s) {
  return normal(s).split(/[^a-z0-9]+/).filter((t) => t.length > 1 && !PARADAS.has(t))
    .map((t) => (t.length > 4 && t.endsWith("s") ? t.slice(0, -1) : t));
}

/** docs: [{ item, texto }] → função de busca. k1 1,2 e b 0,75, o padrão de BM25. */
function indice(docs) {
  const tf = docs.map((d) => { const m = new Map(); for (const t of tokens(d.texto)) m.set(t, (m.get(t) || 0) + 1); return m; });
  const len = tf.map((m) => [...m.values()].reduce((a, b) => a + b, 0));
  const media = len.reduce((a, b) => a + b, 0) / Math.max(1, len.length);
  const df = new Map();
  for (const m of tf) for (const t of m.keys()) df.set(t, (df.get(t) || 0) + 1);
  const N = docs.length;
  return (consulta, n = 5) => {
    const q = [...new Set(tokens(consulta))];
    return docs.map((d, i) => {
      let nota = 0;
      for (const t of q) {
        const f = tf[i].get(t);
        if (!f) continue;
        const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
        nota += (idf * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * len[i]) / media));
      }
      return { item: d.item, nota };
    }).filter((r) => r.nota > 0).sort((a, b) => b.nota - a.nota).slice(0, n);
  };
}

const vezes = (s, k) => Array(k).fill(s).join(" ");
const TEXTO = {
  segmento: (s) => [vezes(s.nome, 3), vezes(s.nome_en, 2), vezes(s.palavras.join(" "), 2), s.cuidados, s.cor_foco].join(" "),
  estilo: (e) => [vezes(e.nome, 2), e.nome_en, (e.apelidos || []).join(" "), vezes(e.palavras.join(" "), 2), e.bom_para, e.efeitos].join(" "),
  tipografia: (t) => [t.nome, t.nome_en, t.titulo, t.texto, t.clima.join(" "), vezes(t.bom_para, 2), t.categoria].join(" "),
  landing: (l) => [vezes(l.nome, 2), l.nome_en, (l.apelidos || []).join(" "), vezes(l.palavras.join(" "), 2), l.conversao].join(" "),
  ux: (u) => [vezes(u.problema, 2), u.categoria, u.descricao, u.fazer, u.nao_fazer, u.plataforma].join(" "),
  grafico: (g) => [vezes(g.dado, 2), vezes(g.palavras.join(" "), 2), g.grafico, g.quando].join(" "),
};
const ARQ = { segmento: "segmentos", estilo: "estilos", tipografia: "tipografia", landing: "landing", ux: "ux", grafico: "graficos" };

// ─────────────────────────── filtro anti-genérico ───────────────────────────

const rgb = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim()); if (!m) return null; const n = parseInt(m[1], 16); return { r: n >> 16, g: (n >> 8) & 255, b: n & 255 }; };
const lumin = ({ r, g, b }) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
function contraste(a, b) {
  const x = rgb(a), y = rgb(b);
  if (!x || !y) return null;
  const [l1, l2] = [lumin(x), lumin(y)].sort((p, q) => q - p);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
}

/** O que o `verificar.js generico` acusaria nesta cor. */
function alertaCor(h) {
  const c = rgb(h);
  if (!c) return null;
  const hex = h.replace("#", "").toLowerCase();
  if (ROXOS_IA.has(hex)) return "roxo-ia";
  const { h: matiz, s, l } = hsl(c);
  if (matiz >= 255 && matiz <= 295 && s >= 0.45 && l >= 0.25 && l <= 0.75) return "violeta";
  if (Math.min(c.r, c.g, c.b) >= 209 && c.r >= c.g && c.g >= c.b && c.r - c.b >= 6 && c.r - c.b <= 48) return "fundo-creme";
  if (hex === "000000") return "preto-puro";
  return null;
}

function avaliarPaleta(p) {
  const alertas = [];
  for (const k of ["primaria", "secundaria", "destaque", "fundo", "cartao", "foco"]) {
    const a = alertaCor(p[k]);
    if (a && !(a === "fundo-creme" && !["fundo", "cartao"].includes(k)) && !(a === "preto-puro" && k !== "fundo"))
      alertas.push({ id: a, onde: k, cor: p[k] });
  }
  const pares = [["texto", "fundo", 4.5], ["texto_suave", "fundo", 4.5], ["sobre_primaria", "primaria", 4.5], ["texto_cartao", "cartao", 4.5], ["sobre_destaque", "destaque", 3]];
  const contrastes = pares.map(([a, b, min]) => ({ par: `${a} sobre ${b}`, razao: contraste(p[a], p[b]), minimo: min }))
    .map((c) => ({ ...c, passa: c.razao !== null && c.razao >= c.minimo }));
  return { alertas, contrastes, ia: alertas.some((a) => a.id === "roxo-ia" || a.id === "violeta") };
}

const SINAIS = [
  [/glass|frosted|backdrop|vidro/i, "vidro"],
  [/aurora|gradient mesh|vaporwave|chromatic|holograph|iridescent|iridescente/i, "gradiente-saturado"],
  [/neon|glow|brilho|cyberpunk|hud|sci-fi/i, "brilho"],
  [/neubrutal|neo ?brutal/i, "sombra-dura"],
  [/noise|grain|ru[ií]do|gr[aã]o/i, "grao"],
  [/ai-native|purple|roxo|violet/i, "violeta"],
  [/parallax|revela|reveal|scroll-trigger|fade-in on scroll/i, "revelar-ao-rolar"],
  [/particle|part[ií]cula|blob/i, "3d-enfeite"],
  [/neumorph/i, "contraste baixo (sombra no lugar da borda)"],
];
/** Sinais anti-genéricos num texto livre (nome, efeitos, css de um estilo). "Sem gradiente",
 *  "no gradients" e "avoid glow" são o contrário do sinal e não contam. */
function sinais(txt) {
  const out = new Set();
  for (const [re, id] of SINAIS) {
    const g = new RegExp(re.source, "gi");
    for (const m of String(txt || "").matchAll(g)) {
      const antes = String(txt).slice(Math.max(0, m.index - 32), m.index);
      if (/\b(no|not|without|avoid|sem|nada de|evitar|evite|nunca|zero)\s+(\S+\s+){0,3}$/i.test(antes)) continue;
      out.add(id);
      break;
    }
  }
  return [...out];
}

const reflexo = (fonte) => FONTES_REFLEXO.includes(String(fonte).toLowerCase().trim());

// ─────────────────────────── direção de um ramo ───────────────────────────

function direcao(consulta, n = 3) {
  const seg = carregar("segmentos"), est = carregar("estilos"), tip = carregar("tipografia"), lan = carregar("landing");
  const achados = indice(seg.map((s) => ({ item: s, texto: TEXTO.segmento(s) })))(consulta, n);
  if (!achados.length) return null;
  const s = achados[0].item;
  const porNome = (nome) => est.find((e) => [e.nome_en, ...(e.apelidos || [])].some((x) => normal(x) === normal(nome)));
  const nomesEstilo = [...new Set([...s.estilo.split(/\s*\+\s*/), ...s.estilos_secundarios].map((x) => x.trim()).filter(Boolean))];
  const estilos = nomesEstilo.map((nome) => {
    const e = porNome(nome);
    const alerta = sinais([nome, e?.css, e?.efeitos, e?.nome_en].join(" "));
    return { nome: e ? e.nome : nome, nome_en: nome, bom_para: e?.bom_para || "", nao_usar: e?.nao_usar || "", alerta };
  });
  const tipoBusca = indice(tip.map((t) => ({ item: t, texto: TEXTO.tipografia(t) })));
  const pares = tipoBusca(`${s.nome} ${s.palavras.slice(0, 4).join(" ")} ${s.clima_tipo}`, 40);
  const corte = (pares[0]?.nota || 0) * 0.5;
  const limpos = pares.filter((r) => r.nota >= corte && !reflexo(r.item.titulo) && !reflexo(r.item.texto) && !/noto (sans|serif) (jp|kr|tc|sc|arabic|thai|hebrew)|naskh/i.test(`${r.item.titulo} ${r.item.texto}`));
  const lanBusca = indice(lan.map((l) => ({ item: l, texto: TEXTO.landing(l) })));
  const pagina = lan.find((l) => [l.nome_en, ...(l.apelidos || [])].some((x) => normal(x) === normal(s.padrao_landing)))
    || (lanBusca(s.padrao_landing, 1)[0] || {}).item || null;
  return {
    consulta,
    segmento: s,
    outros: achados.slice(1).map((a) => a.item.nome),
    estilos,
    paleta: { cores: s.paleta, nota: s.nota_paleta, ...avaliarPaleta(s.paleta) },
    tipografia: { pares: limpos.slice(0, 3).map((r) => r.item), barrados: pares.length - limpos.length },
    pagina: pagina && { ...pagina, alerta: sinais(`${pagina.efeitos} ${pagina.cor}`) },
    efeitosAlerta: sinais(s.efeitos),
  };
}

// ─────────────────────────── saída ───────────────────────────

function imprimirDirecao(d) {
  const L = (s = "") => console.log(s);
  const s = d.segmento;
  L(`\nDIREÇÃO VISUAL: "${d.consulta}"`);
  L(`\nRamo mais próximo: ${s.nome}${d.outros.length ? `   (também perto: ${d.outros.join(", ")})` : ""}`);
  L(`  Precisa ter: ${s.cuidados}`);
  if (s.regras?.must_have?.length) L(`  Obrigatório: ${s.regras.must_have.map((x) => x.replace(/^constraint:/, "").replace(/-/g, " ")).join(", ")}`);
  L(`  Evitar: ${s.evitar}`);
  L(`  Clima: cor ${s.clima_cor.toLowerCase()}; tipo ${s.clima_tipo.toLowerCase()}`);

  L("\nESTILO");
  for (const e of d.estilos) {
    if (e.alerta.length) L(`  ✗ ${e.nome}: barrado pelo anti-genérico [${e.alerta.join(", ")}]`);
    else L(`  ✓ ${e.nome}${e.bom_para ? `: bom para ${e.bom_para.toLowerCase()}` : ""}${e.nao_usar ? `. Não usar em ${e.nao_usar.toLowerCase()}` : ""}`);
  }
  if (d.estilos.every((e) => e.alerta.length)) L("  Nenhum estilo da base passou: seguir templates/design/briefing-visual.md (direção de arte a partir do lugar e do produto)");

  const p = d.paleta;
  L(`\nPALETA DA BASE (ponto de partida; a cor da marca vence)${p.ia ? "  ✗ CARA DE IA: não usar como está" : ""}`);
  const c = p.cores;
  L(`  primária ${c.primaria} · secundária ${c.secundaria} · destaque ${c.destaque} · fundo ${c.fundo} · texto ${c.texto}`);
  if (p.nota) L(`  ${p.nota}`);
  for (const a of p.alertas) L(`  ⚠ ${a.onde} ${a.cor}: [${a.id}]${a.id === "fundo-creme" ? " só se a cor vier do lugar ou da marca" : a.id === "roxo-ia" || a.id === "violeta" ? " é o matiz que mais denuncia página gerada; trocar" : ""}`);
  for (const k of p.contrastes) L(`  ${k.passa ? "✓" : "✗"} contraste ${k.par}: ${k.razao}:1 (mínimo ${k.minimo})`);

  L("\nFONTES (pares da base sem fonte de reflexo)");
  if (!d.tipografia.pares.length) L("  nenhum par da base passou: usar a tabela de templates/design/qualidade-visual.md");
  for (const t of d.tipografia.pares) L(`  · ${t.titulo} (título) + ${t.texto} (texto): ${t.clima.slice(0, 4).join(", ")}. ${t.bom_para}`);
  if (d.tipografia.barrados) L(`  (${d.tipografia.barrados} par(es) parecidos barrados por fonte de reflexo: Inter, Poppins, Playfair Display e afins)`);

  if (d.pagina) {
    L(`\nPÁGINA: ${d.pagina.nome}`);
    L(`  Ordem: ${d.pagina.ordem.join(" → ")}`);
    L(`  Chamada: ${d.pagina.cta}`);
    L(`  Conversão: ${d.pagina.conversao}`);
    if (d.pagina.alerta.length) L(`  ⚠ efeitos sugeridos pela base que o Contex barra: [${d.pagina.alerta.join(", ")}] (${d.pagina.efeitos})`);
  }
  if (d.efeitosAlerta.length) L(`  ⚠ efeitos do ramo que o Contex barra: [${d.efeitosAlerta.join(", ")}] (${s.efeitos})`);
  L("\nDepois: escolher na mão (templates/design/briefing-visual.md), e conferir a página com verificar.js generico e ver-pagina.js.");
  L("Dados: ui-ux-pro-max (MIT), traduzidos; créditos em templates/design/creditos.md.\n");
}

function imprimirLista(em, achados) {
  console.log(`\n${achados.length} resultado(s) em ${em}:\n`);
  for (const { item: x } of achados) {
    if (em === "estilo") { const a = sinais([x.nome_en, x.css, x.efeitos].join(" ")); console.log(`${a.length ? "✗" : "·"} ${x.nome}${a.length ? ` [${a.join(", ")}]` : ""}\n    bom para: ${x.bom_para}\n    não usar: ${x.nao_usar}\n    checklist: ${x.checklist.join("; ")}\n`); }
    else if (em === "tipografia") console.log(`${reflexo(x.titulo) || reflexo(x.texto) ? "✗ (fonte de reflexo)" : "·"} ${x.titulo} + ${x.texto}: ${x.clima.join(", ")}\n    ${x.bom_para}. ${x.notas}\n`);
    else if (em === "landing") console.log(`· ${x.nome}\n    ${x.ordem.join(" → ")}\n    chamada: ${x.cta}\n    conversão: ${x.conversao}\n`);
    else if (em === "ux") console.log(`· [${x.severidade}] ${x.categoria}: ${x.problema} (${x.plataforma})\n    fazer: ${x.fazer}\n    não fazer: ${x.nao_fazer}\n`);
    else if (em === "grafico") console.log(`· ${x.dado}: ${x.grafico} (ou ${x.alternativas})\n    quando: ${x.quando}\n    quando não: ${x.quando_nao}\n    acessível: ${x.alternativa_acess}\n`);
    else console.log(`· ${x.nome}: ${x.cuidados}\n`);
  }
}

function main() {
  const argv = process.argv.slice(2);
  const op = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--em" || argv[i] === "--n") op[argv[i].slice(2)] = argv[++i];
    else if (argv[i] === "--json") op.json = true;
    else if (argv[i].startsWith("--")) { console.error(`opção desconhecida: ${argv[i]}`); process.exit(1); }
    else op._.push(argv[i]);
  }
  const consulta = op._.join(" ").trim();
  if (!consulta) {
    console.log('uso: node scripts/direcao.js "<o negócio em poucas palavras>" [--em estilo|tipografia|landing|ux|grafico|segmento] [--n 5] [--json]');
    process.exit(0);
  }
  const n = Math.max(1, Math.min(20, parseInt(op.n || "5", 10)));
  if (op.em && op.em !== "direcao") {
    if (!ARQ[op.em]) { console.error(`--em aceita: ${Object.keys(ARQ).join(", ")}`); process.exit(1); }
    const achados = indice(carregar(ARQ[op.em]).map((x) => ({ item: x, texto: TEXTO[op.em](x) })))(consulta, n);
    if (op.json) return console.log(JSON.stringify(achados.map((a) => a.item), null, 2));
    if (!achados.length) { console.log(`\nNada em ${op.em} pra "${consulta}". Tentar outras palavras.\n`); process.exit(1); }
    return imprimirLista(op.em, achados);
  }
  const d = direcao(consulta);
  if (!d) { console.log(`\nNenhum ramo parecido com "${consulta}". Tentar o tipo do negócio ("padaria", "clínica odontológica", "loja de roupa").\n`); process.exit(1); }
  if (op.json) return console.log(JSON.stringify(d, null, 2));
  imprimirDirecao(d);
}

module.exports = { direcao, indice, tokens, alertaCor, avaliarPaleta, contraste, sinais };
if (require.main === module) main();
