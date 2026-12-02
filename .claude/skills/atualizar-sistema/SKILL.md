---
name: atualizar-sistema
description: >
  Atualiza o Contex OS pra versão nova sem tocar no trabalho do usuário: traz skills, templates e
  scripts novos, preservando memória, marca, conteúdo e as skills que ele criou. Use quando o usuário
  disser "atualiza o Contex OS", "atualiza o sistema", "saiu versão nova", "tem atualização",
  "sincronizar skills", ou /atualizar-sistema. Não confundir com /atualizar, que cuida da memória do negócio.
---

# /atualizar-sistema — Trazer a versão nova

Diferença que importa:

- **`/atualizar`** → atualiza a memória do **seu negócio** (clientes, foco, estrutura)
- **`/atualizar-sistema`** → atualiza o **Contex OS** (skills, templates, correções)

O que é do sistema e pode ser substituído: as skills que vieram do produto, `templates/`, `scripts/`, `.env.example`, `LICENSE`, `README.md`.

O que é do usuário e **nunca** se toca: `_memoria/`, `identidade/`, `CLAUDE.md`, `.env`, as skills que ele criou, e toda pasta de trabalho (`conteudo/`, `site/`, `propostas/`, `clientes/`, `materiais/`…).

Quem decide o que entra é o `scripts/atualizar.js`, não esta skill. Ele compara
arquivo por arquivo com o histórico do produto e separa o que é versão antiga
intocada (troca) do que o usuário editou (fica, a menos que ele peça a nova).
Tudo que ele sobrescreve vai antes pro `_backup/`, e a versão nova já sai no
formato da IA da base. Esta skill só busca, mostra, pergunta e confere.

---

## Workflow

### Passo 1 — Buscar a versão nova

**Se o repositório do Contex OS está configurado** (o `/instalar` deixa como `contexos`):

Quem instalou quando o sistema ainda se chamava ViperOS tem o remote com o nome
antigo. Antes de buscar, renomear e reapontar, sem perguntar (é só o endereço
de origem, nada do trabalho dele muda):

```bash
git remote get-url viperos >/dev/null 2>&1 && git remote rename viperos contexos
git remote set-url contexos https://github.com/vertsystems/contexos.git
```

O GitHub redireciona o endereço antigo por um tempo, mas não pra sempre.

```bash
git fetch contexos main
```

**Se não houver git** (ele baixou o zip), seguir pelo Passo 4.

### Passo 2 — Ver o plano, antes de mexer

```bash
node scripts/atualizar.js plano
```

Só lê. Se disser "já está na versão mais recente", falar isso e parar.

Senão, contar em linguagem normal o que vem: skills novas (uma linha do que cada
uma faz), skills atualizadas, e o resumo dos commits que o plano lista. Depois
perguntar se aplica.

Três grupos pedem atenção:

- **Editadas por você, sem novidade do produto:** ficam como estão. Só avisar
- **Conflito, você editou e o produto também mudou:** mostrar o que a versão
  nova muda, lendo a do produto com `git show contexos/main:<caminho no produto>`
  e comparando com a dele, e perguntar uma por uma se ele **mantém a dele** ou
  **fica com a nova**. Se a nova tiver algo que ele quer e a dele também, a
  resposta pode ser "fica com a nova e depois a gente reaplica o seu ajuste": a
  dele vai estar no `_backup/`
- **Suas, fora do produto:** skills que ele criou. Intocadas, só avisar

### Passo 3 — Aplicar

```bash
node scripts/atualizar.js aplicar
node scripts/atualizar.js aplicar --substituir carrossel,proposta   # as que ele escolheu trocar pela nova
```

Sem `--substituir`, todo conflito fica com a versão dele. Nome errado no
`--substituir` faz o comando parar antes de escrever qualquer coisa.

O comando grava `.contexos-versao` (a versão aplicada, que a próxima
atualização usa pra saber o que o produto mudou) e roda o `scripts/ia.js` da
versão nova pra regenerar o arquivo de visita da outra IA.

Se `scripts/atualizar.js` não existir (instalação de antes dele), trazer só a
pasta de scripts primeiro, com `git checkout contexos/main -- scripts`, e voltar
pro Passo 2.

### Passo 4 — Sem git: baixar e aplicar da pasta

Se ele não clonou (baixou o zip), baixar a versão nova numa pasta temporária:

```bash
curl -L https://github.com/vertsystems/contexos/archive/refs/heads/main.tar.gz -o /tmp/contexos.tgz
mkdir -p /tmp/contexos-novo && tar -xzf /tmp/contexos.tgz -C /tmp/contexos-novo --strip-components=1
node scripts/atualizar.js plano /tmp/contexos-novo
node scripts/atualizar.js aplicar /tmp/contexos-novo
```

Sem histórico, o script não tem como saber se um arquivo diferente foi editado
por ele: troca pela versão nova e guarda o daqui no `_backup/`. Avisar isso
**antes** de aplicar, com a lista que o plano mostra. Limpar a pasta temporária
no fim.

Aproveitar pra sugerir: "Da próxima vez fica mais fácil se você clonar em vez de baixar o zip, aí a atualização sabe o que você editou."

### Passo 5 — Conferir que nada quebrou

```bash
node scripts/verificar.js sistema
```

Atualização traz arquivo novo e apaga arquivo velho: é onde aparece skill que
deixou de carregar, referência apontando pra template que não veio, contagem
desatualizada e pedaço da outra IA que a conversão não pegou. Se acusar algo,
resolver **antes** de relatar: o usuário não tem como saber que a skill parou
de ser encontrada.

### Passo 6 — Relatar

O resumo do `aplicar` já sai no formato certo. Repassar em linguagem normal:

```
✓ Sistema atualizado

Skills novas (2):        oferta, imprensa
Skills atualizadas (4):  carrossel, seo, proposta, landing
Mantidas (1):            whatsapp (você editou, ficou a sua)
Suas, intocadas (1):     relatorio-cliente

Seu trabalho não foi tocado: memória, marca, conteúdo e propostas
estão exatamente como estavam.
```

Se algo foi pro `_backup/`, dizer onde está e o que tem lá.

Se entrou skill nova, **demonstrar** em vez de mandar reiniciar: explicar em uma linha o que ela faz e oferecer usar na hora.

Se a skill nova não aparecer na lista do `/` nessa sessão, ela funciona igual: é um arquivo markdown, basta o usuário pedir em português. Não transformar isso em instrução técnica.

---

## Regras

- **Nunca `git pull`, `git merge` nem `git checkout` das pastas do sistema.** Quem traz a versão nova é o `scripts/atualizar.js`, que sabe o que o usuário editou. A única exceção é a do Passo 3, pra trazer o próprio script quando ele ainda não existe
- **Nunca trocar a base de IA nessa skill.** O script escreve no formato que a base já tem. Trocar é `node scripts/ia.js <outra>` a pedido do usuário, fora daqui
- **Nunca tocar em `_memoria/`, `identidade/`, `CLAUDE.md`, `.env` ou pasta de trabalho.** Nenhuma dessas vem do produto
- **Conflito se pergunta, um por um.** Nunca passar `--substituir` sem o usuário ter escolhido a versão nova daquela skill
- **`_backup/` é do usuário.** Não apagar sem ele pedir
- Mostrar o que vem **antes** de aplicar. Atualização silenciosa em sistema que o cliente usa pra trabalhar é péssima ideia
- Nunca `git reset --hard`, `clean -fd` ou `checkout --force` no diretório de trabalho
- Se o usuário nunca rodou `/instalar` aqui, mandar rodar o `/instalar` em vez dessa skill
