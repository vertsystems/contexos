#!/usr/bin/env node
/**
 * Contex OS — audio.js
 * Locução, trilha e efeito sonoro pra quem não tem ferramenta de áudio, e a
 * mixagem e a conferência do arquivo que vai pro ar.
 *
 * Quem gera é o Mirli (github.com/HamSanders/soundbox, licença MIT), um app
 * que roda modelos abertos de voz, música e efeito no computador do próprio
 * usuário, sem conta e sem crédito. Este script conversa com a API local dele
 * e decide o que o Contex OS não deixa pra adivinhação: se o modelo permite
 * uso comercial, qual voz fala português, e se o arquivo final tem a duração
 * e o volume certos.
 *
 * Uso (na raiz do workspace):
 *   node scripts/audio.js status                        o Mirli está aberto? o que já dá pra gerar
 *   node scripts/audio.js modelos                       o pacote recomendado, com licença
 *   node scripts/audio.js baixar <modelo> --aceito-licenca
 *   node scripts/audio.js voz "<texto>" <saida.wav> [--voz pf_dora] [--modelo <id>]
 *   node scripts/audio.js musica "<estilo>" <saida.wav> [--duracao 30] [--letra letra.txt]
 *   node scripts/audio.js efeito "<descrição>" <saida.wav> [--duracao 3]
 *   node scripts/audio.js mixar <voz.wav> <trilha.wav> <saida.wav|.mp3> [--entrada 1,5] [--cauda 2]
 *                               [--trilha -3] [--abaixar 12] [--alvo -16]
 *   node scripts/audio.js conferir <arquivo.wav> [--duracao 30]
 *
 * Gerais: --servidor <url> (ou MIRLI_URL no .env; padrão http://127.0.0.1:17494),
 * --semente <n> pra repetir um resultado, --uso-pessoal libera modelo sem uso
 * comercial, --pago libera modelo cobrado por geração.
 *
 * Licença: cada modelo tem a sua, e é ela que diz o que se pode fazer com o
 * áudio. Modelo que não permite uso comercial, ou cuja licença não se sabe, é
 * recusado, porque peça de negócio é uso comercial. Licença condicional passa,
 * com a condição escrita na tela (Stable Audio: grátis abaixo de US$ 1 milhão
 * de faturamento por ano).
 *
 * mixar e conferir não precisam do Mirli: leem e escrevem WAV em Node puro.
 * Volume em LUFS pela ITU-R BS.1770 (filtro K, blocos de 400 ms, porta
 * absoluta de −70 e relativa de −10 LU). MP3 só se o ffmpeg existir.
 *
 * Node 18+, sem dependência.
 */

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const br = require("./br.js");

const SERVIDOR_PADRAO = "http://127.0.0.1:17494";
const PRONTO = new Set(["installed", "loaded"]);

// O pacote que o /audio recomenda. A licença de verdade vem do próprio Mirli
// (GET /api/models); aqui fica só a escolha e o porquê, em português.
const RECOMENDADOS = [
  { id: "audiocpp-kokoro", tipo: "voz", porque: "fala português do Brasil (vozes pf_dora, pm_alex e pm_santa) e é leve" },
  { id: "audiocpp-ace-step", tipo: "música", porque: "instrumental ou cantada, inclusive em português, até 60 s por vez" },
  { id: "audiocpp-midashenglm-gen", tipo: "efeito", porque: "efeito sonoro e ambiente, até 30 s, licença Apache" },
];

function morrer(msg, dica) {
  console.error(`\n✖ ${msg}`);
  if (dica) console.error(`\n  ${dica}\n`);
  process.exit(1);
}

const num = (x, casas = 1) => Number(x).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
const ganho = (dB) => Math.pow(10, dB / 20);

/** Lê variáveis do .env (pasta atual e até 3 acima), sem depender de flag do Node. */
function lerEnv() {
  const achadas = {};
  let dir = process.cwd();
  for (let i = 0; i <= 3; i++) {
    const env = path.join(dir, ".env");
    if (fs.existsSync(env)) {
      for (const linha of fs.readFileSync(env, "utf8").split("\n")) {
        const m = linha.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
        if (m) {
          const valor = m[2].trim().replace(/^["']|["']$/g, "");
          if (valor && !achadas[m[1]]) achadas[m[1]] = valor;
        }
      }
    }
    const pai = path.dirname(dir);
    if (pai === dir) break;
    dir = pai;
  }
  return achadas;
}

const BOOLEANAS = new Set(["aceito-licenca", "uso-pessoal", "pago"]);

function lerArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { o._.push(a); continue; }
    const k = a.slice(2);
    if (BOOLEANAS.has(k)) { o[k] = true; continue; }
    const v = argv[i + 1];
    if (v === undefined || (v.startsWith("--") && isNaN(br.numero(v)))) morrer(`--${k} precisa de valor`);
    o[k] = v; i++;
  }
  return o;
}

