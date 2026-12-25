#!/usr/bin/env node
/**
 * Contex OS — ganchos.js
 * Os ganchos (hooks) do Claude Code: o que roda sozinho, antes da resposta, sem
 * ninguém precisar lembrar. Ligados em .claude/settings.json.
 *
 *   escrita  antes de criar ou editar arquivo: barra chave de API, token ou senha
 *            escrita fora do .env (mesma regra do `verificar.js segredo`)
 *   comando  antes de rodar comando no terminal: barra o que imprimiria o .env ou
 *            o cofre na conversa (cat, grep, head…), porque o que aparece na
 *            conversa vai pro histórico
 *   inicio   ao abrir a sessão: a pausa do /pausar e as rotinas vencidas, em até
 *            três linhas, pra entrarem no primeiro retorno sem ninguém pedir
 *
 * Existe porque regra escrita no CLAUDE.md depende de o assistente lembrar dela no
 * meio de uma tarefa longa, e o gancho não depende. O hook de git
 * (.githooks/pre-commit) pega a chave na hora do commit; este pega antes, na hora
 * em que ela seria escrita, quando ainda não existe em arquivo nenhum.
 *
 * Contrato do Claude Code: recebe o JSON do evento pela entrada padrão. Pra barrar,
 * sai com código 2 e o motivo na saída de erro (o assistente lê e corrige). No
 * início da sessão, o que sai na saída padrão entra no contexto. Qualquer falha
 * interna sai com 0 e calada: gancho quebrado não pode travar o trabalho.
 *
 * Só no Claude Code. No Codex o evento de edição chega como `apply_patch` e a
 * confiança no gancho é dada um por um; lá valem o pre-commit e o CI.
 *
 * Uso (o Claude Code chama sozinho; à mão, pra testar):
 *   echo '{"tool_name":"Write","tool_input":{"file_path":"x.md","content":"..."}}' | node scripts/ganchos.js escrita
 *   echo '{"tool_name":"Bash","tool_input":{"command":"cat .env"}}' | node scripts/ganchos.js comando
 *   node scripts/ganchos.js inicio
 *
 * Node 18+, sem dependência.
 */

const fs = require("fs");
const path = require("path");

const BARRAR = 2;

function lerEntrada() {
  try {
    const bruto = fs.readFileSync(0, "utf8");
    return bruto.trim() ? JSON.parse(bruto) : {};
  } catch {
    return {};
  }
}

// ─────────────────────────── escrita ───────────────────────────

/** O .env e o cofre são o lugar da chave. Modelo (.env.example) não é: ali chave é vazamento. */
function lugarDeChave(arquivo) {
  const nome = path.basename(arquivo || "");
  if (/^\.env(\.(example|sample|template|modelo|dist))$/i.test(nome)) return false;
  if (/^\.env(\.[A-Za-z0-9_-]+)?$/.test(nome)) return true;
  const { caminhoCofre } = require("./env.js");
  return path.resolve(arquivo) === caminhoCofre();
}

/** O texto novo que a ferramenta vai escrever, seja qual for o formato dela. */
function textoNovo(entrada) {
  const t = entrada.tool_input || {};
  const partes = [];
  if (typeof t.content === "string") partes.push(t.content);              // Write
  if (typeof t.new_string === "string") partes.push(t.new_string);        // Edit
  if (Array.isArray(t.edits)) for (const e of t.edits) if (e && typeof e.new_string === "string") partes.push(e.new_string);   // MultiEdit
  if (typeof t.new_source === "string") partes.push(t.new_source);        // NotebookEdit
  return partes.join("\n");
}

function escrita(entrada) {
  const t = entrada.tool_input || {};
  const arquivo = t.file_path || t.notebook_path || "";
  if (!arquivo || lugarDeChave(arquivo)) return 0;
  const { segredosNoTexto } = require("./segredo.js");
  const achados = segredosNoTexto(textoNovo(entrada));
  if (!achados.length) return 0;
  const lista = achados.slice(0, 3).map((a) => `  - ${a.nome} ("${a.trecho}")`).join("\n");
  process.stderr.write(
    `Bloqueado pelo Contex OS: ${path.basename(arquivo)} ia receber segredo escrito no arquivo.\n${lista}\n` +
    "Chave de API, token e senha moram só no .env da raiz ou no cofre ~/.contexos/.env, e o código lê de lá " +
    "(process.env, ou o require('./env.js') dos scripts). Escreva o nome da variável no lugar do valor. " +
    "Se for exemplo de molde e não chave de verdade, marque a linha com contexos:segredo-ok.\n"
  );
  return BARRAR;
}

// ─────────────────────────── comando ───────────────────────────

