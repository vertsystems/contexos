#!/usr/bin/env node
/**
 * Contex OS — atualizar.js
 * Traz a versão nova do Contex OS sem perder o que o usuário mexeu nela.
 *
 * Uso (na raiz do workspace):
 *   node scripts/atualizar.js plano   [origem]                     só lê e conta o que vai acontecer
 *   node scripts/atualizar.js aplicar [origem] [--substituir a,b]  aplica, com backup do que sobrescreve
 *
 * origem: onde está a versão nova. Um ref do git já buscado (padrão
 * `contexos/main`, depois de `git fetch contexos main`) ou a pasta onde o zip
 * do Contex OS foi aberto.
 *
 * Existe porque trazer a versão nova com `git checkout` das pastas do sistema
 * apagava edição do usuário sem avisar. A skill do produto que ele ajustou
 * voltava pra versão original sempre que o produto NÃO tinha mexido nela (a
 * conferência só barrava quando os dois lados mudaram). O ponto de comparação
 * ficava parado no clone e acusava conflito falso a partir da segunda
 * atualização. E numa base Codex a conferência olhava a pasta errada.
 *
 * Como decide, arquivo por arquivo do que o produto publica (skills,
 * templates/, scripts/, README.md, LICENSE, .env.example):
 *
 *   novo        não existe aqui                                  → entra
 *   igual       já está igual à versão nova                      → nada
 *   atualizado  o daqui é uma versão antiga do produto, intocada → troca
 *   mantido     o usuário mexeu, e o produto não mudou o arquivo
 *               desde a última atualização                       → fica o do usuário
 *   conflito    o usuário mexeu, e o produto também mudou        → fica o do usuário, a menos
 *               que venha em --substituir (aí o dele vai pro _backup/ antes)
 *   diferente   origem é pasta: sem histórico, não dá pra saber
 *               se foi edição                                    → troca, e o daqui vai pro _backup/
 *
 * "Versão antiga do produto" é qualquer versão que o arquivo já teve no
 * histórico da origem. "Última atualização" é o commit que este script grava
 * em .contexos-versao ao aplicar; sem o registro, vale o ponto em que o
 * workspace foi clonado.
 *
 * Numa base Codex, a versão nova é convertida pro formato da base no caminho,
 * com as regras do scripts/ia.js, e nada passa por .claude/. Skill que só
 * existe aqui (a que o usuário criou) não é nem lida. Arquivo que o produto
 * deixou de publicar fica onde está.
 *
 * Node 18+, sem dependência. Usa o git só quando a origem é um ref.
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync, spawnSync } = require("child_process");
const ia = require("./ia.js");

const SKILLS_PUB = ia.barra(ia.IAS.claude.skills);   // o produto sai sempre no formato do Claude Code
const PUBLICADO = [SKILLS_PUB, "templates", "scripts", ".env.example", "LICENSE", "README.md", ".claude/settings.json"];
// Permissões e ganchos são do Claude Code: numa base Codex seriam sobra da outra IA (o ia.js apaga .claude/ ao converter).
const SO_DO_CLAUDE = [".claude/settings.json"];
const VERSAO = ".contexos-versao";
const ORIGEM_PADRAO = "contexos/main";

// precedência na hora de resumir uma skill pelo pior arquivo dela
const ORDEM = ["conflito", "diferente", "mantido", "atualizado", "novo", "igual"];

function morrer(msg, dica) {
  console.error(`\n✖ ${msg}`);
  if (dica) console.error(`\n  ${dica}\n`);
  process.exit(1);
}

// ─────────────────────────── git ───────────────────────────

function git(raiz, args, input) {
  return execFileSync("git", ["-C", raiz, "-c", "core.quotePath=false", "--literal-pathspecs", ...args], {
    input, maxBuffer: 1 << 30, stdio: ["pipe", "pipe", "pipe"],
  });
}

const gitTexto = (raiz, args) => git(raiz, args).toString("utf8").trim();

function commitDe(raiz, ref) {
  try { return gitTexto(raiz, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]) || null; } catch { return null; }
}

/** Conteúdo de vários objetos numa chamada só. Map objeto → Buffer (null se não existe ou não é arquivo). */
function blobs(raiz, objetos) {
  const m = new Map();
  const lista = [...new Set(objetos)];
  if (!lista.length) return m;
  const out = git(raiz, ["cat-file", "--batch"], lista.join("\n") + "\n");
  let i = 0;
  for (const o of lista) {
    const fim = out.indexOf(0x0a, i);
    const cab = out.slice(i, fim).toString("utf8").split(" ");
    i = fim + 1;
    if (cab.length !== 3 || !/^[0-9a-f]{40,64}$/.test(cab[0]) || !/^\d+$/.test(cab[2])) { m.set(o, null); continue; }
    const n = Number(cab[2]);
    m.set(o, cab[1] === "blob" ? out.slice(i, i + n) : null);
    i += n + 1;
  }
  return m;
}