/** Número de opção, aceitando vírgula ("1,5"). Recusa o que não é número em vez de chutar. */
function numeroDe(op, nome, padrao) {
  if (op[nome] === undefined) return padrao;
  const n = br.numero(op[nome]);
  if (!Number.isFinite(n)) morrer(`--${nome} "${op[nome]}" não é número`);
  return n;
}

// ─────────────────────────── WAV ───────────────────────────

/** Lê WAV PCM 16/24/32 bits ou float 32. Devolve { taxa, canais: Float32Array[] }. */
function lerWav(arq) {
  if (!fs.existsSync(arq)) morrer(`arquivo não existe: ${arq}`);
  const b = fs.readFileSync(arq);
  if (b.length < 12 || b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WAVE")
    morrer(`${arq} não é WAV`, "Converta antes (ffmpeg -i entrada.mp3 saida.wav) ou gere de novo em .wav.");
  let fmt = null, dados = null;
  for (let p = 12; p + 8 <= b.length;) {
    const id = b.toString("ascii", p, p + 4);
    let tam = b.readUInt32LE(p + 4);
    if (id === "data" && (tam === 0xffffffff || p + 8 + tam > b.length)) tam = b.length - p - 8;   // WAV de streaming
    if (id === "fmt ") {
      let formato = b.readUInt16LE(p + 8);
      if (formato === 0xfffe && tam >= 26) formato = b.readUInt16LE(p + 32);   // WAVE_FORMAT_EXTENSIBLE
      fmt = { formato, canais: b.readUInt16LE(p + 10), taxa: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    } else if (id === "data") dados = b.subarray(p + 8, p + 8 + tam);
    p += 8 + tam + (tam % 2);
  }
  if (!fmt || !dados) morrer(`${arq}: WAV sem bloco fmt ou data`);
  const { formato, canais: nc, taxa, bits } = fmt;
  const passo = bits / 8;
  const ler = formato === 3 && bits === 32 ? (o) => dados.readFloatLE(o)
    : formato === 1 && bits === 16 ? (o) => dados.readInt16LE(o) / 32768
    : formato === 1 && bits === 24 ? (o) => dados.readIntLE(o, 3) / 8388608
    : formato === 1 && bits === 32 ? (o) => dados.readInt32LE(o) / 2147483648
    : null;
  if (!ler) morrer(`${arq}: WAV de ${bits} bits formato ${formato} não suportado`, "Use PCM 16/24/32 bits ou float 32.");
  const n = Math.floor(dados.length / (passo * nc));
  const canais = Array.from({ length: nc }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) canais[c][i] = ler((i * nc + c) * passo);
  return { taxa, canais };
}

/** WAV PCM 16 bits em Buffer. */
function wavBuffer(taxa, canais) {
  const nc = canais.length, n = canais[0].length, bytes = n * nc * 2;
  const b = Buffer.alloc(44 + bytes);
  b.write("RIFF", 0); b.writeUInt32LE(36 + bytes, 4); b.write("WAVE", 8);
  b.write("fmt ", 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(nc, 22);
  b.writeUInt32LE(taxa, 24); b.writeUInt32LE(taxa * nc * 2, 28); b.writeUInt16LE(nc * 2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(bytes, 40);
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < nc; c++, o += 2)
    b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(canais[c][i] * 32767))), o);
  return b;
}

function existeComando(cmd) {
  return spawnSync(process.platform === "win32" ? "where" : "which", [cmd], { stdio: "ignore" }).status === 0;
}

/** Grava WAV, ou MP3 via ffmpeg quando a extensão pede. */
function gravar(saida, taxa, canais) {
  fs.mkdirSync(path.dirname(path.resolve(saida)), { recursive: true });
  if (!/\.mp3$/i.test(saida)) return fs.writeFileSync(saida, wavBuffer(taxa, canais));
  if (!existeComando("ffmpeg"))
    morrer("MP3 precisa do ffmpeg, que não está instalado", "Instale (Mac: brew install ffmpeg) ou entregue em .wav, que toca em qualquer lugar.");
  const tmp = saida.replace(/\.mp3$/i, ".tmp.wav");
  fs.writeFileSync(tmp, wavBuffer(taxa, canais));
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", tmp, "-codec:a", "libmp3lame", "-b:a", "192k", saida], { encoding: "utf8" });
  fs.rmSync(tmp, { force: true });
  if (r.status !== 0) morrer(`ffmpeg falhou: ${(r.stderr || "").trim().slice(0, 300)}`);
}

