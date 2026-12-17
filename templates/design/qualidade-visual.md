# Qualidade visual — o que fazer

Referência compartilhada das skills visuais. O par positivo do `anti-generico.md`: lá está o que evitar, aqui o que perseguir.

---

## Tipografia

### Tracking e leading variam com o tamanho

O erro mais comum e mais invisível: um único `letter-spacing` para todos os tamanhos. Letra se comporta diferente conforme cresce.

- **Título grande pede tracking negativo.** Quanto maior, mais as letras parecem afastadas. `-0.02em` a `-0.04em` em display — **mas essa faixa vale para fonte com eixo óptico ligado** (as que ajustam o desenho da letra conforme o tamanho: no Google Fonts, as que têm `opsz`, e o eixo só vale se a URL pedir `opsz`). Sem o eixo, o intervalo seguro é `-0.01em` a `-0.02em`, e o valor cheio cola as letras em 60px+. Abaixo de `-0.04em` o `verificar.js generico` acusa
- **Rótulo pequeno fica em caixa de frase**, 13 a 15px, peso 500, tracking perto de zero. Caixa alta espaçada (`0.08em` a `0.15em`) só em selo curto de duas ou três palavras, e nunca como olho acima do título numa página
- **Corpo fica perto de zero**
- **Leading é inverso do tamanho.** Título grande: 1.0 a 1.1. Corpo: 1.5 a 1.6. Texto denso de tabela: 1.3. Abaixo de 1.0, título com acento (É, Ã, Ç) corta em cima se o contêiner tiver `overflow: hidden`

Título apertado, rótulo discreto. É esse contraste que faz a peça parecer desenhada por alguém.

### Hierarquia é conjunto, não só tamanho

Peso, tamanho e leading trabalham juntos. Aumentar só o tamanho gera hierarquia fraca. Peso dá presença sem ocupar mais espaço.

Escala que funciona (razão 1.25, ancorada em 16px de corpo):
```
12 · 14 · 16 · 20 · 25 · 31 · 39 · 49 · 61
```
Para peça expressiva (carrossel, capa), razão 1.333 abre mais o contraste entre corpo e título.

Usar mais de dois pesos: 400 (corpo), 500 (destaque e rótulo), 600 (subtítulo). No título grande, 400 a 600 com tamanho e tracking fazendo a hierarquia costuma parecer mais desenhado que 700-800, que é o peso de molde; peso alto em título fica para fonte desenhada pra isso (display condensada) ou marca que pede.

### Medidas de leitura

- Linha de texto corrido: **65 a 75 caracteres** (declarar `max-width: 65ch` no parágrafo; no celular a linha cai para 35 a 60 sozinha). Acima disso o olho perde a linha ao voltar
- Corpo nunca abaixo de 16px em tela; 11-12pt em material impresso
- Número em tabela ou dado: ativar `font-variant-numeric: tabular-nums` para as colunas alinharem
- Evitar palavra órfã no título (`text-wrap: balance` resolve na maioria dos casos) e no fim do parágrafo (`text-wrap: pretty`). Quebra forçada com `<br>` ou `&nbsp;` no título quebra diferente em cada tela

### Escolha de fonte

Fonte do Google Fonts. É o que faz o HTML abrir igual na máquina do cliente, do gráfico e de quem for imprimir, sem ninguém precisar instalar nada.

**Primeiro, fugir do reflexo.** Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, Space Grotesk, Plus Jakarta Sans, DM Sans, Outfit, Syne, Fraunces, Instrument Serif, IBM Plex, Playfair Display, Lora, Cormorant e Newsreader são as que saem quando ninguém escolhe: viraram assinatura de página gerada (`anti-generico.md`). Usar uma delas só quando é a fonte da marca, e aí registrar no arquivo (`<!-- contexos:generico-ok fonte-reflexo: … -->`).

**Depois, escolher pelo negócio, não pela categoria.** Pontos de partida que ainda não viraram reflexo:

| Situação | Título | Corpo |
|---|---|---|
| Editorial, material longo, apostila | serifada (Source Serif 4, Literata, Spectral) | a mesma, ou sans humanista (Source Sans 3) |
| Comercial, proposta, landing | sans com caráter (Bricolage Grotesque, Sora, Schibsted Grotesk) | sans discreta (Figtree, Onest) |
| Técnico, dado, tabela | sans neutra (Hanken Grotesk, Archivo) | a mesma, com `tabular-nums` nos números |
| Marca com personalidade forte | display (Young Serif, Familjen Grotesk) | sans discreta |
| Público com baixa visão ou idoso | Atkinson Hyperlegible | a mesma |

A tabela é ponto de partida, não cardápio: se toda página sair com Bricolage, ela vira o próximo reflexo. Não repetir a fonte da última página feita para o mesmo ramo.

Máximo duas famílias. Uma família só, bem usada em pesos diferentes, é resposta melhor que duas mal combinadas.

---

## Cor e superfície

