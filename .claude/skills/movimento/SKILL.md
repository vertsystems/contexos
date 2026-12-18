---
name: movimento
description: >
  Define e conserta o movimento das peças: duração, curva, entrada ao rolar, hover, e o
  respeito a quem pediu para reduzir animação. Entrega `identidade/movimento.css` com os
  tokens e uma amostra navegável, ou audita a animação de uma peça que já existe.
  Use quando o usuário disser "a animação tá estranha", "tá muito parado", "o menu abre
  travado", "quero que apareça conforme rola", "tá dando enjoo de olhar", "a transição tá
  lenta", "quero deixar mais vivo", ou /movimento.
---

# /movimento — Animação com número

> **Convenção de pastas:** a saída vai em `identidade/`, junto do `tokens.css`. Na convenção **por cliente**, `clientes/<Nome>/identidade/`.

O sistema graduava movimento de 1 a 10 no `briefing-visual.md` e exigia estado de
interação em tudo que é clicável, sem dizer **quanto tempo** nem **com que curva**.
Resultado: cada peça animava de um jeito, e "a animação tá estranha" não tinha resposta.

Estranho, quase sempre, é uma destas coisas: curva que começa devagar (ease-in) e atrasa
o primeiro quadro, saída mais longa que a entrada, `transition: all` animando o que
ninguém pediu, ou cada seção da página aparecendo conforme rola. Todas se consertam com
poucos números: uma duração por tipo de interação, ease-out, e uma entrada só no herói.

## Dependências

- **Sistema da marca:** `identidade/tokens.css` se existir — o movimento consome os tokens, não redefine cor nem espaço
- **Contexto:** `_memoria/empresa.md` — público idoso, saúde e tema sensível pedem movimento 1-2
- **Referências** (ler antes de gerar):
  - `templates/design/movimento.md` — durações, curvas, escala, o que animar
  - `templates/design/briefing-visual.md` — o ajuste de movimento (1 a 10) e como inferir
  - `templates/design/desempenho.md` — só a parte do INP, que impõe o limite
  - `templates/design/gestos.md` — quando algo se arrasta: gaveta, carrossel, cartão que se descarta, em JS puro
  - `templates/design/app-nativo.md` — quando a peça é aplicativo instalado (React Native/Expo ou SwiftUI)
  - `templates/design/3d.md` — quando a peça tem 3D (giro com a rolagem, pausa, movimento reduzido)
- **Saída:** `identidade/movimento.css` e `identidade/movimento.html` — ou correções aplicadas na peça auditada

---

## Workflow

O pedido chega de duas formas. Identificar qual antes de tudo:

### A. "Tá estranho / travado / parado" — auditar peça que existe

**Passo A1.** Abrir a peça e listar toda declaração de `transition`, `animation` e
`@keyframes`. Ler os números, não a impressão.

**Passo A2.** Rodar os seis diagnósticos, na ordem em que resolvem mais:

| Sintoma que ele descreveu | O que procurar | Conserto |
|---|---|---|
| "fecha travado", "some devagar" | ease-in na saída, ou saída tão longa quanto a entrada | ease-out também na saída, com duração menor (menu 200 → 150ms) |
| "tá lento", "demora" | interface acima de 300ms | a duração do tipo: clique 120ms, hover 160ms, menu 200ms, modal 250ms |
| "a página demora pra aparecer", "tem que esperar o texto" | seção aparecendo conforme rola | tirar; uma entrada só, no herói, ao carregar |
| "o efeito fica preso no celular" | hover que move fora de `(hover: hover)` | levar pra dentro de `@media (hover: hover) and (pointer: fine)` |
| "pisca", "pula" | `transition: all` | listar as propriedades animadas |
| "engasga", "trava o dedo" | animação de `width`, `height`, `top`, `left`, `box-shadow` | `transform` e `opacity` |
| "aparece do nada" | `scale(0)` ou opacidade sem deslocamento | mínimo `0.92` + `translateY(12px)` |
| "dá enjoo" | movimento em excesso, sem `prefers-reduced-motion`, ou o que pulsa sem parar | reduzir, escrever o bloco (tira o deslocamento e mantém o fade) e parar o que repete sozinho |

O `node scripts/verificar.js generico <arquivo.html>` acusa quase todos esses de uma vez:
`transition: all`, `scale(0)`, revelar ao rolar, hover fora da consulta de mouse, quique,
animação infinita e o bloco de redução ausente ou que zera tudo.