// ─────────────────────────── volume (ITU-R BS.1770) ───────────────────────────

/** Filtro K: prateleira de +4 dB nos agudos e passa-alta em 38 Hz, recalculados pra taxa. */
function filtroK(taxa) {
  const prateleira = (() => {
    const A = Math.pow(10, 4 / 40), w0 = (2 * Math.PI * 1500) / taxa, alfa = Math.sin(w0) / (2 * Math.SQRT1_2), cs = Math.cos(w0), r = 2 * Math.sqrt(A) * alfa;
    const a0 = A + 1 - (A - 1) * cs + r;
    return [A * (A + 1 + (A - 1) * cs + r) / a0, -2 * A * (A - 1 + (A + 1) * cs) / a0, A * (A + 1 + (A - 1) * cs - r) / a0,
      2 * (A - 1 - (A + 1) * cs) / a0, (A + 1 - (A - 1) * cs - r) / a0];
  })();
  const passaAlta = (() => {
    const w0 = (2 * Math.PI * 38) / taxa, alfa = Math.sin(w0) / (2 * 0.5), cs = Math.cos(w0), a0 = 1 + alfa;
    return [(1 + cs) / 2 / a0, -(1 + cs) / a0, (1 + cs) / 2 / a0, -2 * cs / a0, (1 - alfa) / a0];
  })();
  return [prateleira, passaAlta];
}