/** Hash que o git daria pro conteúdo, pra comparar sem baixar o histórico inteiro. */
const shaBlob = (buf) => crypto.createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex");

// ─────────────────────────── o que o produto publica ───────────────────────────

function publicadoDoGit(raiz, commit) {
  const arqs = [];
  for (const linha of gitTexto(raiz, ["ls-tree", "-r", commit, "--", ...PUBLICADO]).split("\n")) {
    const m = linha.match(/^(\d+) (\w+) ([0-9a-f]+)\t(.+)$/);
    if (m && m[2] === "blob" && m[1] !== "120000") arqs.push({ rel: m[4], modo: m[1], sha: m[3] });
  }
  const conteudo = blobs(raiz, arqs.map((a) => a.sha));
  for (const a of arqs) a.buf = conteudo.get(a.sha);
  return arqs;
}

function publicadoDaPasta(dir) {
  const arqs = [];
  const anda = (f) => {
    const st = fs.statSync(f);
    if (st.isDirectory()) return fs.readdirSync(f).forEach((x) => x !== ".DS_Store" && anda(path.join(f, x)));
    arqs.push({ rel: ia.barra(path.relative(dir, f)), modo: st.mode & 0o111 ? "100755" : "100644", buf: fs.readFileSync(f) });
  };
  for (const p of PUBLICADO) if (fs.existsSync(path.join(dir, p))) anda(path.join(dir, p));
  return arqs;
}

/** Toda versão que cada caminho já teve no histórico da origem. Map rel → Set(sha). */
function historico(raiz, commit, rels) {
  const m = new Map();
  if (!rels.length) return m;
  const out = gitTexto(raiz, ["log", "--format=", "--raw", "--no-abbrev", "--no-renames", commit, "--", ...rels]);
  for (const linha of out.split("\n")) {
    const x = linha.match(/^:\d+ \d+ ([0-9a-f]+) ([0-9a-f]+) \S+\t(.+)$/);
    if (!x) continue;
    if (!m.has(x[3])) m.set(x[3], new Set());
    for (const s of [x[1], x[2]]) if (!/^0+$/.test(s)) m.get(x[3]).add(s);
  }
  return m;
}

function lerVersao(raiz) {
  const f = path.join(raiz, VERSAO);
  if (!fs.existsSync(f)) return null;
  const linha = fs.readFileSync(f, "utf8").split("\n").map((l) => l.trim()).find((l) => /^[0-9a-f]{40,64}$/.test(l));
  return linha || null;
}

// ─────────────────────────── plano ───────────────────────────

