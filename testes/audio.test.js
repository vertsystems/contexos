// Voz, trilha e efeito pelo scripts/audio.js. Rodar com `node --test testes/*.test.js`.
//
// O Mirli de verdade não roda no CI (modelos de gigabytes, placa de vídeo), então
// os comandos que falam com ele rodam contra um servidor de mentira que segue a
// documentação da API dele (docs/API*.md no repositório HamSanders/soundbox):
// GET /api/health, GET /api/models, POST /api/render, download e jobs. O que é
// conta (volume, duração, mixagem) roda de verdade, com sinal sintético.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { execFile } = require("child_process");
const audio = require("../scripts/audio.js");

const RAIZ = path.resolve(__dirname, "..");
const SCRIPT = path.join(RAIZ, "scripts", "audio.js");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-audio-"));

const seno = (f, s, taxa, amp) => { const n = Math.round(s * taxa), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = amp * Math.sin((2 * Math.PI * f * i) / taxa); return x; };
const gravarWav = (nome, taxa, canais) => { const p = path.join(TMP, nome); fs.writeFileSync(p, audio.wavBuffer(taxa, canais)); return p; };

/** Amplitude de uma frequência numa janela (Goertzel): mede a trilha separada da voz. */
function amplitudeEm(x, taxa, f, ini, fim) {
  const a = Math.round(ini * taxa), b = Math.round(fim * taxa), w = (2 * Math.PI * f) / taxa, k = 2 * Math.cos(w);
  let s1 = 0, s2 = 0;
  for (let i = a; i < b; i++) { const s0 = x[i] + k * s1 - s2; s2 = s1; s1 = s0; }
  return (2 * Math.sqrt(s1 * s1 + s2 * s2 - k * s1 * s2)) / (b - a);
}

// ── Mirli de mentira ─────────────────────────────────────────────
const MODELOS = [
  { id: "audiocpp-kokoro", task: "tts", category: "voice", status: "installed", voice_ids: ["af_heart", "pf_dora", "pm_alex"], license: { name: "Apache License 2.0", commercial: "yes" }, max_duration_s: 300, supports: { text: true } },
  { id: "audiocpp-fish-audio", task: "tts", category: "voice", status: "installed", voice_ids: [], license: { name: "Fish Audio Research License", commercial: "no" }, supports: { text: true } },
  { id: "elevenlabs-endpoint", task: "tts", category: "voice", status: "installed", provider: "endpoint", metered: true, voice_ids: [], license: { name: "ElevenLabs Terms", commercial: "yes" }, supports: {} },
  { id: "audiocpp-ace-step", task: "gen", category: "music", status: "installed", license: { name: "MIT License", commercial: "yes" }, max_duration_s: 60, supports: { lyrics: true } },
  { id: "audiocpp-stable-audio-3-sfx", task: "gen", category: "sfx", status: "installed", max_duration_s: 120, supports: {},
    license: { name: "Stability AI Community License", commercial: "conditional", note: "Free for commercial use below USD $1M annual revenue" } },
  { id: "audiocpp-midashenglm-gen", task: "gen", category: "sfx", status: "not_installed", vram_estimate_mb: 3500, max_duration_s: 30, supports: {},
    license: { name: "Apache License 2.0", commercial: "yes", url: "https://www.apache.org/licenses/LICENSE-2.0" } },
];

const pedidos = [];
let consultasJob = 0;
const servidor = http.createServer((req, res) => {
  let corpo = "";
  req.on("data", (c) => (corpo += c));
  req.on("end", () => {
    const j = corpo ? JSON.parse(corpo) : null;
    pedidos.push({ metodo: req.method, rota: req.url, corpo: j, mutavelOk: req.headers["x-soundbox"] === "1" || /json/.test(req.headers["content-type"] || "") });
    const responder = (status, obj) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
    if (req.method === "GET" && req.url === "/api/health") return responder(200, { status: "ok", version: "0.8.0", device: "metal" });
    if (req.method === "GET" && req.url === "/api/models") return responder(200, MODELOS);
    if (req.method === "POST" && req.url === "/api/render") {
      res.writeHead(200, { "Content-Type": "audio/wav", "X-Soundbox-Job-Id": "j0" });
      return res.end(audio.wavBuffer(24000, [seno(440, 1, 24000, 0.3)]));
    }
    let m = req.url.match(/^\/api\/models\/([^/]+)\/download$/);
    if (req.method === "POST" && m) { consultasJob = 0; return responder(202, { job_id: "baixa-1" }); }
    if (req.method === "GET" && req.url === "/api/jobs/baixa-1")
      return responder(200, ++consultasJob < 2 ? { status: "running", phase: "downloading", progress: 0.5 } : { status: "done", phase: "done", progress: 1 });
    responder(404, { detail: `rota de mentira não existe: ${req.method} ${req.url}` });
  });
});
let URL_MIRLI = "";