// Comando que mostra conteúdo de arquivo na tela. `ls .env`, `test -f .env` e
// `cp .env.example .env` não mostram valor nenhum e passam.
const LEITORES = new Set([
  "cat", "head", "tail", "less", "more", "bat", "nl", "tac", "grep", "egrep", "fgrep", "rg", "ag",
  "sed", "awk", "cut", "sort", "uniq", "strings", "xxd", "od", "hexdump", "base64", "diff", "type",
  "get-content", "gc", "select-string", "source", ".", "column", "jq", "pr", "fold",
]);
const ARQ_ENV = /(^|[\s"'=/\\:<])\.env(\.(local|production|development|test|staging))?(?=$|[\s"'|;&)>])/;
const ARQ_COFRE = /\.contexos[/\\]\.env|\$\{?CONTEXOS_COFRE\b|\.contexos[/\\]?(?=$|[\s"'])/;

function comando(entrada) {
  const cmd = String((entrada.tool_input || {}).command || "");
  if (!cmd) return 0;
  // cada pedaço entre |, ;, && e || é um comando; o leitor é a primeira palavra
  for (const parte of cmd.split(/\|\||&&|[|;\n]/)) {
    const palavras = parte.trim().replace(/^(?:sudo\s+|env\s+|[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/, "").split(/\s+/);
    const exe = (palavras[0] || "").replace(/^.*[/\\]/, "").toLowerCase();
    if (!LEITORES.has(exe)) continue;
    const resto = palavras.slice(1).join(" ");
    if (!ARQ_ENV.test(" " + resto) && !ARQ_COFRE.test(resto)) continue;
    process.stderr.write(
      "Bloqueado pelo Contex OS: esse comando mostraria o conteúdo do .env ou do cofre, e a chave entraria na conversa " +
      "(e no histórico dela). Pra saber o que está definido, sem valor: node scripts/conectar.js status. " +
      "Pra provar que uma chave funciona: node scripts/conectar.js testar <ferramenta>.\n"
    );
    return BARRAR;
  }
  return 0;
}

// ─────────────────────────── início da sessão ───────────────────────────

/** Campo "**Nome:** valor" do sessao.md do /pausar. */
function campo(texto, nome) {
  const m = texto.match(new RegExp(`^\\*\\*${nome}:\\*\\*\\s*(.+)$`, "mi"));
  return m ? m[1].trim() : null;
}

function inicio() {
  const raiz = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const linhas = [];

  const sessao = path.join(raiz, "_memoria", "sessao.md");
  if (fs.existsSync(sessao)) {
    const t = fs.readFileSync(sessao, "utf8");
    const quando = (t.match(/^#\s*Sessão pausada\s*[—-]\s*(\d{1,2}\/\d{1,2})/m) || [])[1];
    const fazendo = campo(t, "Fazendo");
    const proxima = campo(t, "Próxima ação");
    if (fazendo || proxima) {
      linhas.push(`- Pausa${quando ? ` de ${quando}` : ""} (_memoria/sessao.md): ${fazendo || "[sem o campo Fazendo]"}` +
        (proxima ? `. Próxima ação: ${proxima}` : ""));
    }
  }

  const rotinas = path.join(raiz, "rotinas.md");
  if (fs.existsSync(rotinas)) {
    const { listarVencidas, fmtCurto } = require("./rotinas.js");
    const v = listarVencidas(rotinas);
    if (v.length) {
      const nomes = v.slice(0, 4).map((r) => `${r.rotina} (${r.nunca ? "nunca rodou" : `desde ${fmtCurto(r.desde)}`})`).join("; ");
      linhas.push(`- ${v.length} rotina(s) vencida(s) em rotinas.md: ${nomes}${v.length > 4 ? "; …" : ""}`);
    }
  }

  if (!linhas.length) return 0;
  console.log(
    "Contex OS, início da sessão (conferido por comando, não pela memória):\n" + linhas.join("\n") +
    "\nMencionar isso em uma linha no primeiro retorno, sem interromper o que o usuário pediu."
  );
  return 0;
}

// ─────────────────────────── entrada ───────────────────────────

if (require.main === module) {
  const qual = process.argv[2];
  let codigo = 0;
  try {
    if (qual === "escrita") codigo = escrita(lerEntrada());
    else if (qual === "comando") codigo = comando(lerEntrada());
    else if (qual === "inicio") codigo = inicio();
    else {
      console.log("Uso: node scripts/ganchos.js escrita|comando|inicio   (o Claude Code chama pelo .claude/settings.json)");
    }
  } catch {
    codigo = 0;   // gancho com defeito não trava a sessão; o CI e o pre-commit seguem de guarda
  }
  process.exitCode = codigo;   // sem process.exit: a mensagem pro assistente precisa chegar inteira antes de o processo sair
}

module.exports = { escrita, comando, inicio, lugarDeChave, textoNovo };