function planejar(raiz, origemArg) {
  const est = ia.detectar(raiz);
  if (!est.ativa) morrer("nem .claude/skills/ nem .agents/skills/ existem aqui", "Rode o comando na raiz do workspace do Contex OS.");
  if (est.ativa === "ambas")
    morrer(".claude/skills/ e .agents/skills/ existem ao mesmo tempo", "Unifique antes de atualizar: `node scripts/ia.js status` diz qual é a base.");
  const base = ia.IAS[est.ativa];

  const origem = origemArg || ORIGEM_PADRAO;
  const ehPasta = fs.existsSync(origem) && fs.statSync(origem).isDirectory();
  let commit = null, arqs;
  if (ehPasta) {
    arqs = publicadoDaPasta(origem);
    if (!arqs.some((a) => a.rel.startsWith(SKILLS_PUB + "/")))
      morrer(`${origem} não tem ${SKILLS_PUB}/`, "Passe a pasta onde o zip do Contex OS foi aberto (a que tem README.md e scripts/).");
  } else {
    commit = commitDe(raiz, origem);
    if (!commit) morrer(`não achei a versão "${origem}" no git daqui`, "Busque antes: git fetch contexos main");
    arqs = publicadoDoGit(raiz, commit);
  }

  // A última versão aplicada: o registro, ou o ponto em que o workspace foi clonado.
  let ref = null, refFonte = null;
  if (commit) {
    const gravada = lerVersao(raiz);
    if (gravada && commitDe(raiz, gravada)) { ref = commitDe(raiz, gravada); refFonte = "registro"; }
    else {
      try { ref = gitTexto(raiz, ["merge-base", "HEAD", commit]) || null; } catch { ref = null; }
      refFonte = ref ? "clone" : null;
    }
  }

  if (base.id !== ia.IAS.claude.id) arqs = arqs.filter((a) => !SO_DO_CLAUDE.includes(a.rel));

  const pendentes = [];
  for (const a of arqs) {
    a.local = ia.caminhoNaBase(a.rel, base);
    a.novo = ia.conteudoNaBase(a.rel, a.buf, base);
    a.skill = a.rel.startsWith(SKILLS_PUB + "/") ? a.rel.slice(SKILLS_PUB.length + 1).split("/")[0] : null;
    const lp = path.join(raiz, a.local);
    if (!fs.existsSync(lp)) { a.status = "novo"; continue; }
    a.atual = fs.readFileSync(lp);
    if (a.atual.equals(a.novo)) a.status = "igual";
    else pendentes.push(a);
  }

  if (!commit) for (const a of pendentes) a.status = "diferente";
  else if (pendentes.length) {
    const hist = historico(raiz, commit, pendentes.map((a) => a.rel));
    const converte = (a) => base.id !== ia.IAS.claude.id && ia.ehTextoDaIA(a.local, base);
    // versões antigas só precisam ser lidas quando a conversão muda o arquivo
    const antigas = blobs(raiz, [
      ...pendentes.filter(converte).flatMap((a) => [...(hist.get(a.rel) || [])]),
      ...(ref ? pendentes.map((a) => `${ref}:${a.rel}`) : []),
    ]);
    for (const a of pendentes) {
      const shas = hist.get(a.rel) || new Set();
      const naRef = ref ? antigas.get(`${ref}:${a.rel}`) : null;
      const intocado = converte(a)
        ? [...shas].some((s) => antigas.get(s) && ia.conteudoNaBase(a.rel, antigas.get(s), base).equals(a.atual))
        : shas.has(shaBlob(a.atual));
      if (intocado || (naRef && ia.conteudoNaBase(a.rel, naRef, base).equals(a.atual))) a.status = "atualizado";
      else if (naRef && naRef.equals(a.buf)) a.status = "mantido";
      else a.status = "conflito";
    }
  }

  // Skills que estão aqui e o produto não publica: as do usuário, ou as que saíram do produto.
  const dirSkills = path.join(raiz, base.skills);
  const publicadas = new Set(arqs.filter((a) => a.skill).map((a) => a.skill));
  let naRefSkills = new Set();
  if (ref) {
    try {
      naRefSkills = new Set(gitTexto(raiz, ["ls-tree", "--name-only", `${ref}:${SKILLS_PUB}`]).split("\n").filter(Boolean));
    } catch { /* ref sem pasta de skills */ }
  }
  const foraDoProduto = fs.readdirSync(dirSkills)
    .filter((n) => !publicadas.has(n) && fs.statSync(path.join(dirSkills, n)).isDirectory());
  const suas = foraDoProduto.filter((n) => !naRefSkills.has(n));
  const sairam = foraDoProduto.filter((n) => naRefSkills.has(n));

  // Resumo por skill: o pior arquivo manda. Skill que não existia aqui é nova.
  const porSkill = new Map();
  for (const a of arqs.filter((x) => x.skill)) {
    const s = porSkill.get(a.skill) || { nome: a.skill, existe: fs.existsSync(path.join(dirSkills, a.skill)), pior: "igual" };
    const st = a.status === "novo" ? "atualizado" : a.status;
    if (ORDEM.indexOf(st) < ORDEM.indexOf(s.pior)) s.pior = st;
    porSkill.set(a.skill, s);
  }
  for (const s of porSkill.values()) if (!s.existe) s.pior = "novo";

  let mudou = [];
  if (commit && ref && ref !== commit) {
    try { mudou = gitTexto(raiz, ["log", "--format=%s", "--no-merges", `${ref}..${commit}`]).split("\n").filter(Boolean); } catch { mudou = []; }
  }

  return { raiz, base, origem, ehPasta, commit, ref, refFonte, arqs, porSkill, suas, sairam, mudou };
}

// ─────────────────────────── saída ───────────────────────────

const curto = (sha) => (sha ? sha.slice(0, 7) : "");
const lista = (xs) => xs.join(", ");

