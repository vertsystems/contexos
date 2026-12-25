#!/usr/bin/env node
/**
 * Contex OS — segredo.js
 * As formas de segredo numa linha de texto: chave pelo prefixo do fornecedor
 * (sk-, AKIA, AIza, ghp_, xox…), chave privada em texto puro, string de conexão
 * com senha, e variável que termina em senha/token/key recebendo valor escrito.
 *
 * Mora aqui, separado, porque duas portas usam a mesma regra:
 *   - `node scripts/verificar.js segredo` varre o que está versionado no git
 *   - `node scripts/ganchos.js escrita` (gancho do Claude Code) barra a chave
 *     antes de ela ser escrita num arquivo que não é o .env
 * Regra copiada em dois lugares diverge; aqui ela é uma só.
 *
 * Linha com `contexos:segredo-ok` (nela ou na de cima) é exemplo de molde e fica
 * de fora. Linha acima de 2000 caracteres também (é dado embutido, não chave).
 *
 * Como módulo: const { segredosNoTexto, segredosNaLinha } = require("./segredo.js");
 * Node 18+, sem dependência.
 */

// Formas de chave: o valor se reconhece pelo formato, sem depender de como a
// variável foi batizada. Cada linha aqui é um prefixo publicado pelo próprio
// fornecedor, não um palpite.
const FORMAS_DE_CHAVE = [
  { re: /\bsk-[A-Za-z0-9_-]{20,}/g, nome: "chave da OpenAI (sk-…)" },
  { re: /\bAKIA[0-9A-Z]{16}\b/g, nome: "chave de acesso da AWS (AKIA…)" },
  { re: /\bAIza[0-9A-Za-z_-]{35}\b/g, nome: "chave do Google (AIza…)" },
  { re: /\bgh[pousr]_[A-Za-z0-9]{20,}/g, nome: "token do GitHub (ghp_…)" },
  { re: /\bxox[baprs]-[A-Za-z0-9-]{10,}/g, nome: "token do Slack (xox…)" },
  { re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g, nome: "chave privada em texto puro" },
  { re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@"'`]+:([^\s:/@"'`]+)@/g, nome: "string de conexão com senha embutida", valor: 1 },
];

const PALAVRA_DE_SEGREDO =
  "senha|password|passwd|pwd|secret|token|api[_-]?key|apikey|access[_-]?key|secret[_-]?key|client[_-]?secret|private[_-]?key";

// Nome de variável seguido de `=` ou `:`. O nome tem que TERMINAR na palavra:
// sem isso, `--token-espaco: 8px` e `design-tokens:` viram alarme, e "redesenha"
// acusa por causa do "senha" no fim da palavra.
const RE_ATRIBUICAO = /([A-Za-z0-9_$.\-[\]]{2,60})["']?\s*[:=]\s*([^\n]*)/g;
const RE_TERMINA_EM_SEGREDO = new RegExp(`(?:^|[^A-Za-zÀ-ÿ])(?:${PALAVRA_DE_SEGREDO})$`, "i");

// Valores que aparecem nos textos do próprio Contex OS como exemplo de
// preenchimento. Cada um está aqui porque é o texto do molde, não um valor de
// verdade. A lista é curta de propósito: crescer aqui é esconder segredo. Se a
// sua senha de produção é literalmente "senha", o problema não é este check.
const VALORES_DE_EXEMPLO = new Set([
  "senha", "password", "sua-senha", "sua-chave", "seu-token",
  "cole-a-chave-aqui", "sk-cole-a-chave-aqui", "abc123",
  "changeme", "troque-isso", "xxx", "xxxxx",
]);


/** O texto é um valor escrito ali, ou é referência a outro lugar? Uma coisa vaza, a outra não. */
function valorEscrito(v) {
  let s = String(v).trim().replace(/^[`"']+|[`"']+$/g, "").trim();
  if (!s) return null;                                   // valor vazio: o .env.example é assim
  if (/\.\.\.|…/.test(s)) return null;                  // "sk-..." é a chave cortada do exemplo, não a chave
  if (/\$\{|\$[A-Za-z_]|process\.env|os\.environ|getenv|ENV\[|\{\{/.test(s)) return null;   // referência
  if (/^<.*>$/.test(s) || /^\[.*\]$/.test(s)) return null;                                  // marcador de preencher
  s = s.replace(/[,;.)\]}]+$/, "").trim();
  if (!s || VALORES_DE_EXEMPLO.has(s.toLowerCase())) return null;
  return s;
}

/** O valor da atribuição está escrito na linha? */
function literalDe(nome, resto) {
  const t = resto.trim();
  const entreAspas = t.match(/^(["'`])((?:\\.|(?!\1)[^\\])*)\1/);
  if (entreAspas) return valorEscrito(entreAspas[2]);
  // Sem aspas, só conta em nome de variável de ambiente (MAIÚSCULA_COM_UNDERLINE)
  // e valor de um pedaço só. É o que separa `POSTGRES_PASSWORD: senha` de uma
  // frase em português que por acaso tem "senha:" no meio.
  if (!/^[A-Z][A-Z0-9_]*$/.test(nome)) return null;
  const um = t.match(/^([^\s#]+)\s*(?:#.*)?$/);
  return um ? valorEscrito(um[1]) : null;
}

/** Corta o valor na saída: terminal vira log, e log com chave inteira é o vazamento seguinte. */
const trecho = (s) => (s.length <= 8 ? s : s.slice(0, 6) + "…");

/** As formas de segredo numa linha: [{ nome, trecho }], com o valor cortado. */
function segredosNaLinha(linha) {
  const achados = [];
  for (const { re, nome, valor } of FORMAS_DE_CHAVE) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(linha))) {
      const bruto = valor ? valorEscrito(m[valor]) : m[0];
      if (bruto === null) continue;
      achados.push({ nome, trecho: trecho(bruto) });
    }
  }
  // A mesma chave já foi contada pela forma dela: contar de novo pelo nome da
  // variável dobraria o número sem dobrar o problema.
  if (achados.length) return achados;

  RE_ATRIBUICAO.lastIndex = 0;
  let a;
  while ((a = RE_ATRIBUICAO.exec(linha))) {
    const nome = a[1].replace(/^["'`]+/, "");
    if (nome.startsWith("--")) continue;                    // variável de CSS
    if (!RE_TERMINA_EM_SEGREDO.test(nome)) continue;
    const v = literalDe(nome, a[2]);
    if (v === null) continue;
    achados.push({ nome: `${nome} recebe um valor escrito no arquivo`, trecho: trecho(v) });
  }
  return achados;
}

/** Varre um texto inteiro: [{ linha (1 em diante), nome, trecho }]. */
function segredosNoTexto(texto) {
  const linhas = String(texto).split(/\r?\n/);
  const silenciada = (i) =>
    /contexos:segredo-ok/.test(linhas[i] || "") || /contexos:segredo-ok/.test(linhas[i - 1] || "");
  const achados = [];
  linhas.forEach((linha, i) => {
    if (linha.length > 2000 || silenciada(i)) return;
    for (const s of segredosNaLinha(linha)) achados.push({ linha: i + 1, ...s });
  });
  return achados;
}

module.exports = { segredosNoTexto, segredosNaLinha, FORMAS_DE_CHAVE };
