# Movimento — duração, curva e limite

Referência compartilhada. Lida por `/movimento`, e consultada por `/landing`,
`/interface`, `/produto` e `/revisar-design` quando a peça tem transição.

Existe porque o `briefing-visual.md` gradua movimento de 1 a 10 e o
`qualidade-visual.md` exige estado de interação em tudo que é clicável, sem que
nenhum dos dois diga **quanto tempo** nem **com que curva**. "A animação tá estranha"
não se responde com adjetivo.

---

## Antes da curva: isso deveria se mexer?

A pergunta que decide é **quantas vezes por dia a pessoa vê aquele movimento**:

| Frequência | Exemplo numa página | O que fazer |
|---|---|---|
| Toda hora | link do menu, item do FAQ, campo de formulário | nada, ou só cor e opacidade em até 150ms |
| Dezenas de vezes | hover de card, botão secundário | discreto: cor, opacidade ou 1-2px |
| De vez em quando | abrir menu, modal, gaveta | o padrão desta página |
| Uma vez | entrada do herói, sucesso do formulário | pode ter presença |

Ação feita pelo teclado nunca anima. E o movimento precisa ter um motivo com nome:
responder ao clique, mostrar de onde a coisa veio, indicar estado, evitar troca brusca
ou explicar. "Fica bonito" não é motivo, e na dúvida, tirar.

---

## Duração por tipo de interação

```css
--dur-toque:  120ms;   /* retorno de clique e toque (:active) */
--dur-rapida: 160ms;   /* hover, cor, opacidade, tooltip */
--dur-media:  240ms;   /* dropdown, menu, acordeão, modal */
--dur-heroi:  600ms;   /* a entrada única do herói, ao carregar */
```

| Interação | Faixa |
|---|---|
| Clique e toque | 100–160ms |
| Tooltip e popover | 125–200ms |
| Dropdown e menu | 150–250ms |
| Modal | 200–300ms |
| Gaveta lateral | até 500ms |
| Entrada do herói (uma vez) | 500–700ms |

Interface fica abaixo de 300ms. Acima disso só o que cobre a tela (modal, gaveta) e a
entrada única do herói. Se o arquivo tem sete durações diferentes, elas não foram
escolhidas: foram digitadas.

---

## Curva: ease-out para entrar e para sair

```css
--ease-entra: cubic-bezier(0.23, 1, 0.32, 1);    /* entra e sai: responde no primeiro quadro */
--ease-sai:   cubic-bezier(0.23, 1, 0.32, 1);    /* a mesma família, com duração menor */
--ease-fica:  cubic-bezier(0.77, 0, 0.175, 1);   /* o que já está na tela e muda de lugar */
/* hover e cor: ease · progresso e "segure para confirmar": linear */
```

Ease-in (começar devagar) atrasa o primeiro quadro, e o primeiro quadro é o que o olho
acompanha: a pessoa clica em fechar e por um instante nada acontece. Por isso a saída
também usa ease-out. O que faz a saída parecer leve é a **duração menor**, não a curva
que acelera.

| Transição | Entra | Sai |
|---|---|---|
| menu, dropdown | 200ms | **150ms** |
| modal | 250ms | **200ms** |
| fade puro (opacidade) | 150ms | **100ms** |
| hover / cor | 160ms | 160ms |

> **A curva da Apple.** `cubic-bezier(0.4, 0, 0.6, 1)` é a dominante do CSS do
> cabeçalho global da apple.com (78 ocorrências em `overview.built.css`, leitura de
> ago/2026). É simétrica e discreta: boa alternativa à `--ease-fica` quando a marca
> pede sobriedade.

Curva com quique (passa do ponto e volta, `cubic-bezier` com valor abaixo de 0 ou acima
de 1) envelhece rápido em peça de negócio. O `verificar.js generico` acusa.

---

## Escala e origem

```css
--escala-hover:  1.02;   /* foto e card; até 1.04 em capa pequena */
--escala-active: 0.97;
```

- `0.97` no `:active` é o que dá sensação de botão físico, e é quase de graça
- **Nunca `scale(0)`.** O elemento nasce do nada e o olho lê como falha de renderização.
  O mínimo é `0.92`, com opacidade junto. Dropdown entra de `0.95`, modal de `0.96`
- **Menu e popover crescem de onde foram chamados:** `transform-origin` no canto do
  botão que abriu (`top right`, por exemplo). Só o modal cresce do centro

---

## Hover só onde existe mouse

No celular não há hover: o toque dispara o efeito e ele fica preso até o próximo toque.
Todo hover que move ou escala vai dentro da consulta de mouse:

```css
@media (hover: hover) and (pointer: fine) {
  .card:hover { transform: translateY(-2px); }
  .card:hover img { transform: scale(var(--escala-hover)); transition: transform 600ms var(--ease-entra); }
}
.botao:active { transform: scale(var(--escala-active)); }   /* o retorno do toque vem do :active */
```

Hover nunca muda `padding`, `margin`, `border-width`, `font-weight` nem tamanho: o vizinho
é empurrado e a página treme. Borda que só aparece no hover nasce transparente e só troca
de cor. Negrito no hover reserva a largura antes (uma cópia em negrito escondida no `::after`).

---

## O que animar