test.before(() => new Promise((ok) => servidor.listen(0, "127.0.0.1", () => { URL_MIRLI = `http://127.0.0.1:${servidor.address().port}`; ok(); })));
test.after(() => { servidor.close(); fs.rmSync(TMP, { recursive: true, force: true }); });

function rodar(args, url = URL_MIRLI) {
  return new Promise((ok) => {
    execFile(process.execPath, [SCRIPT, ...args], { cwd: TMP, env: { ...process.env, MIRLI_URL: url, AUDIO_INTERVALO_MS: "5" } },
      (erro, stdout, stderr) => ok({ codigo: erro ? erro.code : 0, saida: stdout + stderr }));
  });
}
const renders = () => pedidos.filter((p) => p.rota === "/api/render");

// ── Mirli ────────────────────────────────────────────────────────

test("voz: escolhe o modelo que fala português e tem uso comercial, com a voz pt-BR", async () => {
  const antes = renders().length;
  const r = await rodar(["voz", "Promoção de sábado na Padaria Exemplo", "voz.wav"]);
  assert.equal(r.codigo, 0, r.saida);
  const p = renders().at(-1).corpo;
  assert.equal(renders().length, antes + 1);
  assert.equal(p.task, "speak");
  assert.equal(p.model, "audiocpp-kokoro");
  assert.equal(p.lines[0].voice_id, "builtin:pf_dora");
  assert.equal(p.lines[0].text, "Promoção de sábado na Padaria Exemplo");
  assert.equal(audio.lerWav(path.join(TMP, "voz.wav")).taxa, 24000);
});

test("modelo sem uso comercial é recusado antes de gerar; --uso-pessoal libera", async () => {
  const antes = renders().length;
  const r = await rodar(["voz", "teste", "x.wav", "--modelo", "audiocpp-fish-audio"]);
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /não permite uso comercial/);
  assert.equal(renders().length, antes, "recusa não pode chegar no Mirli");
  const ok = await rodar(["voz", "teste", "x.wav", "--modelo", "audiocpp-fish-audio", "--uso-pessoal"]);
  assert.equal(ok.codigo, 0, ok.saida);
});

test("serviço cobrado por geração só com --pago", async () => {
  const r = await rodar(["voz", "teste", "x.wav", "--modelo", "elevenlabs-endpoint"]);
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /cobra por geração/);
});

test("música cantada: a letra vai pro modelo que canta, e o máximo do modelo é respeitado", async () => {
  const letra = path.join(TMP, "letra.txt");
  fs.writeFileSync(letra, "[verse]\nNa Padaria Exemplo o pão sai quentinho\n[chorus]\nVem pro centro, vem!\n");
  const r = await rodar(["musica", "upbeat sertanejo, female vocals, 110 bpm", "jingle.wav", "--duracao", "30", "--letra", letra]);
  assert.equal(r.codigo, 0, r.saida);
  const p = renders().at(-1).corpo;
  assert.equal(p.model, "audiocpp-ace-step");
  assert.equal(p.duration_s, 30);
  assert.match(p.lyrics, /\[chorus\]/);
  const longo = await rodar(["musica", "forró", "longo.wav", "--duracao", "90"]);
  assert.equal(longo.codigo, 1);
  assert.match(longo.saida, /no máximo 60 s/);
});

test("efeito com licença condicional sai, mas com a condição na tela", async () => {
  const r = await rodar(["efeito", "porta de loja abrindo com sininho", "porta.wav", "--duracao", "2"]);
  assert.equal(r.codigo, 0, r.saida);
  assert.equal(renders().at(-1).corpo.model, "audiocpp-stable-audio-3-sfx");
  assert.match(r.saida, /condicional/);
  assert.match(r.saida, /USD \$1M/);
});

test("baixar modelo: só depois de o usuário aceitar a licença", async () => {
  const baixas = () => pedidos.filter((p) => /\/download$/.test(p.rota)).length;
  const antes = baixas();
  const sem = await rodar(["baixar", "audiocpp-midashenglm-gen"]);
  assert.equal(sem.codigo, 1);
  assert.match(sem.saida, /aceitar/);
  assert.match(sem.saida, /apache\.org/);
  assert.equal(baixas(), antes, "sem aceite nada é baixado");
  const com = await rodar(["baixar", "audiocpp-midashenglm-gen", "--aceito-licenca"]);
  assert.equal(com.codigo, 0, com.saida);
  assert.equal(baixas(), antes + 1);
  assert.match(com.saida, /pronto/);
});