function biquad(x, [b0, b1, b2, a1, a2]) {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

/** Volume integrado em LUFS. -Infinity pra arquivo mudo. */
function lufs(canais, taxa) {
  const [f1, f2] = filtroK(taxa);
  const k = canais.map((c) => biquad(biquad(c, f1), f2));
  const n = k[0].length, bloco = Math.round(0.4 * taxa), passo = Math.round(0.1 * taxa);
  const potencias = [];
  const potenciaEm = (ini, fim) => {
    let s = 0;
    for (const c of k) { let q = 0; for (let i = ini; i < fim; i++) q += c[i] * c[i]; s += q / (fim - ini); }
    return s;
  };
  if (n < bloco) { if (n) potencias.push(potenciaEm(0, n)); }
  else for (let ini = 0; ini + bloco <= n; ini += passo) potencias.push(potenciaEm(ini, ini + bloco));
  const L = (p) => -0.691 + 10 * Math.log10(p);
  const absolutos = potencias.filter((p) => p > 0 && L(p) > -70);
  if (!absolutos.length) return -Infinity;
  const media = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const relativa = L(media(absolutos)) - 10;
  const finais = absolutos.filter((p) => L(p) > relativa);
  return L(media(finais.length ? finais : absolutos));
}

// ─────────────────────────── conferir ───────────────────────────

function medir(canais, taxa) {
  const n = canais[0].length;
  let pico = 0, estouros = 0;
  for (const c of canais) for (let i = 0; i < n; i++) { const a = Math.abs(c[i]); if (a > pico) pico = a; if (a >= 0.9999) estouros++; }
  // silêncio: janelas de 10 ms abaixo de −50 dBFS nas pontas
  const jan = Math.max(1, Math.round(0.01 * taxa)), limiar = ganho(-50);
  const temSom = (ini) => {
    let q = 0, m = 0;
    for (const c of canais) for (let i = ini; i < Math.min(n, ini + jan); i++) { q += c[i] * c[i]; m++; }
    return Math.sqrt(q / Math.max(1, m)) > limiar;
  };
  let ini = 0; while (ini < n && !temSom(ini)) ini += jan;
  let fim = n; while (fim > ini && !temSom(Math.max(0, fim - jan))) fim -= jan;
  return { duracao: n / taxa, pico: db(pico), estouros, lufs: lufs(canais, taxa), silencioInicio: Math.min(n, ini) / taxa, silencioFim: (n - Math.max(fim, ini)) / taxa };
}

function conferir(arq, op) {
  const { taxa, canais } = lerWav(arq);
  const m = medir(canais, taxa);
  const alvo = numeroDe(op, "duracao", null);
  const problemas = [];
  console.log(`\nÁUDIO: ${arq}`);
  console.log(`  · ${taxa} Hz, ${canais.length === 1 ? "mono" : canais.length === 2 ? "estéreo" : `${canais.length} canais`}`);
  if (alvo !== null) {
    const dif = m.duracao - alvo;
    const pedido = num(alvo, Number.isInteger(alvo) ? 0 : 2);
    if (Math.abs(dif) <= 0.5) console.log(`  ✓ duração ${num(m.duracao, 2)} s (pedido: ${pedido} s)`);
    else { console.log(`  ✗ duração ${num(m.duracao, 2)} s, pedido era ${pedido} s (${dif > 0 ? "passou" : "faltou"} ${num(Math.abs(dif), 1)} s)`); problemas.push("duração"); }
  } else console.log(`  · duração ${num(m.duracao, 2)} s`);
  if (m.lufs === -Infinity) { console.log("  ✗ arquivo mudo"); problemas.push("mudo"); }
  else {
    const faixa = m.lufs > -13 ? " — alto demais: as redes abaixam e pode distorcer"
      : m.lufs < -20 ? " — baixo: vai soar fraco perto dos outros vídeos e áudios" : "";
    console.log(`  ${faixa ? "⚠" : "✓"} volume ${num(m.lufs)} LUFS${faixa || " (redes, rádio online e podcast ficam entre −16 e −14)"}`);
  }
  if (m.estouros) { console.log(`  ✗ estoura: ${m.estouros} amostra(s) no limite, vai chiar no alto-falante`); problemas.push("estouro"); }
  else console.log(`  ✓ pico ${num(m.pico)} dBFS, sem estouro`);
  if (m.silencioInicio > 0.5 || m.silencioFim > 1.5)
    console.log(`  ⚠ silêncio de ${num(m.silencioInicio)} s no começo e ${num(m.silencioFim)} s no fim: em anúncio, cada segundo mudo é gente pulando`);
  if (problemas.length) { console.log(""); process.exit(1); }
  console.log("");
  return m;
}

// ─────────────────────────── mixar ───────────────────────────

function reamostrar(c, de, para) {
  if (de === para) return c;
  const n = Math.round((c.length * para) / de), r = new Float32Array(n), k = de / para;
  for (let i = 0; i < n; i++) {
    const x = i * k, i0 = Math.floor(x), f = x - i0;
    r[i] = (c[i0] || 0) * (1 - f) + (c[Math.min(i0 + 1, c.length - 1)] || 0) * f;
  }
  return r;
}

const estereo = (cs) => (cs.length === 1 ? [cs[0], cs[0]] : cs.slice(0, 2));

/**
 * Voz por cima da trilha: a trilha abre sozinha, abaixa `abaixar` dB enquanto
 * a voz fala (começa a descer um pouco antes da primeira sílaba e volta devagar
 * nas pausas) e fecha na cauda com fade. Tudo no fim vai pro volume `alvo`.
 */
function mixar(arqVoz, arqTrilha, saida, op) {
  const entrada = numeroDe(op, "entrada", 1.5), cauda = numeroDe(op, "cauda", 2);
  const nivelTrilha = numeroDe(op, "trilha", -3), abaixar = Math.abs(numeroDe(op, "abaixar", 12)), alvo = numeroDe(op, "alvo", -16);
  const V = lerWav(arqVoz), T = lerWav(arqTrilha);
  const taxa = Math.max(V.taxa, T.taxa);
  const voz = estereo(V.canais).map((c) => reamostrar(c, V.taxa, taxa));
  const trilha = estereo(T.canais).map((c) => reamostrar(c, T.taxa, taxa));

  const lVoz = lufs(voz, taxa), lTrilha = lufs(trilha, taxa);
  if (lVoz === -Infinity) morrer(`${arqVoz} está mudo`);
  if (lTrilha === -Infinity) morrer(`${arqTrilha} está mudo`);
  const gVoz = ganho(alvo - lVoz), gTrilha = ganho(alvo + nivelTrilha - lTrilha);

  const ofs = Math.round(entrada * taxa), nVoz = voz[0].length;
  const n = ofs + nVoz + Math.round(cauda * taxa);
  if (trilha[0].length < n)
    morrer(`a trilha tem ${num(trilha[0].length / taxa)} s e a peça precisa de ${num(n / taxa)} s`,
      `Gere a trilha com --duracao ${Math.ceil(n / taxa)} (o script não repete trecho em silêncio).`);

  // Onde a voz está falando, em quadros de 10 ms.
  const q = Math.round(0.01 * taxa), quadros = Math.ceil(n / q), fala = new Float32Array(quadros), limiar = ganho(-45);
  for (let j = 0; j < quadros; j++) {
    let s = 0, m = 0;
    for (let i = j * q; i < Math.min(n, (j + 1) * q); i++) {
      const iv = i - ofs;
      if (iv >= 0 && iv < nVoz) { const a = voz[0][iv] * gVoz, b = voz[1][iv] * gVoz; s += (a * a + b * b) / 2; }
      m++;
    }
    fala[j] = Math.sqrt(s / Math.max(1, m)) > limiar ? 1 : 0;
  }
  // Antecipa 150 ms (a trilha desce antes da sílaba) e segura 300 ms (não sobe a cada respiro).
  const marcado = new Float32Array(quadros);
  for (let j = 0; j < quadros; j++) if (fala[j]) for (let d = -15; d <= 30; d++) if (j + d >= 0 && j + d < quadros) marcado[j + d] = 1;
  const env = new Float32Array(quadros);
  for (let j = 0, e = 0; j < quadros; j++) { const coef = marcado[j] > e ? 0.25 : 0.03; e += (marcado[j] - e) * coef; env[j] = e; }

  const fadeIn = Math.round(0.05 * taxa), fadeOut = Math.round(Math.min(cauda, 1.5) * taxa);
  const out = [new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) {
    const j = i / q, j0 = Math.floor(j), f = j - j0;
    const e = env[Math.min(j0, quadros - 1)] * (1 - f) + env[Math.min(j0 + 1, quadros - 1)] * f;
    let g = gTrilha * ganho(-abaixar * e);
    if (i < fadeIn) g *= i / fadeIn;
    if (i > n - fadeOut) g *= (n - i) / fadeOut;
    const iv = i - ofs;
    for (let c = 0; c < 2; c++) out[c][i] = trilha[c][i] * g + (iv >= 0 && iv < nVoz ? voz[c][iv] * gVoz : 0);
  }

  // Volume final no alvo; se o pico passar de −1 dBFS, abaixa tudo em vez de distorcer.
  let gFinal = ganho(alvo - lufs(out, taxa)), pico = 0;
  for (const c of out) for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(c[i]));
  let segurou = false;
  if (pico * gFinal > ganho(-1)) { gFinal = ganho(-1) / pico; segurou = true; }
  for (const c of out) for (let i = 0; i < n; i++) c[i] *= gFinal;
  gravar(saida, taxa, out);

  console.log(`\nMIXAGEM: ${saida}`);
  console.log(`  · trilha abre ${num(entrada)} s antes da voz, abaixa ${num(abaixar, 0)} dB enquanto ela fala e fecha em ${num(cauda)} s`);
  if (segurou) console.log(`  ⚠ ficou abaixo de ${num(alvo, 0)} LUFS pra não estourar: o pico mandou. Se precisar de mais volume, baixe --trilha`);
  if (/\.wav$/i.test(saida)) conferir(saida, {});
  else console.log(`  ✓ ${num(n / taxa, 2)} s em MP3 192 kbps\n`);
}