Só `transform` e `opacity` rodam fora do cálculo de layout. As exceções aceitas são
`clip-path` e a altura medida de um acordeão.

| Em vez de | Use |
|---|---|
| `width`, `height` | `transform: scale()` |
| `top`, `left`, `margin` | `transform: translate()` |
| `box-shadow` animada | camada `::after` com sombra fixa e `opacity` |
| `background-position` | `transform` num pseudo-elemento |
| sumir com `display: none` | `opacity` e, no fim, `visibility: hidden` |

- **`transition: all` é proibido.** Anima o que ninguém pediu, inclusive propriedade que
  entra depois, por outra regra. `transition: .3s` sem propriedade é `all` disfarçado.
  Listar as propriedades:

```css
transition: transform var(--dur-media) var(--ease-entra),
            opacity   var(--dur-rapida) var(--ease-entra);
```

- Desfoque animado só até 20px; 2 a 5px já resolvem
- `will-change` só depois de ver o elemento tremer 1px, e nunca em `*`
- Estado que vai e volta (menu abre e fecha) usa `transition`, que volta do ponto onde
  está. `@keyframes` recomeça do zero e fica para o que não se reverte: spinner,
  entrada única
- O estado muda no clique, não no fim da animação. Clique durante a animação nunca é
  ignorado, e overlay que está fechando ganha `pointer-events: none` na hora

---

## Respeitar quem pediu para parar

Obrigatório em toda peça com movimento: para parte das pessoas, movimento em tela causa
enjoo real (vestibular), e o sistema operacional já tem a chave ligada.

O que se tira é o **deslocamento**, não tudo. Zerar todas as durações com `0.01ms` faz o
menu aparecer aos solavancos e apaga o retorno de estado que a pessoa ainda precisa. O
padrão do Contex OS põe o deslocamento numa variável:

```css
:root { --mover: 1; }
@media (prefers-reduced-motion: reduce) {
  :root { --mover: 0; }
  html { scroll-behavior: auto; }
  .loop { animation: none; }              /* tudo que repete sozinho para */
}

.menu      { transform: translateY(calc(8px * var(--mover))); opacity: 0;
             transition: transform var(--dur-media) var(--ease-entra), opacity var(--dur-rapida) var(--ease-entra); }
.menu.aberto { transform: none; opacity: 1; }
```

Com `--mover: 0`, o menu ainda aparece com um fade curto, sem viajar. Animação que informa
(barra de progresso, esqueleto de carregamento) continua, discreta. O `verificar.js
generico` reprova peça com movimento e sem o bloco, e avisa quando o bloco zera tudo.

---

## Nada de revelar seção por seção

Revelar cada bloco conforme a página rola é o movimento mais reconhecível de página
gerada, e tem custo: segura o conteúdo de quem rola rápido, e se o script falha o texto
some para sempre. O que se faz no lugar:

- **Uma entrada só, no herói, ao carregar**: 500–700ms, uma vez, título e chamada
  escalonados. Com `@starting-style` nem precisa de JavaScript:

```css
.heroi h1, .heroi .acao {
  transition: opacity var(--dur-heroi) var(--ease-entra), transform var(--dur-heroi) var(--ease-entra);
  @starting-style { opacity: 0; transform: translateY(calc(12px * var(--mover))); }
}
.heroi .acao { transition-delay: 120ms; }
```

- **No máximo um ou dois momentos** na página toda, onde o movimento explica algo (o número
  que importa, o antes e depois). Uma vez, nunca a cada passagem
- Deslocamento de entrada entre 8px e 16px. Acima de 24px vira "elemento voando"

### Escalonar (stagger)

- Entre itens de uma lista: 30–80ms, somando no máximo uns 300ms
- No herói: 100–150ms entre título, texto e chamada
- Atraso desigual e decrescente (0, 120, 200ms). Atraso igual vira metrônomo
- Se o contêiner entra, os filhos não escalonam: uma entrada por contêiner
- Na saída, tudo junto

---

## O que repete sozinho

Pulsar, brilhar e girar sem parar só em spinner de carregamento. Botão de WhatsApp
pulsando a página inteira cansa e parece anúncio de 2010: roda uma vez, ou repete com
pausa longa (primeira vez depois de uns 2,5s, depois a cada 6s) e para quando a pessoa
interage. O que se move sozinho por mais de 5 segundos precisa de botão de pausa
(WCAG 2.2.2). Contador que sobe ao carregar ("+500 clientes") é decoração em cima de dado:
mostrar o número, parado.

---

## O limite que o desempenho impõe

Movimento e velocidade brigam, e a briga tem vencedor definido: **INP ≤ 200ms manda**
(ver `desempenho.md`). Animação disparada por clique que segura a resposta acima disso
é defeito de desempenho, não escolha estética. Ordem: responder ao clique primeiro,
animar depois.

Antes de entregar: `movimento 0` em peça estática (carrossel, proposta impressa) é a
resposta certa, não falta de capricho. E toda peça com movimento tem o bloco
`prefers-reduced-motion`.

---

Frequência, durações por tipo, curvas, escalonamento e interrupção adaptados das skills de
Emil Kowalski (github.com/emilkowalski/skills, MIT). A proibição de revelar ao rolar e a
redução que mantém o fade também vêm do taste-skill e do impeccable. Créditos e licenças em
`templates/design/creditos.md`.
