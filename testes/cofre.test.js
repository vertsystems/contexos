// Chaves fora da pasta (scripts/env.js, conectar.js cofre) e os ganchos do
// Claude Code (scripts/ganchos.js, .claude/settings.json). Rodar com
// `node --test testes/*.test.js`.
//
// As chaves de mentira são montadas por concatenação: escritas inteiras, o
// próprio `verificar.js segredo` (e o gancho de escrita) acusariam este arquivo.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RAIZ = path.resolve(__dirname, "..");
const SCRIPTS = path.join(RAIZ, "scripts");
const CHAVE = "sk-" + "a1b2c3d4e5".repeat(3);
const TOKEN_GH = "ghp" + "_" + "x".repeat(30);

function pasta(prefixo) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefixo));
}

/** Roda um script com o cofre apontado pra uma pasta de teste (nunca o ~/.contexos de verdade). */
function rodar(script, args, { cwd, cofre, entrada, env = {} } = {}) {
  return spawnSync(process.execPath, [path.join(SCRIPTS, script), ...args], {
    cwd, input: entrada, encoding: "utf8", timeout: 30000,
    env: { ...process.env, CONTEXOS_COFRE: cofre, OPENAI_API_KEY: "", GEMINI_API_KEY: "", ...env },
  });
}

// ─────────────────────────── env.js ───────────────────────────

test("env.js: ambiente do terminal vence a pasta, a pasta vence o cofre, e nome com número carrega", () => {
  const ws = pasta("contexos-ws-");
  const cofre = path.join(pasta("contexos-home-"), ".contexos", ".env");
  fs.mkdirSync(path.dirname(cofre), { recursive: true });
  fs.writeFileSync(cofre, "A_KEY=do-cofre\nB_KEY=do-cofre\nR2_TOKEN=r2\n", { mode: 0o600 });
  fs.writeFileSync(path.join(ws, ".env"), "B_KEY=da-pasta\nC_KEY=da-pasta\n");
  const r = spawnSync(process.execPath, ["-e", `
    const e = require(${JSON.stringify(path.join(SCRIPTS, "env.js"))});
    const l = e.lerEnv();
    console.log(JSON.stringify({ vars: l.vars, origem: l.origem, amb: e.ambiente().C_KEY, avisos: l.avisos }));`],
  { cwd: ws, encoding: "utf8", env: { ...process.env, CONTEXOS_COFRE: cofre, C_KEY: "do-terminal" } });
  assert.equal(r.status, 0, r.stderr);
  const o = JSON.parse(r.stdout);
  assert.equal(o.vars.A_KEY, "do-cofre");
  assert.equal(o.vars.B_KEY, "da-pasta");
  assert.equal(o.vars.R2_TOKEN, "r2", "nome com número carrega");
  assert.equal(o.origem.A_KEY, "cofre");
  assert.equal(o.origem.B_KEY, "pasta");
  assert.equal(o.amb, "do-terminal");
  assert.deepEqual(o.avisos, []);
});

test("env.js: acusa a forma torta do arquivo e o cofre legível por outros usuários", { skip: process.platform === "win32" && "permissão de arquivo é do Mac e do Linux" }, () => {
  const { lerArquivo } = require("../scripts/env.js");
  const d = pasta("contexos-forma-");
  const f = path.join(d, ".env");
  fs.writeFileSync(f, "\uFEFFexport A_KEY=1\nB_KEY = 2\nC_KEY=\"3\"\nlinha solta\n");
  const r = lerArquivo(f);
  assert.equal(r.vars.A_KEY, "1");
  assert.equal(r.vars.C_KEY, "3");
  assert.equal(r.avisos.length, 5, r.avisos.join(" | "));

  const cofre = path.join(d, "cofre.env");
  fs.writeFileSync(cofre, "X_KEY=1\n", { mode: 0o644 });
  fs.chmodSync(cofre, 0o644);
  const s = spawnSync(process.execPath, ["-e", `console.log(require(${JSON.stringify(path.join(SCRIPTS, "env.js"))}).lerEnv().avisos.join("|"))`],
    { cwd: d, encoding: "utf8", env: { ...process.env, CONTEXOS_COFRE: cofre } });
  assert.match(s.stdout, /chmod 600/);
});