// ─────────────────────────── Mirli ───────────────────────────

function servidor(op) {
  const env = lerEnv();
  return { base: (op.servidor || process.env.MIRLI_URL || env.MIRLI_URL || SERVIDOR_PADRAO).replace(/\/+$/, ""), token: process.env.MIRLI_API_TOKEN || env.MIRLI_API_TOKEN || "" };
}

/** Pedido HTTP sem prazo: geração na CPU leva minutos, e o fetch do Node desiste em 5. */
function pedir(srv, metodo, rota, corpo) {
  const u = new URL(srv.base + rota);
  const mod = require(u.protocol === "https:" ? "https" : "http");
  const dados = corpo === undefined ? null : Buffer.from(JSON.stringify(corpo));
  const headers = { "X-Soundbox": "1" };
  if (dados) Object.assign(headers, { "Content-Type": "application/json", "Content-Length": dados.length });
  if (srv.token) headers.Authorization = `Bearer ${srv.token}`;
  return new Promise((ok, falha) => {
    const req = mod.request(u, { method: metodo, headers }, (res) => {
      const partes = [];
      res.on("data", (c) => partes.push(c));
      res.on("end", () => ok({ status: res.statusCode, tipo: String(res.headers["content-type"] || ""), corpo: Buffer.concat(partes) }));
    });
    req.on("error", falha);
    if (dados) req.write(dados);
    req.end();
  });
}

const json = (r) => { try { return JSON.parse(r.corpo.toString("utf8")); } catch { return null; } };

async function api(srv, metodo, rota, corpo) {
  let r;
  try { r = await pedir(srv, metodo, rota, corpo); }
  catch (e) {
    if (["ECONNREFUSED", "ENOTFOUND", "EHOSTUNREACH", "ECONNRESET"].includes(e.code))
      morrer(`o Mirli não está aberto em ${srv.base}`,
        "Já instalou? Abra o app e rode de novo. Ainda não? O /audio explica a instalação (grátis, roda no seu computador).");
    throw e;
  }
  if (r.status === 401) morrer("o Mirli pediu senha de acesso", "Ponha o token dele em MIRLI_API_TOKEN no .env.");
  return r;
}

function falhaDe(r) {
  const j = json(r);
  return (j && (j.detail || j.error)) || r.corpo.toString("utf8").slice(0, 300) || `HTTP ${r.status}`;
}