- **Uma cor de destaque, tirada de algo físico do cliente**: a fachada, o uniforme, a embalagem, o azulejo da loja. Todo o resto é neutro, e o destaque ocupa pouco da tela fora do botão. Duas cores fortes brigando é o erro mais visível que existe
- **Saturação abaixo de 80%** no destaque. Cor saturada demais grita e cansa
- **Uma família de cinza** — todos com o mesmo matiz (todos quentes ou todos frios), nunca misturados
- **Fundo escuro é off-black com matiz** (`#0E1116`, `#121212`), nunca `#000`
- **Fundo claro é off-white neutro** (`#FAFAF7`, `#F6F6F3`) em peça editorial; branco puro só quando a marca pede. Creme amarelado por reflexo é um dos quatro looks de IA: só quando a cor vem do lugar
- **Sombra tingida** com o matiz do fundo, não preta em opacidade baixa
- **Uma direção de luz.** Todas as sombras caem para o mesmo lado
- **Superfície chapada.** Grão, ruído, vidro e brilho de fundo são enfeite de molde; o que tira o ar estéril é foto real do negócio
- **Elevação declarada uma vez**: borda **ou** sombra, nunca as duas no mesmo card. Raio de card entre 12 e 16px; pílula só em controle pequeno

### Contraste (obrigatório, não opinião)

| O que | Mínimo |
|---|---|
| Texto normal sobre fundo | 4.5:1 |
| Texto grande (≥24px, ou ≥18.7px em negrito) | 3:1 |
| Borda de componente, ícone informativo | 3:1 |

Reprovou? Ajustar a luminosidade do token e recalcular. Nunca entregar par ilegível porque "ficou bonito".

---

## Layout

- **Largura máxima de contêiner** (1200-1440px em tela) para o conteúdo não esticar em monitor largo
- **Grade em vez de conta de porcentagem** para estrutura de colunas
- **Espaçamento em grade de 4px.** Sem valor solto tipo 13px ou 27px
- **Espaço entre blocos maior que espaço dentro do bloco.** Se estiver invertido, a leitura agrupa errado — e isso passa a sensação de bagunça mesmo com tudo alinhado
- **Padding de baixo ligeiramente maior** que o de cima, por compensação óptica
- **Assimetria proposital** em algum ponto: título à esquerda sobre conteúdo centralizado, imagem que sangra, coluna deslocada
- **Sobreposição leve** entre elementos cria profundidade que layout plano não tem
- **Um nível de caixa.** Card dentro de card é sempre sobra
- **Bloco curto não vira seção.** Logos, números ou uma citação entram no fim da seção anterior, sem título e fundo próprios
- **Toda seção mostra a coisa real**: o produto, o lugar, a pessoa que atende. Sem foto, a seção é preço, FAQ ou formulário, nunca enfeite
- **Altura variável** em cards quando o conteúdo varia — forçar altura igual gera espaço vazio esquisito
- **Raio de borda variado**: menor dentro, maior fora

### Ritmo

Peça com vários blocos (carrossel, landing, apostila) precisa de variação de ritmo. Alternar:
- fundo claro ↔ escuro ↔ cor de destaque (nunca dois iguais em sequência)
- bloco de texto ↔ bloco visual ↔ bloco de número
- denso ↔ respirado

---

## Acabamento que faz parecer profissional

O que separa peça "pronta" de peça "terminada":

- **Estado de interação** em tudo que é clicável: hover, foco visível (para teclado), ativo, desabilitado
- **Alt em imagem** — acessibilidade e SEO
- **Hierarquia de heading correta**: um `h1` só, sem pular níveis
- **Favicon** e imagem de compartilhamento (Open Graph 1200×630)
- **Imagem com `width` e `height` declarados** para a página não pular ao carregar
- **`font-display: swap`** para o texto aparecer antes da fonte carregar
- **Testado em 360px de largura** — não só no notebook. Quem testa é o `node scripts/ver-pagina.js`, que fotografa a página em 390 e 1440px e acusa rolagem lateral
- **Herói em `100svh`**, não `100vh` (que passa da tela do celular)
- **Barra fixa no pé** (compra, WhatsApp) com `padding-bottom: env(safe-area-inset-bottom)` e `viewport-fit=cover`, e com a altura dela reservada no fim da página
- **Âncora sob cabeçalho fixo** com `scroll-margin-top`, senão o título some atrás do cabeçalho
- **E-mail, URL e CNPJ** com `overflow-wrap: anywhere`: no rodapé de 360px eles estouram a tela
- **SVG inline com `width` e `height`**: sem eles nasce com 300×150 e a página pula
- **Superfícies do navegador na cor da marca**: `::selection`, `caret-color`, anel de foco, `text-underline-offset` no link
- **Preço, horário e contagem com `font-variant-numeric: tabular-nums`**
- **Testado impresso**, quando a peça pode ser impressa (proposta, material, apostila)

---

## Verificação final

Antes de entregar qualquer peça visual:

1. Contraste calculado, todos os pares aprovados
2. Legível em 360px de largura: `node scripts/ver-pagina.js <arquivo.html>` sem erro, e as fotos olhadas
3. Nenhum item do `anti-generico.md` presente sem justificativa: `node scripts/verificar.js generico <arquivo.html>` sem erro, e os avisos decididos
4. Nenhum placeholder sobrando
5. Tokens da marca usados (`identidade/tokens.css`), sem cor solta no meio do código
6. Se for impressa: testada em PDF, sem corte no meio de tabela ou título órfão no pé da página

---

Fontes de reflexo, elevação única, superfícies do navegador e as regras de celular foram adaptadas do impeccable (Apache-2.0), do taste-skill, das skills do Emil Kowalski e do ui-ux-pro-max (MIT). Créditos em `templates/design/creditos.md`.