test("todo pedido que muda algo leva o cabeçalho que a API do Mirli exige", () => {
  for (const p of pedidos.filter((x) => x.metodo === "POST")) assert.ok(p.mutavelOk, `${p.rota} sem X-Soundbox nem JSON`);
});

test("Mirli fechado: diz o que fazer, sem despejar erro técnico", async () => {
  const fechado = await new Promise((ok) => { const s = http.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
  const r = await rodar(["status"], `http://127.0.0.1:${fechado}`);
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /não está aberto/);
  assert.doesNotMatch(r.saida, /ECONNREFUSED|at .*\.js:\d+/);
});

// ── conta: volume, duração, mixagem ──────────────────────────────

test("volume pela BS.1770: seno de 997 Hz a 0 dBFS num canal mede −3,01 LUFS", () => {
  for (const taxa of [48000, 44100]) assert.ok(Math.abs(audio.lufs([seno(997, 5, taxa, 1)], taxa) - -3.01) < 0.1, `taxa ${taxa}`);
  assert.ok(Math.abs(audio.lufs([seno(997, 5, 48000, 0.1)], 48000) - -23.01) < 0.1, "−20 dB no sinal são −20 LU");
  assert.equal(audio.lufs([new Float32Array(48000)], 48000), -Infinity);
});

test("conferir: duração fora do pedido e estouro reprovam", async () => {
  const dois = gravarWav("dois.wav", 44100, [seno(440, 2, 44100, 0.3)]);
  assert.equal((await rodar(["conferir", dois, "--duracao", "2"])).codigo, 0);
  const longo = await rodar(["conferir", dois, "--duracao", "30"]);
  assert.equal(longo.codigo, 1);
  assert.match(longo.saida, /pedido era 30 s/);
  const quadrada = new Float32Array(44100).map((_, i) => (Math.floor(i / 50) % 2 ? 1 : -1));
  const estourado = await rodar(["conferir", gravarWav("estouro.wav", 44100, [quadrada])]);
  assert.equal(estourado.codigo, 1);
  assert.match(estourado.saida, /estoura/);
});

test("mixar: voz por cima, trilha abaixa sob a voz, duração e volume certos", async () => {
  const voz = gravarWav("m-voz.wav", 24000, [seno(1000, 2, 24000, 0.3)]);                       // fala de 2 s, mono 24 kHz
  const trilha = gravarWav("m-trilha.wav", 44100, [seno(220, 8, 44100, 0.3), seno(220, 8, 44100, 0.3)]);
  const saida = path.join(TMP, "spot.wav");
  const r = await rodar(["mixar", voz, trilha, saida, "--entrada", "1,5", "--cauda", "2"]);
  assert.equal(r.codigo, 0, r.saida);

  const { taxa, canais } = audio.lerWav(saida);
  const m = audio.medir(canais, taxa);
  assert.equal(taxa, 44100);
  assert.ok(Math.abs(m.duracao - 5.5) < 0.01, `duração ${m.duracao}`);
  assert.ok(Math.abs(m.lufs - -16) < 0.5, `volume ${m.lufs}`);
  assert.ok(m.pico <= -1 + 1e-6, `pico ${m.pico}`);
  const aberta = amplitudeEm(canais[0], taxa, 220, 0.4, 1.2);      // só trilha
  const sobVoz = amplitudeEm(canais[0], taxa, 220, 2.0, 3.0);      // trilha debaixo da voz
  const queda = 20 * Math.log10(aberta / sobVoz);
  assert.ok(Math.abs(queda - 12) < 1.5, `a trilha abaixou ${queda.toFixed(1)} dB sob a voz`);
  assert.ok(amplitudeEm(canais[0], taxa, 1000, 2.0, 3.0) > sobVoz * 2, "a voz fica acima da trilha");
});

test("mixar recusa trilha curta em vez de repetir trecho em silêncio", async () => {
  const voz = gravarWav("c-voz.wav", 24000, [seno(1000, 2, 24000, 0.3)]);
  const curta = gravarWav("c-trilha.wav", 44100, [seno(220, 3, 44100, 0.3)]);
  const r = await rodar(["mixar", voz, curta, path.join(TMP, "x.wav")]);
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /--duracao 6/);
});