test("env.js: reconhece pasta sincronizada e separa segredo de configuração", () => {
  const { nuvemDe, ehSegredo } = require("../scripts/env.js");
  assert.equal(nuvemDe("/Users/x/Library/CloudStorage/GoogleDrive-x@gmail.com/Meu Drive/negocio"), "Google Drive");
  assert.equal(nuvemDe("G:\\Meu Drive\\negocio"), "Google Drive");
  assert.equal(nuvemDe("/Users/x/Library/CloudStorage/Dropbox/negocio"), "Dropbox");
  assert.equal(nuvemDe("/Users/x/Library/Mobile Documents/com~apple~CloudDocs/negocio"), "iCloud");
  assert.equal(nuvemDe("C:\\Users\\x\\OneDrive - Empresa\\negocio"), "OneDrive");
  assert.equal(nuvemDe("/Users/x/Documentos/negocio"), null);
  for (const n of ["OPENAI_API_KEY", "VERCEL_TOKEN", "SUPABASE_SERVICE_ROLE_KEY", "DATABASE_URL", "PADARIA_META_PAGE_ACCESS_TOKEN", "MIRLI_API_TOKEN"]) assert.ok(ehSegredo(n), n);
  for (const n of ["SITE_URL", "META_PAGE_ID", "SUPABASE_URL", "CLOUDFLARE_ACCOUNT_ID", "TRANSCRICAO_PROVEDOR", "MIRLI_URL"]) assert.ok(!ehSegredo(n), n);
});

// ─────────────────────────── conectar.js cofre ───────────────────────────

test("conectar.js cofre: leva a chave pro cofre, tira da pasta, deixa configuração e respeita conflito", { skip: process.platform === "win32" && "caminho de teste do Mac e do Linux" }, () => {
  const casa = pasta("contexos-home-");
  const cofre = path.join(casa, ".contexos", ".env");
  // pasta com cara de Google Drive: o status tem que acusar
  const ws = path.join(pasta("contexos-nuvem-"), "Library", "CloudStorage", "GoogleDrive-x", "Meu Drive", "negocio");
  fs.mkdirSync(ws, { recursive: true });
  fs.writeFileSync(path.join(ws, ".env"), `# minhas chaves\r\nOPENAI_API_KEY=${CHAVE}\r\nVERCEL_TOKEN=pasta\r\nSITE_URL=https://exemplo.com.br\r\n`);
  fs.mkdirSync(path.dirname(cofre), { recursive: true });
  // contexos:segredo-ok — valor de teste, não é chave
  fs.writeFileSync(cofre, "VERCEL_TOKEN=outro-valor\n", { mode: 0o600 });

  const st = rodar("conectar.js", ["status"], { cwd: ws, cofre });
  assert.equal(st.status, 1, st.stdout);
  assert.match(st.stdout, /pasta do Google Drive: OPENAI_API_KEY, VERCEL_TOKEN sobe/);
  assert.doesNotMatch(st.stdout, new RegExp(CHAVE), "o status nunca mostra o valor");

  const r = rodar("conectar.js", ["cofre", "--tudo"], { cwd: ws, cofre });
  assert.equal(r.status, 1, "conflito sai com 1");
  assert.match(r.stdout, /OPENAI_API_KEY foi pro cofre/);
  assert.match(r.stdout, /VERCEL_TOKEN existe no cofre com outro valor/);
  assert.doesNotMatch(r.stdout, new RegExp(CHAVE));

  const local = fs.readFileSync(path.join(ws, ".env"), "utf8");
  assert.doesNotMatch(local, /OPENAI_API_KEY/);
  assert.match(local, /VERCEL_TOKEN=pasta/, "conflito fica na pasta");
  assert.match(local, /SITE_URL=/, "configuração fica na pasta");
  assert.match(local, /\r\n/, "o fim de linha do Windows se mantém");
  const noCofre = fs.readFileSync(cofre, "utf8");
  assert.ok(noCofre.includes(`OPENAI_API_KEY=${CHAVE}`));
  assert.match(noCofre, /VERCEL_TOKEN=outro-valor/);   // contexos:segredo-ok — valor de teste
  assert.equal(fs.statSync(cofre).mode & 0o777, 0o600);
});

// ─────────────────────────── ganchos.js ───────────────────────────

const gancho = (qual, evento, opcoes = {}) => rodar("ganchos.js", [qual], { entrada: JSON.stringify(evento), ...opcoes });

