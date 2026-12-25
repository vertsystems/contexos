// A atualização nunca perde edição do usuário. Rodar com `node --test testes/*.test.js`.
//
// Cada teste monta, numa pasta temporária, um "produto" (repositório git com
// os scripts reais) e um "cliente" que clonou esse produto, e roda os comandos
// do jeito que a skill /atualizar-sistema roda. Os três primeiros casos eram
// perda silenciosa antes do scripts/atualizar.js existir.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

const RAIZ = path.resolve(__dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "contexos-testes-"));
const GITCONFIG = path.join(TMP, "gitconfig-vazio");
fs.writeFileSync(GITCONFIG, "");
const env = {
  ...process.env,
  GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: GITCONFIG,
  GIT_AUTHOR_NAME: "teste", GIT_AUTHOR_EMAIL: "teste@exemplo.invalid",
  GIT_COMMITTER_NAME: "teste", GIT_COMMITTER_EMAIL: "teste@exemplo.invalid",
};

let seq = 0;
const pasta = (nome) => { const d = path.join(TMP, `${nome}-${++seq}`); fs.mkdirSync(d, { recursive: true }); return d; };
const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" });
const escrever = (dir, rel, txt) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), txt); };
const ler = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
const existe = (dir, rel) => fs.existsSync(path.join(dir, rel));
const commit = (dir, msg) => { git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", msg); };

function rodar(cwd, script, ...args) {
  const r = spawnSync(process.execPath, [path.join(cwd, "scripts", script), ...args], { cwd, env, encoding: "utf8" });
  return { codigo: r.status, saida: r.stdout + r.stderr };
}

/** Produto v1: regras, scripts reais e três skills. */
function produto() {
  const dir = pasta("produto");
  git(dir, "init", "-q", "-b", "main");
  escrever(dir, "CLAUDE.md", "# Contex OS\n\n## Duas IAs, uma base\n\nRegras.\n");
  for (const s of ["ia.js", "atualizar.js"]) escrever(dir, `scripts/${s}`, ler(RAIZ, `scripts/${s}`));
  escrever(dir, ".claude/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\ncarrossel v1\n");
  escrever(dir, ".claude/skills/seo/SKILL.md", "---\nname: seo\n---\nseo v1, lê .claude/skills/marca e o CLAUDE.md\n");
  escrever(dir, ".claude/skills/marca/SKILL.md", "---\nname: marca\n---\nmarca v1\n");
  escrever(dir, "templates/molde.md", "molde v1\n");
  escrever(dir, "README.md", "Contex OS\n");
  assert.equal(rodar(dir, "ia.js", "claude").codigo, 0);   // gera o AGENTS.md de visita, como no produto real
  commit(dir, "v1");
  return dir;
}

function clonar(prod) {
  const dir = pasta("cliente");
  git(TMP, "clone", "-q", prod, dir);
  git(dir, "remote", "rename", "origin", "contexos");
  return dir;
}

const buscar = (cli) => git(cli, "fetch", "-q", "contexos", "main");

test("base Claude Code: edição em skill que o produto não mudou fica com o usuário", () => {
  const prod = produto();
  const cli = clonar(prod);
  escrever(cli, ".claude/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\ncarrossel v1 + EDIÇÃO DO CLIENTE\n");
  commit(cli, "salvar");

  escrever(prod, ".claude/skills/seo/SKILL.md", "---\nname: seo\n---\nseo v2\n");
  escrever(prod, ".claude/settings.json", "{ \"hooks\": {} }\n");
  commit(prod, "v2: seo novo");
  buscar(cli);

  const plano = rodar(cli, "atualizar.js", "plano");
  assert.equal(plano.codigo, 0, plano.saida);
  assert.match(plano.saida, /Skills atualizadas \(1\): seo/);
  assert.match(plano.saida, /Editadas por você, sem novidade do produto \(1\): carrossel/);
  assert.match(plano.saida, /v2: seo novo/);

  const ap = rodar(cli, "atualizar.js", "aplicar");
  assert.equal(ap.codigo, 0, ap.saida);
  assert.match(ler(cli, ".claude/skills/carrossel/SKILL.md"), /EDIÇÃO DO CLIENTE/);
  assert.match(ler(cli, ".claude/skills/seo/SKILL.md"), /seo v2/);
  assert.ok(existe(cli, ".claude/settings.json"), "permissões e ganchos chegam numa base Claude Code");
  assert.ok(ler(cli, ".contexos-versao").includes(git(prod, "rev-parse", "HEAD").trim()));
  assert.ok(!existe(cli, "_backup"), "nada foi sobrescrito, então não há backup");
});

test("segunda atualização: o que veio do produto não vira conflito falso, e o conflito real fica com o usuário", () => {
  const prod = produto();
  const cli = clonar(prod);
  escrever(cli, ".claude/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\ncarrossel v1 + EDIÇÃO DO CLIENTE\n");
  commit(cli, "salvar");
  escrever(prod, ".claude/skills/seo/SKILL.md", "---\nname: seo\n---\nseo v2\n");
  commit(prod, "v2");
  buscar(cli);
  assert.equal(rodar(cli, "atualizar.js", "aplicar").codigo, 0);
  commit(cli, "salvar pós-atualização");

  escrever(prod, ".claude/skills/seo/SKILL.md", "---\nname: seo\n---\nseo v3\n");
  escrever(prod, ".claude/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\ncarrossel v3\n");
  commit(prod, "v3");
  buscar(cli);

  const plano = rodar(cli, "atualizar.js", "plano");
  assert.match(plano.saida, /Skills atualizadas \(1\): seo/);
  assert.match(plano.saida, /Conflito: você editou e o produto também mudou \(1\): carrossel/);
  assert.match(plano.saida, /--substituir carrossel/);

  assert.equal(rodar(cli, "atualizar.js", "aplicar").codigo, 0);
  assert.match(ler(cli, ".claude/skills/carrossel/SKILL.md"), /EDIÇÃO DO CLIENTE/, "conflito sem --substituir mantém a do usuário");
  assert.match(ler(cli, ".claude/skills/seo/SKILL.md"), /seo v3/);
  commit(cli, "salvar");

  // v4 não toca no carrossel: a escolha de manter não é perguntada de novo
  escrever(prod, "templates/molde.md", "molde v4\n");
  commit(prod, "v4");
  buscar(cli);
  const plano4 = rodar(cli, "atualizar.js", "plano");
  assert.match(plano4.saida, /Editadas por você, sem novidade do produto \(1\): carrossel/);
  assert.doesNotMatch(plano4.saida, /Conflito/);
});

test("--substituir traz a versão nova e guarda a do usuário no _backup, fora da pasta de skills", () => {
  const prod = produto();
  const cli = clonar(prod);
  escrever(cli, ".claude/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\nEDIÇÃO DO CLIENTE\n");
  commit(cli, "salvar");
  escrever(prod, ".claude/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\ncarrossel v2\n");
  commit(prod, "v2");
  buscar(cli);

  const errado = rodar(cli, "atualizar.js", "aplicar", "--substituir", "carossel");
  assert.equal(errado.codigo, 1, "nome errado não pode aplicar pela metade");
  assert.match(ler(cli, ".claude/skills/carrossel/SKILL.md"), /EDIÇÃO DO CLIENTE/);

  const ap = rodar(cli, "atualizar.js", "aplicar", "--substituir", "carrossel");
  assert.equal(ap.codigo, 0, ap.saida);
  assert.match(ler(cli, ".claude/skills/carrossel/SKILL.md"), /carrossel v2/);
  const [stamp] = fs.readdirSync(path.join(cli, "_backup"));
  assert.match(ler(cli, `_backup/${stamp}/skills/carrossel/SKILL.md`), /EDIÇÃO DO CLIENTE/);
  assert.ok(!existe(cli, `_backup/${stamp}/.claude`), "backup não pode ter .claude/skills, senão vira skill carregada");
  assert.match(ap.saida, /a versão de antes está em _backup\//);
});

test("base Codex: a versão nova chega convertida, sem passar por .claude/, e a edição fica", () => {
  const prod = produto();
  const cli = clonar(prod);
  assert.equal(rodar(cli, "ia.js", "codex").codigo, 0);
  commit(cli, "instalar no Codex");
  escrever(cli, ".agents/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\ncarrossel v1 + EDIÇÃO DO CLIENTE\n");
  commit(cli, "salvar");

  escrever(prod, ".claude/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\ncarrossel v2\n");
  escrever(prod, ".claude/skills/seo/SKILL.md", "---\nname: seo\n---\nseo v2, lê .claude/skills/marca e o CLAUDE.md\n");
  escrever(prod, ".claude/skills/oferta/SKILL.md", "---\nname: oferta\n---\noferta v2\n");
  escrever(prod, ".claude/settings.json", "{ \"hooks\": {} }\n");   // é do Claude Code: não pode chegar aqui
  commit(prod, "v2");
  buscar(cli);

  const plano = rodar(cli, "atualizar.js", "plano");
  assert.match(plano.saida, /base Codex/);
  assert.match(plano.saida, /Skills novas \(1\): oferta/);
  assert.match(plano.saida, /Skills atualizadas \(1\): seo/, "seo intocado no Codex é versão antiga do produto, convertida");
  assert.match(plano.saida, /Conflito: você editou e o produto também mudou \(1\): carrossel/);

  const ap = rodar(cli, "atualizar.js", "aplicar");
  assert.equal(ap.codigo, 0, ap.saida);
  assert.ok(!existe(cli, ".claude"), "nada pode passar por .claude/ numa base Codex");
  assert.equal(ler(cli, ".agents/skills/seo/SKILL.md"), "---\nname: seo\n---\nseo v2, lê .agents/skills/marca e o AGENTS.md\n");
  assert.ok(existe(cli, ".agents/skills/oferta/SKILL.md"));
  assert.match(ler(cli, ".agents/skills/carrossel/SKILL.md"), /EDIÇÃO DO CLIENTE/);
});

test("origem em pasta (zip, sem histórico): arquivo diferente é trocado, com backup", () => {
  const prod = produto();
  const cli = pasta("cliente-zip");
  for (const f of ["CLAUDE.md", "AGENTS.md", "README.md", "scripts", "templates", ".claude"]) fs.cpSync(path.join(prod, f), path.join(cli, f), { recursive: true });
  escrever(cli, ".claude/skills/carrossel/SKILL.md", "EDIÇÃO DO CLIENTE\n");
  const zip = pasta("zip");
  for (const f of ["README.md", "scripts", "templates", ".claude"]) fs.cpSync(path.join(prod, f), path.join(zip, f), { recursive: true });
  escrever(zip, ".claude/skills/carrossel/SKILL.md", "carrossel v2\n");

  const ap = rodar(cli, "atualizar.js", "aplicar", zip);
  assert.equal(ap.codigo, 0, ap.saida);
  assert.equal(ler(cli, ".claude/skills/carrossel/SKILL.md"), "carrossel v2\n");
  const [stamp] = fs.readdirSync(path.join(cli, "_backup"));
  assert.equal(ler(cli, `_backup/${stamp}/skills/carrossel/SKILL.md`), "EDIÇÃO DO CLIENTE\n");
  assert.ok(!existe(cli, ".contexos-versao"), "sem git não há versão pra registrar");
});

test("ia.js: skill com o mesmo nome nas duas pastas e conteúdo diferente vai pro _backup, com aviso", () => {
  const prod = produto();
  const cli = clonar(prod);
  escrever(cli, ".claude/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\nEDIÇÃO DO CLIENTE\n");
  escrever(cli, ".agents/skills/carrossel/SKILL.md", "---\nname: carrossel\n---\ncarrossel v1\n");      // sobra antiga
  escrever(cli, ".agents/skills/marca/SKILL.md", "---\nname: marca\n---\nmarca v1\n");               // igual: some sem barulho

  const r = rodar(cli, "ia.js", "claude");
  assert.equal(r.codigo, 0, r.saida);
  assert.match(r.saida, /⚠ 1 skill\(s\) estavam nas duas pastas com conteúdo diferente: carrossel/);
  const [stamp] = fs.readdirSync(path.join(cli, "_backup"));
  assert.match(ler(cli, `_backup/${stamp}/skills/carrossel/SKILL.md`), /EDIÇÃO DO CLIENTE/);
  assert.ok(!existe(cli, `_backup/${stamp}/skills/marca`), "skill igual nos dois lados não precisa de backup");
  assert.ok(!existe(cli, ".agents"));
});

test("base com as duas pastas de skills: atualizar recusa antes de mexer", () => {
  const prod = produto();
  const cli = clonar(prod);
  escrever(cli, ".agents/skills/x/SKILL.md", "x\n");
  buscar(cli);
  const r = rodar(cli, "atualizar.js", "aplicar");
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /existem ao mesmo tempo/);
});

test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));