**Passo A3.** Aplicar as correções e mostrar o antes/depois. Se a peça está no ar,
valem as regras de redesign do `anti-generico.md`: nada de mudar rótulo, URL ou campo
de formulário em silêncio.

### B. "Quero deixar mais vivo" — escrever o padrão

**Passo B1: Definir o ajuste.** Ler o contexto e declarar em uma linha:

> "Movimento **3**: landing de serviço para público que decide devagar: transição só
> onde ajuda a entender, nada que chame atenção sozinho."

O padrão do Contex OS é **movimento 3**. Peça estática (carrossel, proposta, material
impresso) é **movimento 0**, e isso é resposta certa, não falta de capricho.

**Passo B2: Escrever `identidade/movimento.css`.** Os tokens do
`templates/design/movimento.md`: as durações por tipo, as curvas, as duas escalas, a
variável `--mover` e o bloco `prefers-reduced-motion` que tira o deslocamento e mantém o
fade. Mais que isso é ruído: se o arquivo tiver sete durações, elas foram digitadas, não
escolhidas.

Junto, as receitas prontas que as outras skills consomem: botão, card, menu, modal,
toast e a entrada do herói. Quando o pedido for "quero que apareça conforme rola", a
resposta é a entrada do herói e, no máximo, um ou dois momentos onde o movimento explica
algo; seção por seção não (`movimento.md` diz por quê).

**Passo B3: Escrever `identidade/movimento.html`.** Amostra navegável com cada
transição isolada e o número visível ao lado ("menu abrindo · 200ms · ease-out"). É o
arquivo que responde "a animação tá estranha" com evidência, e serve para o usuário
escolher olhando.

Incluir um botão que liga e desliga a redução de movimento na própria página, para ele
ver os dois estados sem mexer no sistema operacional.

**Passo B4: Verificar.**

```bash
node scripts/verificar.js html identidade/movimento.html
node scripts/verificar.js generico identidade/movimento.html
```

E conferir à mão: nenhuma animação de propriedade cara (`width`, `height`, `top`,
`box-shadow`)?

**Passo B5: Entregar.**

```
✓ identidade/movimento.css   — durações por tipo, curvas, redução de movimento que mantém o fade
✓ identidade/movimento.html  — amostra com o número de cada transição

Daqui pra frente /landing, /produto e /interface usam esses tokens em vez de
inventar duração na hora.
```

---

## Regras

- **Antes da curva, a frequência.** O que a pessoa vê toda hora não anima, ou só troca de cor. Ação de teclado nunca anima
- **Uma duração por tipo de interação**, todas abaixo de 300ms em interface: clique 120ms, hover 160ms, menu 200ms, modal 250ms. Só a entrada do herói passa disso (500–700ms, uma vez)
- **Ease-out para entrar e para sair.** Ease-in atrasa o primeiro quadro. Saída mais curta que a entrada: entrada informa, saída só confirma
- **`transition: all` é proibido** — vai para o `anti-generico.md` junto com o gradiente roxo-azul
- **Só `transform` e `opacity`.** O resto obriga o navegador a recalcular a página a cada quadro
- **Todo arquivo com movimento tem `prefers-reduced-motion`**, e o bloco tira o deslocamento sem zerar tudo: o fade curto continua. Não é opcional: para parte das pessoas, movimento em tela causa enjoo real
- **Nunca esconder conteúdo por CSS esperando JavaScript.** Se o script falhar, o texto some para sempre. A classe que liga a animação é que entra por script
- **Nenhuma seção aparece conforme a página rola.** Uma entrada só, no herói, e no máximo um ou dois momentos que expliquem algo, uma vez cada
- **Hover que move só com mouse**, dentro de `@media (hover: hover) and (pointer: fine)`; o retorno do toque vem do `:active`
- Escala de hover `1.02` (até `1.04` em capa pequena), active `0.97`, nunca `scale(0)`. Menu cresce de onde foi chamado (`transform-origin`)
- **Nada pulsa sem parar**, a não ser spinner de carregamento
- **INP ≤ 200ms manda.** Animação que segura a resposta ao clique é defeito de desempenho, não escolha estética
- Se a peça é impressa ou estática, a resposta é movimento 0 — e dizer isso em vez de animar por educação
