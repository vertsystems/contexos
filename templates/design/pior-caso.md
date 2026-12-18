# Pior caso — o dado real que quebra a página

Referência compartilhada. Lida por `/revisar-design`, `/interface`, `/produto`, `/landing` e `/site`
antes de entregar qualquer tela que mostra dado: cardápio, catálogo, lista de pedidos, cadastro.

O dado de demonstração é escolhido, sem ninguém perceber, para a peça ficar bonita: "Ana Silva,
R$ 49,90, 3 itens". Na vida real, a cliente se chama Maria Aparecida dos Santos Oliveira Ferreira,
a loja vende uma máquina de R$ 1.249.900,00 e o catálogo tem 500 produtos. Este arquivo desfaz
aquela escolha. Campo a campo.

**Como testar:**

- **Plausível ou do limite real.** Cada valor é algo que um cliente produziria, ou o limite que o
  sistema aceita (o `maxlength` do campo, o tamanho da coluna no banco). Campo sem limite em lugar
  nenhum já é um achado. "aaaaaaa" com 5.000 letras não prova nada, e o dono para de ouvir
- O pior caso entra **pela porta do dado**: o JSON, a planilha importada, o banco de teste. Editar o
  HTML à mão testa a edição
- Um conjunto só, com as falhas espalhadas. Linha 1 com o nome longo, linha 2 com o e-mail enorme,
  linha 3 com o nome de duas letras: as primeiras linhas são o que aparece. E mais três conjuntos:
  **vazio**, **um** e **500**
- Olhar na largura real do contêiner, em 360px, na tela mais larga, com zoom de 200% e com a fonte
  grande do sistema
- O seletor "Demonstração / Pior caso / Vazio / Um / 500" vive no protótipo, ou atrás de
  `?dados=pior`, nunca no ar. O conjunto fica guardado depois: é o teste da próxima mudança

O relatório separa **Quebrado** (não dá para ler, a ação some, dado errado), **Feio** (dá para ler,
mas visivelmente errado) e **Frágil** (está certo agora, a um passo de quebrar). Quando há mais de
uma resposta certa, como cortar ou quebrar o nome, a decisão vai para o dono.

---

## Nomes e textos

| O que testar | O que costuma quebrar | Conserto |
|---|---|---|
| `Maria Aparecida dos Santos Oliveira Ferreira` | linha de cliente estoura; iniciais "MA" (as duas primeiras palavras) | `min-width: 0` na coluna de texto; `iniciais()` abaixo |
| `Comercial de Materiais de Construção Irmãos Albuquerque Ltda.` | cabeçalho de nota e card de fornecedor | quebra em até duas linhas; em documento, nunca cortar |
| `Jô`, `Lu` | coluna quase vazia; alvo minúsculo quando o nome é o link | a linha inteira é o alvo |
| `João D'Ávila`, `Conceição` | `pattern="[A-Za-z]…"` recusa; o apóstrofo vira `&#39;` na tela | aceitar o que se digita (`usabilidade.md`); escapar uma vez, na saída |
| nome que começa com emoji: `'\u{1F355} Pizzaria do Zé'` | `.charAt(0)` devolve meio emoji (`�`) | `Intl.Segmenter`, na função abaixo |
| sem nome, só o WhatsApp | "Olá, undefined"; linha em branco | cair para o telefone; saudação sem nome |
| `atendimento.financeiro@distribuidoraalbuquerque.com.br` | empurra a ação da linha para fora da tela | `overflow-wrap: anywhere` (`qualidade-visual.md`) e `flex-shrink: 0` na ação |
| chave Pix aleatória `9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f`, código de rastreio | não quebra, ou o corte esconde o final que diferencia | corte no meio e botão Copiar; texto selecionável |
| endereço com bloco, apartamento e ponto de referência | três linhas no card de entrega | quebrar; complemento em linha própria |
| nome de produto importado: `Kit 3 Panelas Antiaderente Paris Vermelha 20/24/28cm Com Tampa de Vidro` | cards de alturas diferentes na grade | limitar a duas linhas no card; inteiro na página do produto |
| rótulo de botão vindo do cadastro: `Agendar avaliação com a dermatologista` | botão de `width` fixo estoura | `min-width`, nunca `width` |
| selo `Aguardando confirmação do pagamento` ao lado de `Pago` | selo quebra em duas linhas e espreme o nome | `white-space: nowrap; flex-shrink: 0` no selo, e decidir o que cede |
| descrição colada com 2.000 caracteres, quebras de linha, `<b>` e `&` | card gigante; HTML cru na tela | limitar com "ver tudo"; `textContent`, nunca `innerHTML` com dado de cliente |
| título em caixa alta, `line-height: 1` e `overflow: hidden`: `PROMOÇÃO DE NATAL` | o til do Ã e a cedilha do Ç cortados | folga no `line-height` (1.1 a 1.2 em título); caixa de texto sem `overflow: hidden` |
| molde em inglês com texto em português (`Add to cart` vira `Adicionar ao carrinho`) | botão e aba que cabiam 11 letras não cabem 21 | largura pelo conteúdo; contar com o português uns 30% mais longo |
| a página traduzida pelo navegador para o alemão (turista na pousada) | palavra composta de 30 letras sem espaço estoura o menu | `overflow-wrap: anywhere` em menu e botão |

