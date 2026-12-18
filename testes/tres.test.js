// Peça 3D (scripts/tres.js e templates/design/3d/). Rodar com `node --test testes/*.test.js`.
//
// O que se prova sem rede: o mapa de importação fixa a versão e leva hash de todo arquivo JS,
// o `embutir` não duplica bloco quando roda de novo e recusa página com outro mapa, e cada peça
// tem o formato que o `embutir` precisa. Com rede e Chrome: os hashes fixados batem com o que o
// jsDelivr serve, e o molde passa no `conferir` (sobe, redesenha, pausa, orçamento, reserva).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { VERSAO, ARQUIVOS, mapa } = require("../scripts/tres.js");
const { acharNavegador } = require("../scripts/impressao.js");

const RAIZ = path.resolve(__dirname, "..");
const TRES = path.join(RAIZ, "scripts", "tres.js");
const MOLDE = path.join(RAIZ, "templates", "design", "3d", "exemplo.html");
const chrome = acharNavegador();
const rodar = (...args) => spawnSync(process.execPath, [TRES, ...args], { encoding: "utf8", timeout: 240000 });

async function temRede() {
  try {
    const r = await fetch(`https://cdn.jsdelivr.net/npm/three@${VERSAO}/package.json`, { signal: AbortSignal.timeout(8000) });
    return r.ok;
  } catch { return false; }
}

test("mapa: versão fixa e hash de cada arquivo JS, no CDN e em pasta local", () => {
  for (const prefixo of [undefined, "./3d/three/"]) {
    const m = mapa(prefixo);
    const base = prefixo || `https://cdn.jsdelivr.net/npm/three@${VERSAO}/`;
    assert.equal(m.imports.three, base + "build/three.module.min.js");
    assert.equal(m.imports["three/addons/"], base + "examples/jsm/");
    const js = Object.keys(ARQUIVOS).filter((a) => a.endsWith(".js"));
    assert.deepEqual(Object.keys(m.integrity).sort(), js.map((a) => base + a).sort());
    for (const h of Object.values(m.integrity)) assert.match(h, /^sha384-[A-Za-z0-9+/]{64}$/);
  }
  assert.match(VERSAO, /^\d+\.\d+\.\d+$/, "versão exata, nunca faixa nem latest");
});

test("embutir: roda duas vezes sem duplicar, o mapa vem antes de qualquer módulo, e recusa outro mapa", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-tres-"));
  const arq = path.join(dir, "p.html");
  fs.copyFileSync(MOLDE, arq);
  assert.equal(rodar("embutir", arq).status, 0);
  assert.equal(rodar("embutir", arq).status, 0);
  const html = fs.readFileSync(arq, "utf8");
  assert.equal((html.match(/<script type="importmap">/g) || []).length, 1, "um mapa só");
  assert.equal((html.match(/<!-- contexos:3d -->/g) || []).length, 1, "um bloco de runtime só");
  assert.ok(html.indexOf('type="importmap"') < html.indexOf('type="module"'), "o mapa vem antes do módulo");
  assert.match(html, /config\.pecas\["torno"\] = \(\(\) => \{/);
  assert.ok(!/^export default/m.test(html.split("<!-- contexos:3d -->")[1]), "a peça entra como função, sem export solto");

  const outro = path.join(dir, "outro.html");
  fs.writeFileSync(outro, '<!doctype html><html><head><meta charset="utf-8"><script type="importmap">{"imports":{}}</script></head><body><div data-cena="torno"></div></body></html>');
  const r = rodar("embutir", outro);
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /já tem outro <script type="importmap">/);
});

test("peças: um export default no começo da linha, id igual ao nome do arquivo", async () => {
  const pasta = path.join(RAIZ, "templates", "design", "3d", "pecas");
  for (const f of fs.readdirSync(pasta)) {
    const src = fs.readFileSync(path.join(pasta, f), "utf8");
    assert.equal((src.match(/^export default\b/gm) || []).length, 1, f);
    const mod = await import(path.join(pasta, f));
    assert.equal(mod.default.id, f.replace(/\.js$/, ""), f);
    assert.equal(typeof mod.default.montar, "function", f);
  }
});

test("rede: os hashes fixados batem com o que o jsDelivr serve", { timeout: 120000 }, async (t) => {
  if (!(await temRede())) return t.skip("sem conexão com o jsDelivr");
  for (const arq of ["build/three.module.min.js", "build/three.core.min.js", "examples/jsm/environments/RoomEnvironment.js"]) {
    const r = await fetch(`https://cdn.jsdelivr.net/npm/three@${VERSAO}/${arq}`);
    const h = "sha384-" + crypto.createHash("sha384").update(Buffer.from(await r.arrayBuffer())).digest("base64");
    assert.equal(h, ARQUIVOS[arq], arq);
  }
});

test("navegador: o molde passa no conferir (sobe, redesenha, pausa, orçamento, reserva, movimento reduzido)", { timeout: 300000 }, async (t) => {
  if (!chrome) return t.skip("sem Chrome nesta máquina");
  if (!(await temRede())) return t.skip("sem conexão com o jsDelivr");
  const r = rodar("conferir", MOLDE);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /redesenha ao rolar/);
  assert.match(r.stdout, /para de desenhar quando sai da tela/);
  assert.match(r.stdout, /a imagem de reserva aparece no lugar/);
  assert.match(r.stdout, /o three\.js não é baixado/);
});
