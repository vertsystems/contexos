// Datas que não podem errar: Páscoa, feriado nacional e o vencimento que cai
// em feriado. Rodar com `node --test testes/*.test.js`.
//
// As datas esperadas são de calendário publicado, não do próprio algoritmo:
// se o br.js mudar e alguma quebrar, o erro está no código, não no teste.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { execFileSync } = require("child_process");
const br = require("../scripts/br.js");

const RAIZ = path.resolve(__dirname, "..");

test("Páscoa bate com o calendário", () => {
  const conhecidas = { 2024: "31/03/2024", 2025: "20/04/2025", 2026: "05/04/2026", 2027: "28/03/2027", 2038: "25/04/2038" };
  for (const [ano, data] of Object.entries(conhecidas)) assert.equal(br.fmt(br.pascoa(Number(ano))), data, `Páscoa de ${ano}`);
});

test("feriados de 2026: móveis pela Páscoa e Consciência Negra nacional", () => {
  const f = br.feriados(2026);
  assert.match(f["16/02"], /Carnaval \(segunda/);
  assert.match(f["17/02"], /Carnaval \(terça/);
  assert.equal(f["03/04"], "Sexta-feira Santa");
  assert.match(f["04/06"], /Corpus Christi/);
  assert.match(f["20/11"], /Consciência Negra/);
  assert.equal(Object.keys(f).length, 13);
});

test("feriado local entra, e formato errado é recusado em vez de ignorado", () => {
  assert.equal(br.feriados(2026, ["25/01"])["25/01"], "feriado local (informado)");
  assert.throws(() => br.feriados(2026, ["25/1"]), /fora do formato DD\/MM/);
});

test("dia útil empurra e antecipa dizendo o motivo", () => {
  const sexta = br.lerData("20/11/2026");
  assert.deepEqual(
    { data: br.fmt(br.proximoUtil(sexta).data), motivo: br.proximoUtil(sexta).motivo },
    { data: "23/11/2026", motivo: "Consciência Negra (Lei 14.759/2023)" },
  );
  assert.equal(br.fmt(br.anteriorUtil(br.lerData("21/11/2026")).data), "19/11/2026");
  assert.equal(br.fmt(br.ultimoUtil(2026, 1)), "27/02/2026");
});

test("obrigacoes.js usa a tabela do br.js: DAS de novembro/2026 vai pra segunda 23", () => {
  const out = execFileSync(process.execPath, [path.join(RAIZ, "scripts", "obrigacoes.js"), "2026", "mei", "--json"], { encoding: "utf8" });
  const das = JSON.parse(out).filter((l) => l.obrigacao === "DAS-MEI");
  const nov = das.find((l) => /competência out\/2026/.test(l.oque));
  assert.equal(nov.data, "23/11/2026");
  assert.equal(nov.dia, "seg");
  assert.match(nov.oque, /caiu em Consciência Negra/);
});

test("lancamento.js usa a tabela do br.js: abertura na terça de Carnaval é avisada", () => {
  const out = execFileSync(process.execPath,
    [path.join(RAIZ, "scripts", "lancamento.js"), "datas", "--abre", "2026-02-17", "--fecha", "2026-02-24", "--tipo", "interno"],
    { encoding: "utf8" });
  assert.match(out, /Abertura \(17\/02, terça-feira\) cai em feriado nacional: Carnaval \(terça, banco fechado\)/);
});