```js
// Iniciais por grafema: acento e emoji inteiros, primeira e última palavra que começam com letra
const FORA = /^(d[aeo]s?|e|jr\.?|j[úu]nior|filho|neto|sobrinho|ii|iii)$/i;
function iniciais(nome) {
  const p = String(nome ?? '').trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w) && !FORA.test(w));
  const letra = (w) => [...new Intl.Segmenter('pt-BR').segment(w)][0].segment.toLocaleUpperCase('pt-BR');
  return p.length ? letra(p[0]) + (p.length > 1 ? letra(p.at(-1)) : '') : '';   // '' = mostrar ícone
}
```

---

## Números, dinheiro e datas

| O que testar | O que costuma quebrar | Conserto |
|---|---|---|
| `1` | "1 itens", "1 parcelas" | `contar()` abaixo |
| `0` | o `Intl.PluralRules('pt-BR')` trata zero como singular: "0 item" | zero com frase própria ("Nenhum item no carrinho"), que é o estado vazio |
| `1284` | "1284", ou "1,284" no padrão americano | `toLocaleString('pt-BR')`: "1.284" |
| preço de 7 dígitos: `R$ 1.249.900,00` | estoura o bloco de preço em fonte grande | o bloco cresce e o valor fica em `white-space: nowrap`; número nunca se corta |
| `12x de R$ 104.158,33` | o `R$` fica sozinho no fim da linha | o `Intl` põe espaço que não quebra entre `R$` e o número; "R$ " escrito à mão não |
| valor negativo | `R$ -42,50`, ou só o vermelho dizendo que é negativo | o `Intl` dá "-R$ 42,50"; sinal escrito além da cor |
| `0.1 + 0.2` | `0,30000000000000004` em total somado | dinheiro em centavos inteiros |
| `null`, `undefined`, `NaN` | "R$ NaN", "undefined itens" | conferir antes de formatar; a linha some ou diz "Preço sob consulta" |
| desconto de 142%, estoque -3 | barra que passa da borda | limitar o desenho entre 0 e 100%; o dado errado vira alerta |
| número que muda na tela (`99` vira `100`) | o texto ao lado treme | `tabular-nums` (`qualidade-visual.md`) e `min-width` em `ch` |
| agora, ontem, daqui a 3 dias | "há 0 segundos", "há -3 dias" | `Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })`: "agora", "ontem", "em 3 dias" |
| 12 dias, 11 meses, 3 anos | "há 340 dias" | relativo até 7 dias, depois a data (`usabilidade.md`) |
| pedido às 23h30 em Manaus | aparece no dia seguinte no painel em horário de Brasília ou UTC | gravar com fuso, mostrar com `timeZone` explícito, o da loja |
| `01/01/1970`, `31/12/1969` | data zerada mostrada como data | tratar como vazio |
| "Aberto agora" | calculado no fuso de quem visita | calcular no fuso da loja |