test("gancho escrita: barra chave fora do .env, deixa o .env e o texto limpo passarem", () => {
  const escrever = (file_path, content) => gancho("escrita", { tool_name: "Write", tool_input: { file_path, content } });
  let r = escrever("/x/conteudo/post.md", `texto\nOPENAI_API_KEY=${CHAVE}\n`);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Bloqueado pelo Contex OS/);
  assert.doesNotMatch(r.stderr, new RegExp(CHAVE), "o motivo mostra a chave cortada, não inteira");
  assert.equal(escrever("/x/.env", `OPENAI_API_KEY=${CHAVE}\n`).status, 0);
  assert.equal(escrever("/x/.env.example", `OPENAI_API_KEY=${CHAVE}\n`).status, 2, "modelo não é lugar de chave");
  assert.equal(escrever("/x/app.js", "const chave = process.env.OPENAI_API_KEY;\n").status, 0);
  assert.equal(escrever("/x/molde.md", `# contexos:segredo-ok\nOPENAI_API_KEY=${CHAVE}\n`).status, 0, "exemplo marcado passa");

  r = gancho("escrita", { tool_name: "Edit", tool_input: { file_path: "/x/app.js", old_string: "a", new_string: `const token = "${TOKEN_GH}"` } });
  assert.equal(r.status, 2);
  r = gancho("escrita", { tool_name: "MultiEdit", tool_input: { file_path: "/x/app.js", edits: [{ old_string: "a", new_string: "b" }, { old_string: "c", new_string: TOKEN_GH }] } });
  assert.equal(r.status, 2);
  assert.equal(gancho("escrita", {}).status, 0, "evento vazio não trava nada");
});

test("gancho comando: barra o que mostraria o .env ou o cofre; o resto passa", () => {
  const bloqueados = ["cat .env", "grep OPENAI .env | head -1", "cd site && cat ../.env", "head -3 ./.env.local", "cat ~/.contexos/.env", "Get-Content .env", "sed -n 1p .env"];
  const livres = ["cat .env.example", "ls -la .env", "cp .env.example .env", "node scripts/conectar.js status", "cat .envrc", "git check-ignore -q .env", "echo pronto"];
  for (const c of bloqueados) assert.equal(gancho("comando", { tool_name: "Bash", tool_input: { command: c } }).status, 2, c);
  for (const c of livres) assert.equal(gancho("comando", { tool_name: "Bash", tool_input: { command: c } }).status, 0, c);
});

test("gancho inicio: traz a pausa e a rotina vencida; calado quando não há nada", () => {
  const ws = pasta("contexos-inicio-");
  let r = rodar("ganchos.js", ["inicio"], { cwd: ws, env: { CLAUDE_PROJECT_DIR: ws } });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), "", "sem pausa e sem rotina, nada entra no contexto");

  fs.mkdirSync(path.join(ws, "_memoria"));
  fs.writeFileSync(path.join(ws, "_memoria", "sessao.md"),
    "# Sessão pausada — 14/06/2026 18:40\n\n**Fazendo:** /proposta: site da Padaria\n**Próxima ação:** escrever a seção Investimento\n");
  fs.writeFileSync(path.join(ws, "rotinas.md"), [
    "# Rotinas", "", "## Ativas", "",
    "| Rotina | Quando | Executa | Entrega | Modo | Última execução | Resultado |",
    "|---|---|---|---|---|---|---|",
    "| Caixa da semana | toda segunda 9h | /caixa | caixa.md | manual | 01/01/2020 | útil |",
    "", "## Desligadas", "", "## Histórico", "",
  ].join("\n"));
  r = rodar("ganchos.js", ["inicio"], { cwd: ws, env: { CLAUDE_PROJECT_DIR: ws } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Pausa de 14\/06 .*site da Padaria.*Próxima ação: escrever a seção Investimento/);
  assert.match(r.stdout, /1 rotina\(s\) vencida\(s\).*Caixa da semana/);
});

test(".claude/settings.json: JSON válido, ganchos apontam pra script que existe, .env e cofre negados", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(RAIZ, ".claude", "settings.json"), "utf8"));
  const comandos = Object.values(cfg.hooks).flat().flatMap((h) => h.hooks.map((x) => x.command));
  assert.ok(comandos.length >= 3);
  for (const c of comandos) {
    const s = c.match(/scripts\/([a-z-]+\.js)/)[1];
    assert.ok(fs.existsSync(path.join(SCRIPTS, s)), c);
    assert.match(c, /\$\{CLAUDE_PROJECT_DIR\}/, "a forma com chaves funciona no bash e no PowerShell");
  }
  const casou = (evento, nome) => cfg.hooks[evento].some((h) => new RegExp(`^(?:${h.matcher})$`).test(nome));
  for (const t of ["Write", "Edit", "MultiEdit", "NotebookEdit", "Bash"]) assert.ok(casou("PreToolUse", t), t);
  assert.ok(casou("SessionStart", "startup"));
  for (const r of ["Read(**/.env)", "Edit(**/.env)", "Read(~/.contexos/**)", "Edit(~/.contexos/**)"]) assert.ok(cfg.permissions.deny.includes(r), r);
  // nada que publica, envia, apaga ou gasta crédito entra liberado
  for (const a of cfg.permissions.allow) assert.doesNotMatch(a, /push|rm |gerar-imagem|audio\.js (?!conferir)|transcrever|atualizar|ia\.js (?!status)|testar|cofre/, a);
});
