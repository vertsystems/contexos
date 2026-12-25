#!/usr/bin/env node
/**
 * Contex OS — env.js
 * Um leitor só para as chaves do sistema: o .env do workspace e o cofre do usuário.
 *
 * De onde vem cada chave (o primeiro lugar que tiver o nome vence):
 *   1. o ambiente do terminal (variável exportada antes de rodar o comando)
 *   2. o .env do workspace: o primeiro achado na pasta atual ou até 3 acima
 *   3. o cofre: ~/.contexos/.env, fora de qualquer workspace
 *      (a variável CONTEXOS_COFRE troca o caminho)
 *
 * Existe por dois motivos. Workspace dentro de pasta sincronizada (Google Drive,
 * Dropbox, OneDrive, iCloud) leva o .env junto pra nuvem: o .gitignore protege a
 * chave do git, não da sincronização. E quem tem um workspace por cliente colava a
 * mesma chave da OpenAI em cada um. Com o cofre, a chave da conta pessoal mora num
 * lugar só, fora da pasta sincronizada, e o .env do workspace fica com o que é
 * daquele negócio. Chave de cliente no cofre usa o prefixo da convenção por cliente
 * (PADARIA_META_PAGE_ID), o mesmo que o `conectar.js testar --prefixo` já lê.
 *
 * Antes deste arquivo, quatro scripts liam o .env cada um do seu jeito, e três
 * deles ignoravam variável com número no nome (R2_TOKEN não carregava).
 *
 * Como módulo:
 *   const { ambiente, lerEnv } = require("./env.js");
 *   const env = ambiente();   // { ...cofre, ...workspace, ...process.env }
 *   const { vars, origem, avisos, arquivo, cofre, temCofre } = lerEnv();
 *
 * Node 18+, sem dependência.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");

/** Caminho do cofre: ~/.contexos/.env, ou o que CONTEXOS_COFRE disser. */
function caminhoCofre() {
  const c = process.env.CONTEXOS_COFRE;
  return c ? path.resolve(c) : path.join(os.homedir(), ".contexos", ".env");
}

/**
 * Lê um arquivo no formato NOME=valor. Devolve as variáveis e o que está torto na
 * forma do arquivo: BOM, "export " na frente, espaço em volta do "=", aspas. Cada
 * um desses já fez alguém achar que a chave estava errada quando só o arquivo
 * estava torto.
 */