```js
// Contagem: zero ganha frase própria, porque o Intl do pt-BR daria "0 item"
const contar = (n, um, varios, nenhum) =>
  n === 0 ? nenhum : `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
// Dinheiro em centavos inteiros, formatado pelo Intl. Vazio quando não há valor: quem chama decide
const reais = (centavos) => Number.isFinite(centavos)
  ? (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '';
```

---

## Listas, imagens e estados

| O que testar | O que costuma quebrar | Conserto |
|---|---|---|
| 0 itens | sem estado vazio, ou o mesmo texto para "nunca teve" e "busca sem resultado" | os quatro estados de `interface.md` |
| 1 item | grade de um card só parece quebrada; carrossel de uma foto com setas | card com largura máxima; sem setas quando há uma foto |
| o tamanho exato da página, e um a mais | página 2 vazia; "Mostrando 40 de 40" | testar os dois números |
| 500 itens sem paginar | o celular engasga ao abrir e ao rolar | paginar no servidor (`templates/backend/api.md`); lista fixa longa com `content-visibility: auto` e `contain-intrinsic-size` |
| um item com descrição dez vezes maior | a linha da grade estica pela maior | `align-items: start`, ou limitar a descrição |
| duas clientes `Maria Silva` | o nome é o único campo que distingue | um segundo campo à vista: final do telefone, bairro |
| foto que dá 404 | ícone de imagem quebrada no lugar do produto | `onerror` troca por um bloco do mesmo tamanho |
| sem foto | card sem altura, grade desalinhada | caixa com `aspect-ratio` e o substituto dentro dela |
| foto vertical do celular do dono num card quadrado; panorama de 4000×200 | esticada ou espremida | `aspect-ratio` no contêiner e `object-fit: cover` |
| produto de fornecedor em fundo branco | o `cover` corta a tampa da panela | `object-fit: contain` com o fundo da caixa igual ao da foto |
| logo PNG escuro e transparente | some no modo escuro | versão clara do logo |
| foto de 6 MB direto do celular | página lenta no 4G | `verificar.js peso` (`desempenho.md`) |
| erro da API | "TypeError: Cannot read properties of undefined" na tela | o que houve, em português, e o que fazer (`interface.md`) |
| metade das linhas com telefone, metade sem | linhas desalinhadas | a linha reserva a altura do campo, ou o campo sai de todas |
| todos os status do sistema juntos | selos de larguras diferentes desalinham a coluna | testar a lista com cada status |
| o próprio usuário na lista | "Excluir" no próprio cadastro | ação que não vale para si some |

---

## Ambiente

| O que testar | O que costuma quebrar | Conserto |
|---|---|---|
| 360px e 320px | tudo acima de uma vez | `node scripts/ver-pagina.js` |
| coluna lateral de 280px | componente pensado para a largura toda | testar na largura real do contêiner |
| 2560px | linha de 140 caracteres, conteúdo ilhado num canto | `max-width` em `ch` (75 caracteres, `anti-generico.md`) |
| zoom de 200% e fonte grande (no Android, o tamanho de texto da Acessibilidade do Chrome; no iPhone, o aA do Safari, até 300%) | altura fixa corta o texto; botão de largura fixa estoura | `rem` e altura mínima, nunca altura fixa (`acessibilidade.md`) |
| modo escuro, quando a página tem | cor fixa no HTML, logo invisível | testar de verdade, não supor |
| celular deitado | cabeçalho fixo, barra do pé e teclado: nenhuma linha visível | `@media (max-height: 500px)` solta o cabeçalho |
| teclado aberto | a barra do pé cobre o campo | `interactive-widget=resizes-content` (`app-nativo.md`) |
| Slow 4G com cache desligado | a página monta em quatro pulos; botão sem resposta | layout shift, abaixo; botão ocupado no clique (`usabilidade.md`) |
| toque duplo no Enviar | pedido duplicado | botão ocupado no clique e trava no servidor (`templates/backend/cadastro.md`) |
| tela de toque | ação que só aparece no hover não existe | ação sempre visível (`interface.md`) |

---

## O que aparece na tela, e a causa

| O que aparece | Causa | Conserto |
|---|---|---|
| foto ou ícone espremido virando oval | filho de flex encolhendo | `flex-shrink: 0` |
| texto passa da caixa | filho de flex ou grid com `min-width: auto` | `min-width: 0`; em grid, `minmax(0, 1fr)` |
| a ação do fim da linha some da tela | o meio pegou todo o espaço | `min-width: 0` no meio, `flex-shrink: 0` na ação |
| foto centralizada contra nome de três linhas | `align-items: center` | `align-items: flex-start` quando o texto pode quebrar |
| palavra quebrada no meio, em título | `word-break: break-all` | `overflow-wrap: anywhere`, que só quebra quando precisa |
| "—" sozinho onde faltava o cargo | marcador para campo opcional | omitir a linha, ou reservar a altura de propósito |
| texto cortado sem jeito de ler | reticências e nada mais | `title` e o valor inteiro no detalhe |

**Cortar, quebrar ou limitar** se decide campo a campo. Quebra o que identifica (nome do cliente,
título do produto na página dele). Corta no fim o secundário cujo começo diz tudo, com o valor
inteiro a um toque. Corta no meio o que difere no fim: `Proposta-Mari…v12-final.pdf`, chave Pix,
rastreio. Limita a duas linhas a prévia de card, para as alturas baterem
(`display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden`).
Preço, valor, data e quantidade nunca se cortam.

---

## Layout shift: o que pula depois que a página aparece

As quatro causas principais (imagem sem dimensão, fonte que troca, conteúdo injetado acima,
incorporado sem altura) e a régua do CLS estão em `desempenho.md`. Aqui fica o resto. A regra de
todo conserto: **o tamanho final fica conhecido antes de o conteúdo chegar**. Esconder, esmaecer ou
atrasar o conteúdo só disfarça, e um fade em conteúdo que anda é um pulo mais lento. Movimento que
a pessoa pediu, na hora em que pediu (abrir um acordeão), não é pulo.

Como caçar: DevTools com Slow 4G e cache desligado, em 390 e 1440px. Esperar três segundos depois
de carregar. A trilha Layout Shifts do painel Performance e a opção Layout Shift Regions mostram o
que andou. Depois, o que pula com a página já aberta: enviar formulário com erro, botão cujo rótulo
muda, contador que sobe, abrir modal, aviso de cookie. Barra de rolagem sempre visível no macOS
(Aparência), ou o pulo que o cliente de Windows vê passa despercebido. Prioridade: **toque errado**
(o que se clica mudou de lugar), depois **pulo**, depois **tremida**.

```js
new PerformanceObserver((l) => l.getEntries().forEach((e) => console.log(Math.round(e.startTime),
  e.value.toFixed(3), e.hadRecentInput ? 'depois de toque' : '', e.sources.map((s) => s.node))))
  .observe({ type: 'layout-shift', buffered: true });   // colar no console antes de recarregar
```

| Como reconhecer | Causa | Conserto |
|---|---|---|
| a página toda anda uns pixels no começo | fallback com `size-adjust` chutado | gerar os números do arquivo da fonte; número chutado muda o pulo de lugar |
| negrito e itálico pulam à parte do texto | só o peso regular pré-carregado | fonte variável, ou pré-carregar os pesos da primeira tela |
| ícone nasce letra ou quadrado | fonte de ícones | SVG em linha com `width` e `height` |
| foto enviada pelo cliente empurra o texto | dimensão desconhecida no HTML | gravar largura e altura no envio e escrever no `<img>` |
| mapa do Google ou post do Instagram cresce em degraus | o script injeta altura desconhecida | caixa com `min-height` da altura típica |
| carrossel muda de altura a cada foto | fotos de alturas diferentes | `aspect-ratio` no trilho |
| rodinha pequena vira lista alta | carregando menor que o conteúdo | esqueleto do tamanho do conteúdo |
| filtrar encolhe a lista para a rodinha e volta | dado apagado enquanto busca | o anterior fica na tela, com indicador discreto |
| colunas da tabela mudam de largura | tabela com largura automática | `table-layout: fixed` com larguras declaradas |
| as linhas crescem ao trocar o esqueleto | barra com a altura da fonte (14px numa linha de 20px: 6px a menos por linha) | barra dentro de caixa com a altura da linha |
| a lista cresce ou encolhe ao carregar | esqueleto de 3 linhas para dado de 10 | quantidade do tamanho da página |
| card muda de altura ou de espaçamento | esqueleto desenhado à parte do componente | o próprio componente, em estado carregando |
| `9` vira `10` e empurra o vizinho | o texto ficou mais longo | `min-width` em `ch`, ou no fim da linha, onde não empurra |
| botão muda de largura: Salvar vira Salvando…, Copiar vira Copiado! | largura pelo rótulo atual | os rótulos empilhados na mesma célula (abaixo) |
| a rodinha no lugar do rótulo encolhe o botão | rodinha mais estreita que o texto | rótulo com `visibility: hidden` e a rodinha por cima |
| "Copiado" ao lado do botão empurra | status inserido no fluxo | espaço reservado, ou aviso flutuante |
| aviso flutuante empurra a página | aviso dentro do fluxo | sempre `position: fixed` |
| o conteúdo anda um segundo depois do clique | o resultado chegou e foi inserido | o estado pendente aparece já no tamanho final |
| a página anda uns 15px de lado | a barra de rolagem apareceu, ou sumiu ao abrir modal | `scrollbar-gutter: stable` no `html` |
| aviso de cookie, de "nova versão" ou botão de WhatsApp empurra o conteúdo | inserido no fluxo depois de carregar | sobreposição fixa, no pé |
| seção de tela cheia muda de altura enquanto rola | `dvh` em layout | `svh`; `dvh` só na casca de sistema |
| conteúdo anda para o lado | `100vw` inclui a barra de rolagem | `width: 100%` |
| "Entrar" vira foto e menu | sessão lida só no navegador | ler no servidor, ou reservar o tamanho do estado logado |
| o claro pisca antes do escuro | tema decidido depois da pintura | script em linha no `<head>` que põe `data-tema` antes de pintar |
| layout de celular vira de computador | layout decidido por JavaScript | `@media` no CSS; JavaScript só para comportamento |
| o que se lê anda quando algo carrega acima | itens inseridos acima da tela | nunca inserir acima de quem lê: botão "3 pedidos novos" |
| o cabeçalho fixo muda de altura ao rolar | altura no fluxo muda | altura fixa; o conteúdo dele encolhe por `transform` |

Erro que empurra o botão de enviar está em `interface.md`, e borda e negrito no hover em
`movimento.md`. O botão do tamanho do rótulo mais longo:

```css
.rotulos { display: inline-grid; }
.rotulos > * { grid-area: 1 / 1; }                 /* todos na mesma célula */
.rotulos > [data-oculto] { visibility: hidden; }   /* ocupa lugar, não aparece */
```

A medição não vê movimento por `transform`, o que acontece dentro de iframe de outro domínio,
elemento que cresce sem mover ninguém, o que está fora da tela e texto que muda de largura no
lugar. Por isso, gravar a tela com a rede lenta. E olhar, antes e depois do conserto.

---

O catálogo de pior caso, as assinaturas de falha, a escolha entre cortar e quebrar e o catálogo de
layout shift adaptados das skills de Emil Kowalski (github.com/emilkowalski/skills, MIT): break-ui e
fix-layout-shift, com os exemplos trocados por dado de negócio brasileiro. Créditos e licenças em
`templates/design/creditos.md`.