function imprimirPlano(p) {
  const de = p.ehPasta ? `pasta ${p.origem}` : `${p.origem} (${curto(p.commit)})`;
  console.log(`\nATUALIZAÇÃO: ${de} → base ${p.base.nome}`);
  if (!p.ehPasta) {
    if (p.refFonte === "registro") console.log(`  · última versão aplicada: ${curto(p.ref)} (registrada em ${VERSAO})`);
    else if (p.refFonte === "clone") console.log(`  · sem ${VERSAO}: a referência é o ponto em que o workspace foi clonado (${curto(p.ref)})`);
    else console.log(`  · sem referência da última versão: edição que não bater com nenhuma versão do produto conta como conflito`);
  } else console.log(`  · origem sem histórico: arquivo diferente da versão nova é trocado, e o daqui vai pro _backup/ antes`);

  const sk = (st) => [...p.porSkill.values()].filter((s) => s.pior === st).map((s) => s.nome).sort();
  const outros = (st) => p.arqs.filter((a) => !a.skill && a.status === st).map((a) => a.local).sort();
  const nada = p.arqs.every((a) => a.status === "igual" || a.status === "mantido");

  if (nada) {
    console.log("\n  ✓ já está na versão mais recente: nada novo pra trazer");
    if (sk("mantido").length) console.log(`  · editadas por você, ficam como estão: ${lista(sk("mantido"))}`);
    return;
  }

  console.log("");
  const linha = (rot, xs, extra = "") => xs.length && console.log(`  ${rot} (${xs.length}): ${lista(xs)}${extra}`);
  linha("Skills novas", sk("novo"));
  linha("Skills atualizadas", sk("atualizado"));
  linha("Editadas por você, sem novidade do produto", sk("mantido"), " — fica a sua");
  linha("⚠ Conflito: você editou e o produto também mudou", sk("conflito"));
  linha("⚠ Diferentes da versão nova (sem histórico pra saber se foi edição)", sk("diferente"), " — trocadas, a daqui vai pro _backup/");
  linha("Suas, fora do produto", p.suas.sort(), " — intocadas");
  linha("Saíram do produto, ficam como estão", p.sairam.sort());

  const n = (st) => outros(st).length;
  if (n("novo") + n("atualizado")) console.log(`  Outros arquivos: ${n("atualizado")} atualizados, ${n("novo")} novos (templates/, scripts/, README…)`);
  linha("Arquivos editados por você, sem novidade do produto", outros("mantido"), " — fica o seu");
  linha("⚠ Arquivos em conflito", outros("conflito"));
  linha("⚠ Arquivos diferentes da versão nova", outros("diferente"), " — trocados, o daqui vai pro _backup/");

  if (p.mudou.length) {
    console.log(`\n  O que mudou desde ${p.refFonte === "clone" ? "o clone" : "a última atualização"} (${p.mudou.length} commits):`);
    p.mudou.slice(0, 15).forEach((m) => console.log(`    - ${m}`));
    if (p.mudou.length > 15) console.log(`    … e mais ${p.mudou.length - 15}`);
  }

  const conflitos = [...sk("conflito"), ...outros("conflito")];
  console.log(`\n  Próximo passo: node scripts/atualizar.js aplicar${p.origem !== ORIGEM_PADRAO ? ` ${p.origem}` : ""}`);
  if (conflitos.length)
    console.log(`  Conflito fica com a versão do usuário. Pra trazer a nova no lugar (a dele vai pro _backup/): --substituir ${conflitos.join(",")}`);
}

// ─────────────────────────── aplicar ───────────────────────────