function lerArquivo(arquivo) {
  const vars = {};
  const avisos = [];
  let texto = fs.readFileSync(arquivo, "utf8");
  if (texto.charCodeAt(0) === 0xfeff) {
    avisos.push("o arquivo começa com BOM (marca invisível do editor): salve como UTF-8 sem BOM");
    texto = texto.slice(1);
  }
  texto.split(/\r?\n/).forEach((linha, n) => {
    if (!linha.trim() || linha.trim().startsWith("#")) return;
    const m = linha.match(/^\s*(export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) { avisos.push(`linha ${n + 1} não tem a forma NOME=valor`); return; }
    const [, exp, nome, bruto] = m;
    if (exp) avisos.push(`linha ${n + 1}: "export" na frente de ${nome} não é preciso aqui`);
    if (bruto.trim() && /\s=|=\s/.test(linha.split("#")[0])) avisos.push(`linha ${n + 1}: espaço em volta do "=" em ${nome}; alguns leitores guardam o espaço como parte da chave`);
    let valor = bruto.trim();
    if (/^(["']).*\1$/.test(valor)) {
      avisos.push(`linha ${n + 1}: ${nome} está entre aspas; funciona aqui, mas não em todo leitor de .env`);
      valor = valor.slice(1, -1);
    }
    if (valor && !(nome in vars)) vars[nome] = valor;
  });
  return { vars, avisos };
}

/** O .env do workspace: o primeiro na pasta atual ou até 3 acima. Acusa o `.env.txt` do Bloco de Notas. */
function acharLocal(inicio = process.cwd()) {
  const avisos = [];
  let dir = path.resolve(inicio);
  for (let i = 0; i <= 3; i++) {
    const env = path.join(dir, ".env");
    if (fs.existsSync(env) && fs.statSync(env).isFile()) return { arquivo: env, avisos };
    if (fs.existsSync(env + ".txt")) {
      avisos.push(`achei ${env}.txt: o editor salvou com extensão .txt. Renomeie pra .env, sem nada depois`);
      return { arquivo: null, avisos };
    }
    const pai = path.dirname(dir);
    if (pai === dir) break;
    dir = pai;
  }
  return { arquivo: null, avisos };
}

/**
 * Junta cofre e workspace. O workspace vence o cofre (a chave de um negócio pode
 * trocar a pessoal), e `origem` diz de onde veio cada nome, sem o valor.
 */
function lerEnv({ dir = process.cwd() } = {}) {
  const local = acharLocal(dir);
  const avisos = [...local.avisos];
  const cofre = caminhoCofre();
  let doCofre = {}, temCofre = false;
  if (fs.existsSync(cofre) && fs.statSync(cofre).isFile()) {
    temCofre = true;
    const r = lerArquivo(cofre);
    doCofre = r.vars;
    avisos.push(...r.avisos.map((a) => `cofre: ${a}`));
    if (process.platform !== "win32" && fs.statSync(cofre).mode & 0o077) {
      avisos.push(`cofre: outros usuários desta máquina conseguem ler o arquivo. Conserto: chmod 600 "${cofre}"`);
    }
  }
  let doLocal = {};
  if (local.arquivo) {
    const r = lerArquivo(local.arquivo);
    doLocal = r.vars;
    avisos.push(...r.avisos);
  }
  const origem = {};
  for (const n of Object.keys(doCofre)) origem[n] = "cofre";
  for (const n of Object.keys(doLocal)) origem[n] = "pasta";
  return { vars: { ...doCofre, ...doLocal }, origem, avisos, arquivo: local.arquivo, cofre, temCofre };
}

/**
 * O nome é de segredo (chave, token, senha, string de conexão) ou de configuração
 * (ID, endereço, provedor)? Configuração fica no workspace: SITE_URL no cofre valeria
 * pra todo negócio da máquina.
 */
const ehSegredo = (nome) => /(KEY|TOKEN|SECRET|PASSWORD|PASSWD|SENHA)$/i.test(nome) || /^(?:[A-Z0-9]+_)?DATABASE_URL$/.test(nome);

/** Tudo junto, na ordem de precedência: cofre < workspace < ambiente do terminal. */
function ambiente(opcoes) {
  return { ...lerEnv(opcoes).vars, ...process.env };
}

// Pasta sincronizada com a nuvem: o .env dentro dela sobe junto com o resto.
const NUVENS = [
  [/[\\/]Library[\\/]CloudStorage[\\/]GoogleDrive/i, "Google Drive"],
  [/[\\/](Google Drive|Meu Drive|My Drive|Drive compartilhados|Shared drives)([\\/]|$)/i, "Google Drive"],
  [/[\\/]Library[\\/]CloudStorage[\\/]Dropbox|[\\/]Dropbox([\\/]|$)/i, "Dropbox"],
  [/[\\/]Library[\\/]CloudStorage[\\/]OneDrive|[\\/]OneDrive( - [^\\/]+)?([\\/]|$)/i, "OneDrive"],
  [/[\\/]Library[\\/]Mobile Documents[\\/]com~apple~CloudDocs|[\\/]iCloud ?Drive([\\/]|$)/i, "iCloud"],
  [/[\\/]Library[\\/]CloudStorage[\\/]Box/i, "Box"],
];

/** Nome do serviço que sincroniza essa pasta, ou null. Pelo caminho, que é o que o app de sincronização usa. */
function nuvemDe(p) {
  // caminho do Windows (C:\…) já é absoluto, mesmo lido no Mac; resolver colaria a pasta atual na frente
  const abs = path.isAbsolute(p) || /^[A-Za-z]:[\\/]/.test(p) ? p : path.resolve(p);
  for (const [re, nome] of NUVENS) if (re.test(abs)) return nome;
  return null;
}

module.exports = { caminhoCofre, lerArquivo, acharLocal, lerEnv, ambiente, nuvemDe, ehSegredo };
