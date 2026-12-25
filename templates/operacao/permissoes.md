# Permissões e ganchos — o que o assistente faz sem perguntar

Referência do `.claude/settings.json` que vem com o Contex OS no Claude Code. Responde três
perguntas que o usuário faz cedo ou tarde: por que o assistente pede licença pra rodar um
comando, por que ele não consegue abrir o `.env`, e o que acontece sozinho quando a sessão abre.

---

## O que roda sem pedir

Os comandos que só leem ou só geram arquivo local, e que o próprio sistema manda rodar o tempo
todo:

| Liberado | Por quê |
|---|---|
| `node scripts/verificar.js …`, `ver-pagina.js`, `gerar-png.js`, `gerar-pdf.js`, `direcao.js` | conferem ou geram peça na pasta, nada sai da máquina |
| `tres.js conferir`, `site.js conferir`, `audio.js conferir` | só a conferência; o resto desses scripts continua pedindo |
| `rotinas.js vencidas`, `listar`, `proxima`; `utm.js`; `teste-ab.js amostra` | conta de calendário e de número |
| `conectar.js status` e `lista`; `ia.js status` | dizem o que existe, sem valor de chave |
| `git status`, `git diff`, `git log` | leitura do histórico |

**Continua pedindo:** gerar foto ou áudio (gasta crédito), transcrever (manda áudio pra fora),
testar chave (faz pedido à API), atualizar o sistema, trocar de IA, mover chave pro cofre,
publicar, enviar, apagar e todo `git push`. Cada pedido desses é a regra "ação irreversível
exige confirmação na mesma conversa" virando trava. Vale a espera.

Pra liberar mais um comando só na sua máquina, responder "Sim, e não perguntar de novo" quando
o assistente pedir. A escolha vai pro `.claude/settings.local.json`, que é seu, fica fora do git e
não é tocado pelo `/atualizar-sistema`.

### Por que não "zero pedidos de permissão"

Dá pra desligar todos os pedidos (o modo que pula permissão). O Contex OS não vem assim. De
propósito: é nesse modo que um assistente apaga a pasta errada, publica o rascunho ou manda o
e-mail pra lista inteira sem ninguém ver. Quem quer menos pedidos libera, um por um, o que já
conhece. Os ganchos abaixo rodam até no modo que pula permissão.

---

## O que é bloqueado

| Bloqueio | Como | Por quê |
|---|---|---|
| Ler ou editar o `.env` (e `.env.local`, `.env.production`, `.env.development`) | regra `deny` do `settings.json` | o valor da chave entraria na conversa, que fica no histórico |
| Ler ou editar o cofre `~/.contexos/` | regra `deny` | mesmo motivo, pro arquivo de chaves fora da pasta |
| `cat .env`, `grep … .env`, `head .env` e parecidos no terminal | gancho `comando` | a regra `deny` cobre as ferramentas de arquivo, não o terminal |
| Escrever chave, token ou senha em qualquer arquivo que não seja o `.env` | gancho `escrita` | pega a chave antes de ela existir em arquivo; o pre-commit e o CI só pegam depois |

O `.env.example` continua legível: é o modelo, não tem valor. Pra saber o que está definido, o
caminho é `node scripts/conectar.js status`, que diz o nome e nunca o valor. Exemplo de molde que
o gancho de escrita barrou à toa se libera com `contexos:segredo-ok` na linha ou na de cima, a
mesma marca do `verificar.js segredo`.

Os ganchos são cinto, não cofre. Um script escrito pra imprimir o `.env` passaria. O que eles
evitam é o acidente comum: a chave colada no lugar errado, o `cat` pra "conferir rapidinho".

---

## O que acontece quando a sessão abre

O gancho `inicio` olha duas coisas e, se houver, põe no contexto antes da primeira resposta:

- a pausa que o `/pausar` guardou em `_memoria/sessao.md` (o que estava fazendo e a próxima ação)
- as rotinas vencidas do `rotinas.md`, pela mesma conta do `node scripts/rotinas.js vencidas`

Sem pendência, ele fica calado. O `/abrir` continua sendo o resumo completo. O gancho só garante
que a pendência não depende de alguém lembrar de abrir.

---

## Confiar na pasta

Na primeira vez que o Claude Code abre a pasta, ele pergunta se ela é de confiança. Até a
resposta, os bloqueios já valem e os ganchos e os comandos liberados ainda não. Depois de
confiar, tudo funciona como descrito aqui. O comando `/status` dentro do Claude Code mostra quais
arquivos de configuração foram lidos.

<!-- ia:inicio -->
No Codex isso não vale: a configuração dele (`.codex/`) fica fora do git, e o gancho de edição
chega num formato diferente (`apply_patch`). Lá, a guarda de chave é o hook de git
(`.githooks/pre-commit`) e o `node scripts/verificar.js segredo`, os mesmos que o CI roda.
<!-- ia:fim -->

---

## Onde mexer

- `.claude/settings.json` — o do produto. O `/atualizar-sistema` traz a versão nova e mantém o
  que você editou, como faz com as skills
- `.claude/settings.local.json` — o seu. Liberação pessoal, fora do git
- `scripts/ganchos.js` — o que cada gancho faz; `scripts/segredo.js` — o que conta como segredo
- `node scripts/verificar.js sistema` — confere que o `settings.json` é JSON válido e que cada
  gancho aponta pra script que existe