function aplicar(p, substituir) {
  const raiz = p.raiz;
  const quer = new Set(substituir);
  const editaveis = p.arqs.filter((a) => a.status === "conflito" || a.status === "mantido");
  for (const q of quer)
    if (!editaveis.some((a) => a.skill === q || a.rel === q || a.local === q))
      morrer(`--substituir ${q}: não é skill nem arquivo editado por você nesta atualização`, "O plano lista o que está em conflito: node scripts/atualizar.js plano");

  let backup = null;
  const guardados = [], escritos = { novo: 0, atualizado: 0, substituido: 0 };
  for (const a of p.arqs) {
    const pedido = quer.has(a.skill) || quer.has(a.rel) || quer.has(a.local);
    const escrever = a.status === "novo" || a.status === "atualizado" || a.status === "diferente" || (pedido && editaveis.includes(a));
    if (!escrever) continue;
    const lp = path.join(raiz, a.local);
    if (a.status === "diferente" || a.status === "conflito" || a.status === "mantido") {
      backup = backup || ia.pastaBackup(raiz);
      ia.copiar(lp, path.join(raiz, backup, ia.caminhoNoBackup(a.local)));
      guardados.push(a.local);
      escritos.substituido++;
    } else escritos[a.status]++;
    fs.mkdirSync(path.dirname(lp), { recursive: true });
    fs.writeFileSync(lp, a.novo);
    if (a.modo === "100755") fs.chmodSync(lp, 0o755);
  }

  if (p.commit)
    fs.writeFileSync(path.join(raiz, VERSAO),
      "# Versão do Contex OS aplicada por último. Quem escreve é o scripts/atualizar.js:\n" +
      "# a próxima atualização compara com ela pra saber o que o produto mudou.\n" + p.commit + "\n");

  // O ia.js que acabou de chegar regenera o arquivo de visita e o bloco do .gitignore.
  const r = spawnSync(process.execPath, [path.join(raiz, "scripts", "ia.js"), p.base.id, raiz], { encoding: "utf8" });

  const sk = (st) => [...p.porSkill.values()].filter((s) => s.pior === st).map((s) => s.nome).sort();
  const trocadas = [...quer].filter((q) => p.porSkill.has(q));
  console.log(`\n✓ Contex OS atualizado${p.commit ? ` (${curto(p.commit)})` : ""}\n`);
  if (sk("novo").length) console.log(`  Skills novas (${sk("novo").length}): ${lista(sk("novo"))}`);
  if (sk("atualizado").length) console.log(`  Skills atualizadas (${sk("atualizado").length}): ${lista(sk("atualizado"))}`);
  const mantidas = [...sk("mantido"), ...sk("conflito")].filter((n) => !quer.has(n));
  if (mantidas.length) console.log(`  Editadas por você, mantidas (${mantidas.length}): ${lista(mantidas)}`);
  if (trocadas.length) console.log(`  Trocadas pela versão nova a pedido (${trocadas.length}): ${lista(trocadas)}`);
  if (sk("diferente").length) console.log(`  Trocadas pela versão nova (${sk("diferente").length}): ${lista(sk("diferente"))}`);
  if (p.suas.length) console.log(`  Suas, intocadas (${p.suas.length}): ${lista(p.suas.sort())}`);
  const outros = p.arqs.filter((a) => !a.skill && (a.status === "novo" || a.status === "atualizado")).length;
  if (outros) console.log(`  Outros arquivos do sistema: ${outros} (templates/, scripts/, README…)`);
  if (guardados.length) console.log(`\n  ⚠ ${guardados.length} arquivo(s) sobrescrito(s); a versão de antes está em ${ia.barra(backup)}/`);
  if (r.status !== 0) console.log(`\n  ⚠ scripts/ia.js ${p.base.id} acusou problema depois da atualização:\n${(r.stdout + r.stderr).trim().split("\n").map((l) => "    " + l).join("\n")}`);
  if (p.commit) console.log(`  · versão registrada em ${VERSAO}`);
  console.log("");
}

// ─────────────────────────── main ───────────────────────────

function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const substituir = [];
  const soltos = [];
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === "--substituir") {
      const v = argv[++i];
      if (!v || v.startsWith("--")) morrer("--substituir precisa de nome", "Exemplo: --substituir carrossel,proposta");
      substituir.push(...v.split(",").map((s) => s.trim()).filter(Boolean));
    } else if (argv[i].startsWith("--")) morrer(`opção desconhecida: ${argv[i]}`);
    else soltos.push(argv[i]);
  }
  if (cmd !== "plano" && cmd !== "aplicar") {
    console.log(`uso:
  node scripts/atualizar.js plano   [origem]                     o que a versão nova traz e o que acontece com cada skill
  node scripts/atualizar.js aplicar [origem] [--substituir a,b]  aplica; edição do usuário fica, a menos que venha em --substituir

  origem: ref do git já buscado (padrão ${ORIGEM_PADRAO}) ou a pasta do zip aberto`);
    process.exit(cmd ? 1 : 0);
  }
  const p = planejar(process.cwd(), soltos[0]);
  if (cmd === "plano") imprimirPlano(p);
  else aplicar(p, substituir);
}

module.exports = { planejar, PUBLICADO, VERSAO };
if (require.main === module) main();