function licenca(m) {
  const l = m.license || {};
  return { nome: l.name || "licença não informada", comercial: ["yes", "conditional", "no"].includes(l.commercial) ? l.commercial : "no", nota: l.note || "", url: l.url || "" };
}

/** Pode usar em peça de negócio? Devolve null se pode, ou o motivo de não poder. */
function bloqueio(m, op) {
  const l = licenca(m);
  if (m.metered && !op.pago) return "cobra por geração (é um serviço pago configurado no Mirli). Só com --pago, se for isso mesmo";
  if (l.comercial === "no" && !op["uso-pessoal"])
    return `${l.nome}: não permite uso comercial, e peça de negócio é uso comercial. Só com --uso-pessoal, pra teste ou uso pessoal`;
  return null;
}

function rotuloLicenca(m) {
  const l = licenca(m);
  return l.comercial === "yes" ? `✓ uso comercial (${l.nome})`
    : l.comercial === "conditional" ? `⚠ condicional (${l.nome})${l.nota ? `: ${l.nota}` : ""}`
    : `✗ só uso pessoal (${l.nome})`;
}

const falaPortugues = (m) => /portug|pt-br|brazil/i.test(`${m.id} ${m.name || ""} ${m.description || ""}`) || (m.voice_ids || []).some((v) => /^p[fm]_/.test(v));

const TIPOS = {
  voz: { nome: "voz", e: (m) => m.task === "tts" },
  musica: { nome: "música", e: (m) => m.task === "gen" && m.category === "music" },
  efeito: { nome: "efeito", e: (m) => m.task === "gen" && m.category === "sfx" },
};

async function modelosDe(srv) {
  const r = await api(srv, "GET", "/api/models");
  if (r.status !== 200) morrer(`o Mirli não listou os modelos: ${falhaDe(r)}`);
  return json(r) || [];
}

/** O modelo pra gerar: o pedido com --modelo, ou o melhor pronto que a licença deixa usar. */
function escolher(modelos, tipo, op, exigir = () => true) {
  const T = TIPOS[tipo];
  if (op.modelo) {
    const m = modelos.find((x) => x.id === op.modelo);
    if (!m) morrer(`não existe o modelo "${op.modelo}" nesse Mirli`, "Os nomes estão em: node scripts/audio.js status");
    if (!T.e(m)) morrer(`${m.id} não gera ${T.nome}`);
    if (!PRONTO.has(m.status)) morrer(`${m.id} ainda não foi baixado (${m.status})`, `Depois de ler a licença com o usuário: node scripts/audio.js baixar ${m.id} --aceito-licenca`);
    const b = bloqueio(m, op);
    if (b) morrer(`${m.id} — ${b}`);
    return m;
  }
  const prontos = modelos.filter((m) => T.e(m) && PRONTO.has(m.status) && exigir(m));
  const liberados = prontos.filter((m) => !bloqueio(m, op));
  if (!liberados.length) {
    const travados = prontos.map((m) => `${m.id} (${bloqueio(m, op)})`);
    const rec = RECOMENDADOS.find((r) => r.tipo === T.nome);
    morrer(`nenhum modelo de ${T.nome} pronto pra usar${travados.length ? `; os baixados não servem: ${travados.join("; ")}` : ""}`,
      `Veja o pacote recomendado com: node scripts/audio.js modelos${rec ? ` (pra ${T.nome}: ${rec.id})` : ""}`);
  }
  const nota = (m) => (licenca(m).comercial === "yes" ? 0 : 1) + (tipo === "voz" && !falaPortugues(m) ? 2 : 0);
  return liberados.sort((a, b) => nota(a) - nota(b))[0];
}

async function renderizar(srv, corpo, saida, m) {
  const tempo = m.avg_duration_s ? `costuma levar uns ${Math.round(m.avg_duration_s)} s` : "na primeira vez carrega o modelo, e sem placa de vídeo pode levar minutos";
  console.log(`\n→ ${m.id} gerando (${tempo})...`);
  const l = licenca(m);
  if (l.comercial === "conditional") console.log(`  ⚠ licença condicional: ${l.nome}${l.nota ? `. ${l.nota}` : ""}`);
  const r = await api(srv, "POST", "/api/render", corpo);
  if (r.status !== 200 || !/audio\/(wav|x-wav|wave)/.test(r.tipo)) morrer(`o Mirli não gerou (${r.status}): ${falhaDe(r)}`);
  fs.mkdirSync(path.dirname(path.resolve(saida)), { recursive: true });
  fs.writeFileSync(saida, r.corpo);
  console.log(`  ✓ ${saida}`);
  return conferir(saida, {});
}

