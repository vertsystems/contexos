// HTML → PNG do carrossel (scripts/gerar-png.js) e a legenda do YouTube antes da
// transcrição paga (scripts/transcrever.js). Rodar com `node --test testes/*.test.js`.
//
// O YouTube às vezes pede login a uma conexão ("confirme que não é um robô"), e o
// CI não pode depender dele: o teste de ponta a ponta usa um yt-dlp de mentira que
// devolve o que o de verdade devolve (o JSON do -J e o .vtt da legenda automática).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { acharNavegador } = require("../scripts/impressao.js");
const { tamanhoPNG } = require("../scripts/gerar-png.js");
const { escolherLegenda, vttParaTexto } = require("../scripts/transcrever.js");

const RAIZ = path.resolve(__dirname, "..");
const chrome = acharNavegador();

// ─────────────────────────── gerar-png.js ───────────────────────────

const CSS = `body{margin:0}.slide{width:1080px;height:1350px;position:relative;overflow:hidden;background:#F4EFE6;color:#1B1B1B;
  font-family:Georgia,serif;box-sizing:border-box;padding:96px}.slide h2{font-size:96px;margin:0}`;
const carrossel = (slides) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${slides}</body></html>`;

test("gerar-png: um PNG por slide, 1080×1350, e o enfeite marcado aria-hidden não é defeito", { skip: !chrome && "sem Chrome nesta máquina" }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-png-"));
  const html = path.join(d, "carrossel.html");
  fs.writeFileSync(html, carrossel(`
    <div class="slide"><h2>Primeiro</h2><span aria-hidden="true" style="position:absolute;right:-200px;bottom:-100px;font-size:500px">01</span></div>
    <div class="slide"><h2>Segundo</h2><p style="font-size:40px">Apoio.</p></div>`));
  const r = spawnSync(process.execPath, [path.join(RAIZ, "scripts", "gerar-png.js"), html, "--saida", path.join(d, "instagram")], { encoding: "utf8", timeout: 90000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const n of ["slide-01.png", "slide-02.png"]) {
    const t = tamanhoPNG(fs.readFileSync(path.join(d, "instagram", n)));
    assert.deepEqual(t, { largura: 1080, altura: 1350 }, n);
  }
});

test("gerar-png: acusa texto estourando, texto cortado, foto de fundo ausente e slide fora do tamanho", { skip: !chrome && "sem Chrome nesta máquina" }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-png-"));
  const html = path.join(d, "carrossel.html");
  fs.writeFileSync(html, carrossel(`
    <div class="slide"><h2 style="position:absolute;left:10px;white-space:nowrap">Título longo que estoura a borda direita do slide</h2></div>
    <div class="slide" style="background-image:url('nao-existe.png')"><div style="height:100px;overflow:hidden;font-size:48px">um<br>dois<br>três</div></div>
    <div class="slide" style="height:1300px"><h2>Baixo</h2></div>`));
  const r = spawnSync(process.execPath, [path.join(RAIZ, "scripts", "gerar-png.js"), html], { encoding: "utf8", timeout: 90000 });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /slide-01\.png: texto saindo do slide/);
  assert.match(r.stdout, /slide-02\.png: texto cortado pela caixa/);
  assert.match(r.stdout, /slide-02\.png: foto de fundo não existe: nao-existe\.png/);
  assert.match(r.stdout, /slide-03\.png: o slide mede 1080×1300/);
  assert.match(r.stdout, /4 problema\(s\)/, "cada defeito uma vez");
});

// ─────────────────────────── legenda do YouTube ───────────────────────────

test("legenda: a do canal vence; automática só no idioma do vídeo; tradução de máquina não conta", () => {
  const f = (o) => ({ codigo: o.codigo, automatica: o.automatica });
  assert.deepEqual(f(escolherLegenda({ subtitles: { "pt-BR": [], en: [], live_chat: [] }, automatic_captions: { "pt-orig": [] } })), { codigo: "pt-BR", automatica: false });
  assert.deepEqual(f(escolherLegenda({ subtitles: { live_chat: [] }, automatic_captions: { "pt-orig": [], pt: [], en: [] } })), { codigo: "pt-orig", automatica: true });
  assert.deepEqual(f(escolherLegenda({ language: "pt", automatic_captions: { pt: [], en: [] } })), { codigo: "pt", automatica: true });
  assert.equal(escolherLegenda({ language: "en", automatic_captions: { "en-orig": [], pt: [] } }), null, "vídeo em inglês: pt é tradução");
  assert.equal(escolherLegenda({ automatic_captions: { "en-orig": [], pt: [] } }), null, "sem idioma declarado, o -orig de outra língua denuncia a tradução");
  assert.deepEqual(f(escolherLegenda({ automatic_captions: { pt: [] } })), { codigo: "pt", automatica: true });
  assert.equal(escolherLegenda({}), null);
  assert.deepEqual(f(escolherLegenda({ subtitles: { "en-US": [] } }, "en")), { codigo: "en-US", automatica: false }, "outro idioma pedido");
});

// Forma real da legenda automática: cada bloco repete a linha anterior e traz a
// nova com o tempo de cada palavra; o bloco de 10 ms entre eles só repete.
const VTT = `WEBVTT
Kind: captions
Language: pt