async function cmdVoz(op) {
  const [, texto, saida] = op._;
  if (!texto || !saida) morrer("uso: node scripts/audio.js voz \"<texto>\" <saida.wav> [--voz pf_dora]");
  const srv = servidor(op);
  const m = escolher(await modelosDe(srv), "voz", op);
  const embutidas = m.voice_ids || [];
  let voz = null;
  if (op.voz) voz = embutidas.includes(op.voz) ? `builtin:${op.voz}` : op.voz;   // senão é id de voz salva (clonada)
  else if (m.requires_voice_reference) morrer(`${m.id} só lê com voz clonada`, "Passe --voz <id da voz salva no Mirli>.");
  else { const pt = embutidas.find((v) => /^pf_/.test(v)) || embutidas.find((v) => /^pm_/.test(v)); if (pt) voz = `builtin:${pt}`; }
  if (!falaPortugues(m)) console.log(`\n  ⚠ ${m.id} não declara português: ouvir antes de usar`);
  const linha = { text: texto };
  if (voz) linha.voice_id = voz;
  const corpo = { task: "speak", model: m.id, lines: [linha], name: texto.slice(0, 80) };
  if (op.semente !== undefined) corpo.seed = numeroDe(op, "semente");
  console.log(`  voz: ${voz ? voz.replace(/^builtin:/, "") : "a padrão do modelo"}`);
  await renderizar(srv, corpo, saida, m);
}

async function cmdGerar(op, tipo) {
  const [, prompt, saida] = op._;
  if (!prompt || !saida) morrer(`uso: node scripts/audio.js ${tipo} "<descrição>" <saida.wav> [--duracao N]`);
  const srv = servidor(op);
  let letra = null;
  if (op.letra) {
    if (!fs.existsSync(op.letra)) morrer(`--letra aponta pra um arquivo que não existe: ${op.letra}`, "Salve a letra num .txt e passe o caminho.");
    letra = fs.readFileSync(op.letra, "utf8").trim();
  }
  const m = escolher(await modelosDe(srv), tipo, op, letra ? (x) => x.supports && x.supports.lyrics : undefined);
  if (letra && !(m.supports && m.supports.lyrics)) morrer(`${m.id} não canta letra`, "Tire o --letra pra instrumental, ou use um modelo com letra (audiocpp-ace-step).");
  const duracao = numeroDe(op, "duracao", tipo === "efeito" ? 3 : 30);
  if (duracao <= 0) morrer("--duracao precisa ser maior que zero");
  if (m.max_duration_s && duracao > m.max_duration_s)
    morrer(`${m.id} gera no máximo ${m.max_duration_s} s por vez, e o pedido foi ${duracao} s`, "Gere em partes, ou encurte a peça.");
  const corpo = { task: "generate", model: m.id, prompt, duration_s: duracao };
  if (letra) corpo.lyrics = letra;
  if (op.semente !== undefined) corpo.seed = numeroDe(op, "semente");
  await renderizar(srv, corpo, saida, m);
}

async function cmdStatus(op) {
  const srv = servidor(op);
  const h = await api(srv, "GET", "/api/health");
  const saude = json(h) || {};
  console.log(`\nMIRLI: ${srv.base}`);
  console.log(`  ✓ aberto${saude.version ? `, versão ${saude.version}` : ""}${saude.device ? `, rodando em ${saude.device}` : ""}`);
  if (saude.device === "cpu") console.log("  ⚠ sem placa de vídeo: funciona, mas cada geração leva minutos em vez de segundos");
  const modelos = await modelosDe(srv);
  for (const [tipo, T] of Object.entries(TIPOS)) {
    const prontos = modelos.filter((m) => T.e(m) && PRONTO.has(m.status));
    if (!prontos.length) { console.log(`  ✗ ${T.nome}: nenhum modelo baixado — node scripts/audio.js modelos`); continue; }
    console.log(`  ${T.nome}:`);
    for (const m of prontos) console.log(`      ${m.id}${tipo === "voz" && falaPortugues(m) ? " · fala português" : ""} · ${rotuloLicenca(m)}`);
  }
  console.log("");
}