00:00:00.000 --> 00:00:02.310 align:start position:0%

bom<00:00:00.480><c> dia</c><00:00:00.960><c> pessoal</c>

00:00:02.310 --> 00:00:02.320 align:start position:0%
bom dia pessoal


00:00:02.320 --> 00:00:05.000 align:start position:0%
bom dia pessoal
hoje<00:00:02.800><c> vamos</c><00:00:03.200><c> falar</c>

00:00:35.000 --> 00:00:37.000 align:start position:0%
hoje vamos falar
de<00:00:35.500><c> vendas</c><00:00:36.000><c> &amp;</c><00:00:36.200><c> preço</c>
`;

test("legenda: o .vtt vira texto com o minuto, sem a repetição da legenda automática", () => {
  assert.equal(vttParaTexto(VTT), "[00:00] bom dia pessoal hoje vamos falar\n[00:35] de vendas & preço");
  assert.equal(vttParaTexto("WEBVTT\n\n01:02:03.000 --> 01:02:04.000\nfim\n"), "[01:02:03] fim");
  assert.equal(vttParaTexto("WEBVTT\n"), "");
});

test("legenda: link do YouTube sai pela legenda, sem chave nenhuma e sem baixar o áudio", { skip: process.platform === "win32" && "o yt-dlp de mentira é um script com shebang" }, () => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-ytdlp-"));
  const log = path.join(bin, "chamadas.log");
  const vtt = path.join(bin, "legenda.vtt");
  fs.writeFileSync(vtt, VTT);
  fs.writeFileSync(path.join(bin, "yt-dlp"), `#!/usr/bin/env node
const fs = require("fs"), path = require("path");
const a = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(log)}, a.join(" ") + "\\n");
if (a.includes("-J")) { console.log(JSON.stringify({ title: "Vídeo de teste", duration: 40, language: "pt", subtitles: {}, automatic_captions: { "pt-orig": [{ ext: "vtt" }], en: [{ ext: "vtt" }] } })); process.exit(0); }
if (a.includes("--skip-download")) {
  const molde = a[a.indexOf("-o") + 1], lang = a[a.indexOf("--sub-langs") + 1];
  fs.copyFileSync(${JSON.stringify(vtt)}, molde.replace("%(ext)s", lang + ".vtt"));
  process.exit(0);
}
process.exit(9);   // baixar o áudio não pode acontecer neste teste
`, { mode: 0o755 });
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-transcricao-"));
  const saida = path.join(d, "transcricao.txt");
  const r = spawnSync(process.execPath, [path.join(RAIZ, "scripts", "transcrever.js"), "https://www.youtube.com/watch?v=teste", saida], {
    cwd: d, encoding: "utf8", timeout: 30000,
    env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH, OPENAI_API_KEY: "", GEMINI_API_KEY: "", CONTEXOS_COFRE: path.join(d, "sem-cofre.env") },
  });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /nada foi enviado a provedor nenhum/);
  const t = fs.readFileSync(saida, "utf8");
  assert.match(t, /^# Transcrição — Vídeo de teste/);
  assert.match(t, /Legenda do YouTube automática \(pt-orig\)/);
  assert.match(t, /\[00:35\] de vendas & preço/);
  const chamadas = fs.readFileSync(log, "utf8");
  assert.match(chamadas, /--write-auto-subs/);
  assert.doesNotMatch(chamadas, /bestaudio/, "não baixou o áudio");
});