async function cmdModelos(op) {
  const srv = servidor(op);
  const modelos = await modelosDe(srv);
  console.log("\nPACOTE RECOMENDADO PRO /audio\n");
  for (const r of RECOMENDADOS) {
    const m = modelos.find((x) => x.id === r.id);
    if (!m) { console.log(`  ${r.tipo}: ${r.id} — não existe nesta versão do Mirli`); continue; }
    const estado = PRONTO.has(m.status) ? "✓ baixado" : m.status === "downloading" ? "baixando" : "não baixado";
    const memoria = m.vram_estimate_mb ? `, usa ~${num(m.vram_estimate_mb / 1024)} GB de memória ao gerar` : "";
    console.log(`  ${r.tipo}: ${r.id} — ${estado}`);
    console.log(`      ${r.porque}${memoria}`);
    console.log(`      ${rotuloLicenca(m)}${licenca(m).url ? ` · ${licenca(m).url}` : ""}`);
  }
  console.log("\n  Baixar, depois de o usuário ler e aceitar a licença: node scripts/audio.js baixar <modelo> --aceito-licenca\n");
}

async function cmdBaixar(op) {
  const id = op._[1];
  if (!id) morrer("uso: node scripts/audio.js baixar <modelo> --aceito-licenca");
  const srv = servidor(op);
  const m = (await modelosDe(srv)).find((x) => x.id === id);
  if (!m) morrer(`não existe o modelo "${id}" nesse Mirli`, "Os recomendados estão em: node scripts/audio.js modelos");
  if (PRONTO.has(m.status)) { console.log(`\n✓ ${id} já está baixado\n`); return; }
  const b = bloqueio(m, op);
  if (b) morrer(`${id} — ${b}`);
  const l = licenca(m);
  if (!op["aceito-licenca"]) {
    console.log(`\n${id}: ${rotuloLicenca(m)}`);
    if (l.url) console.log(`  licença: ${l.url}`);
    morrer("o download só sai depois de o usuário ler a licença e aceitar", `Se ele aceitou: node scripts/audio.js baixar ${id} --aceito-licenca`);
  }
  const r = await api(srv, "POST", `/api/models/${encodeURIComponent(id)}/download`);
  const job = json(r);
  if (r.status !== 202 || !job || !job.job_id) morrer(`o Mirli recusou o download (${r.status}): ${falhaDe(r)}`);
  console.log(`\n→ baixando ${id} (pode levar vários minutos)...`);
  let ultimo = "";
  for (;;) {
    const j = json(await api(srv, "GET", `/api/jobs/${encodeURIComponent(job.job_id)}`)) || {};
    const linha = `${j.phase || j.status || ""} ${j.progress !== undefined ? `${Math.round(j.progress * 100)}%` : ""}`.trim();
    if (linha && linha !== ultimo) { console.log(`  ${linha}`); ultimo = linha; }
    if (j.status === "done") break;
    if (j.status === "error" || j.status === "cancelled") morrer(`o download não terminou: ${j.error || j.status}`);
    await new Promise((ok) => setTimeout(ok, Number(process.env.AUDIO_INTERVALO_MS) || 2000));
  }
  console.log(`  ✓ ${id} pronto\n`);
}

// ─────────────────────────── main ───────────────────────────

async function main() {
  const op = lerArgs(process.argv.slice(2));
  const cmd = op._[0];
  if (cmd === "status") return cmdStatus(op);
  if (cmd === "modelos") return cmdModelos(op);
  if (cmd === "baixar") return cmdBaixar(op);
  if (cmd === "voz") return cmdVoz(op);
  if (cmd === "musica" || cmd === "efeito") return cmdGerar(op, cmd);
  if (cmd === "mixar") {
    const [, v, t, s] = op._;
    if (!v || !t || !s) morrer("uso: node scripts/audio.js mixar <voz.wav> <trilha.wav> <saida.wav>");
    return mixar(v, t, s, op);
  }
  if (cmd === "conferir") {
    if (!op._[1]) morrer("uso: node scripts/audio.js conferir <arquivo.wav> [--duracao 30]");
    return conferir(op._[1], op);
  }
  console.log(`uso:
  node scripts/audio.js status                                o Mirli está aberto? o que já dá pra gerar
  node scripts/audio.js modelos                               o pacote recomendado, com licença
  node scripts/audio.js baixar <modelo> --aceito-licenca      baixa depois de o usuário aceitar a licença
  node scripts/audio.js voz "<texto>" <saida.wav>             locução (--voz pf_dora, pm_alex, pm_santa)
  node scripts/audio.js musica "<estilo>" <saida.wav>         trilha (--duracao 30, --letra letra.txt pra cantada)
  node scripts/audio.js efeito "<descrição>" <saida.wav>      efeito sonoro (--duracao 3)
  node scripts/audio.js mixar <voz.wav> <trilha.wav> <saida>  voz por cima da trilha, no volume certo
  node scripts/audio.js conferir <arquivo.wav> [--duracao 30] duração, volume e estouro`);
  process.exit(cmd ? 1 : 0);
}

module.exports = { lerWav, wavBuffer, lufs, medir };
if (require.main === module) main().catch((e) => morrer(e.message));
