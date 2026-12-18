# Anti-genérico — o que denuncia peça feita por IA

Referência compartilhada. Toda skill visual confere esta lista **antes de entregar**. O `/revisar-design` usa como checklist de auditoria.

Por que importa: o cliente não sabe explicar por que uma peça "parece de robô", mas sente. E percepção de valor cai junto. Cada item abaixo é um sinal concreto que entrega o jogo.

**Boa parte se confere por comando**, e o que se confere por comando não se confere lendo:

```bash
node scripts/verificar.js generico <pagina.html>   # o que dá pra pegar no código
node scripts/ver-pagina.js <pagina.html>           # fotos no celular e no computador, e o que só existe renderizado
```

O `generico` imprime o identificador de cada sinal entre colchetes (`[fonte-reflexo]`), o mesmo que aparece nesta lista. Erro reprova; aviso é sinal que pode ser escolha da marca, e escolha declarada se registra no próprio arquivo, com o motivo:

```html
<!-- contexos:generico-ok fonte-reflexo: Montserrat é a fonte do manual da marca -->
```

O código não vê tudo. Foto de banco, hierarquia fraca e página que serviria a qualquer concorrente só aparecem olhando as fotos do `ver-pagina`.

---

## O teste que vem antes da lista

Duas perguntas, olhando a página pronta:

1. **Troque o nome pelo do concorrente.** A página continua servindo, sem mudar mais nada? Então ela não é sobre este negócio. É o defeito mais caro e nenhum detector pega
2. **Dava pra adivinhar a estética só pela categoria?** Padaria com creme e serifa, clínica com azul e branco, tecnologia com fundo preto e brilho. Se o visual é o que qualquer um esperaria daquele ramo, foi reflexo, não escolha

### Os quatro looks que denunciam IA

Cada um já foi sinal de bom gosto, e por isso virou molde:

- **Creme, serifa alta e terracota**, com itálico no título. É o reflexo de assunto "acolhedor": café, padaria, terapia, decoração
- **Quase-preto, um neon e borda brilhando.** O reflexo de "tecnologia"
- **Filetes editoriais, serifa itálica e rótulo pequeno em caixa alta espaçada.** O reflexo de "sofisticado"
- **Cor chapada, caixa preta, sombra dura deslocada e letra condensada.** O neo-brutalismo de molde

Usar um deles exige motivo que venha do cliente (a fachada é terracota, o manual da marca é preto e neon), não da categoria.

---

## Proibido por padrão

Só usar se o briefing pedir. Aí vira decisão declarada, não inércia.

### Rótulos e microtextos

- **Rótulo de versão como enfeite** — `V2.0`, `BETA`, `ACESSO ANTECIPADO`, `EDIÇÃO 001` no topo da peça. Só quando a peça é *sobre* lançamento
- **Numeração de seção como olho** — `01 / SOBRE`, `002 · SERVIÇOS`, `03, COMO FUNCIONA`. O olho nomeia o assunto em linguagem normal; não enumera `[numeracao-secao]`
- **Número com zero à esquerda ao lado de cada título** (`01`, `02`, `03`). Se a ordem importa, é lista numerada com 1, 2, 3; se não importa, sai `[numero-zero-esquerda]`
- **Olho em caixa alta espaçada acima do título**, em página web. Rótulo, quando existe, vai em caixa de frase, 13 a 15px. No carrossel o olho continua valendo: é outro meio `[olho-caixa-alta]`
- **Paginação decorativa** em imagem ou card (`01 / 4`). Se a pessoa consegue contar, o rótulo é ruído
- **Meta-linha de marca** tipo `Empresa · No. 01 · A linha premium`
- **Intervalo de datas como olho** (`PORTFÓLIO, 2018 – 2026`). Diz só o que a seção é
- **Botão que não diz o que acontece**: "Saiba mais", "Clique aqui", "Descubra", "Explore", "Confira". Verbo e resultado: "Pedir orçamento no WhatsApp" `[cta-vazio]`

### Separadores e pontuação

- **Ponto-médio (`·`) como separador universal.** Máximo 1 por linha, e só em faixa de metadados. Nunca `serviço · prazo · preço · região · contato` `[ponto-medio]`
- **Bolinha colorida decorativa** antes de item de menu, de lista ou de badge. Só quando comunica estado real (aberto/fechado, disponível)
- **Travessão (`—`) usado como elemento gráfico** ou espalhado em título, olho e legenda. Um por peça já é muito
- **Título quebrado com `<br>` e a última palavra em itálico** — o "toque de design" mais batido que existe `[titulo-quebra-italico]`
- **Texto rotacionado 90°** na lateral. Clichê de portfólio de agência
- **Linha de grade ou mira desenhada só para "parecer design"** — linha só existe se organiza conteúdo real

### Movimento

O porquê e o padrão certo de cada item estão no `movimento.md`.

- **`transition: all`**, ou `transition: .3s` sem propriedade, que é o mesmo. Anima o que ninguém pediu. Listar as propriedades `[transition-all]`
- **Revelar seção por seção conforme a página rola.** O movimento mais reconhecível de página gerada, e segura o conteúdo de quem rola rápido. Uma entrada só, no herói `[revelar-ao-rolar]`
- **`scale(0)` na entrada.** O elemento nasce do nada e o olho lê como falha de renderização. Mínimo `0.92`, com opacidade junto `[scale-zero]`
- **Hover que move fora de `@media (hover: hover) and (pointer: fine)`.** No celular o toque deixa o efeito preso `[hover-sem-mouse]`
- **Hover que muda tamanho, espaço ou peso.** O vizinho é empurrado e a página treme `[hover-mexe-layout]`
- **Animação infinita** fora de spinner: botão de WhatsApp pulsando, brilho que passa sem parar, letreiro `[animacao-infinita]`
- **Curva com quique**, que passa do ponto e volta `[quique]`
- **Peça com movimento e sem bloco `prefers-reduced-motion`.** Para parte das pessoas, movimento em tela causa enjoo real `[sem-reduced-motion]`. E o bloco não zera tudo: tira o deslocamento e mantém o fade curto `[reduced-motion-zera]`
- **Altura em `100vh` no herói.** No celular passa da tela por causa da barra do navegador: `100svh` `[altura-100vh]`

### Cor e superfície

- **Gradiente roxo-azul**, e a paleta roxo-índigo inteira (`#7c3aed`, `#6366f1`, `#8b5cf6`…). É a assinatura mais reconhecível de geração automática `[roxo-ia]` `[violeta]`
- **Texto pintado com gradiente** (`background-clip: text`) `[texto-gradiente]`
- **Gradiente entre duas cores saturadas** de matizes diferentes `[gradiente-saturado]`
- **Brilho colorido em volta** de botão ou card (glow) `[brilho]`
- **Fundo creme por reflexo.** Creme só quando vem do lugar ou da marca, nunca porque o assunto é "acolhedor" `[fundo-creme]`
- **Preto puro (`#000`) como fundo.** Usar off-black (`#0E1116`, `#121212`) ou escuro com matiz `[preto-puro]`
- **Branco puro (`#FFF`) em peça editorial.** Off-white neutro respira melhor
- **Mais de uma cor de destaque.** Escolher uma. Consistência vence variedade
- **Cor de destaque com saturação acima de 80%** — grita em vez de destacar
- **Cinza quente e cinza frio misturados.** Escolher uma família e manter
- **Texto secundário cinza sobre fundo colorido.** Tingido com o matiz do fundo
- **Sombra preta em opacidade baixa em tudo.** Sombra tingida com o matiz do fundo parece intencional; preta parece default
- **Borda e sombra larga no mesmo elemento.** Elevação se declara uma vez: borda **ou** sombra `[borda-e-sombra]`
- **Sombra dura deslocada sem desfoque** (`6px 6px 0`), o neo-brutalismo de molde `[sombra-dura]`
- **Caixa arredondada com faixa colorida de um lado só**, o "aviso" de molde `[faixa-lateral]`
- **Grão, ruído e textura de SVG.** Em negócio que não é de tecnologia, a superfície é chapada e a textura vem de foto real `[grao]`
- **Vidro fosco em tudo** (`backdrop-filter`) `[vidro]`
- **Fundo listrado ou quadriculado desenhado em CSS** `[fundo-grade]`
- **Seção escura solta no meio de uma peça clara** (ou o inverso). Parece erro de copiar e colar. Se precisa de contraste, usar um tom mais escuro da mesma paleta

### Layout

- **Tudo centralizado e simétrico.** Texto corrido alinhado à esquerda; centralizar só o que é curto `[tudo-centralizado]`
- **Três cards iguais lado a lado** (ícone, título, texto) como seção de benefícios. É o layout mais genérico que existe. Alternativas: lista com hierarquia, grade com tamanhos diferentes, foto do que é dito `[cards-iguais]`
- **Ícone dentro de quadradinho colorido acima de cada título** `[icone-em-caixinha]`
- **Card dentro de card.** No máximo um nível de caixa `[card-em-card]`
- **Bloco curto virando seção própria.** Faixa de logos, de números ou uma citação sozinha, com título e fundo próprios, lê como molde. Entra no fim da seção anterior
- **Raio de borda idêntico em tudo.** Variar: menor nos elementos internos, maior nos contêineres
- **Espaçamento monótono**, o mesmo valor em tudo. Entre blocos pede mais espaço que dentro do bloco `[espacamento-monotono]`
- **Alvo clicável que só existe por `padding`.** Botão sem `min-height` declarado depende do que o navegador resolver na hora — e no celular costuma resolver pequeno. Declarar (34px, 44px no toque)
- **Padding vertical exatamente igual em cima e embaixo.** Opticamente, o de baixo quase sempre pede um pouco mais
- **Falta de respiro.** Em peça de marketing, quando na dúvida, dobrar o espaçamento

### Tipografia

- **Fonte de reflexo**, a que sai quando ninguém escolhe: Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, Space Grotesk, Plus Jakarta Sans, DM Sans, Outfit, Syne, Fraunces, Instrument Serif, IBM Plex, Playfair Display, Lora, Cormorant, Newsreader. Só quando é a fonte da marca `[fonte-reflexo]`
- **Título grande em peso 700-800 por inércia.** Tamanho e tracking fazem a hierarquia; peso alto em título enorme é o peso de molde
- **Letter-spacing igual em todos os tamanhos.** Título grande pede tracking negativo (até −0.04em); texto pequeno fica perto de zero `[tracking-extremo]`
- **Caixa alta em todo subtítulo.** Caixa de frase, sempre
- **Palavra órfã** sozinha na última linha do título (`text-wrap: balance`)
- **Linha de texto com mais de 75 caracteres** em texto corrido
- **Texto justificado sem hifenização** `[justificado]`

### Conteúdo

- **Depoimento inventado**, logo de cliente que não é cliente, número redondo sem origem. Número de prova vai com fonte e data: "312 alunas, dez/2026" `[prova-redonda]`
- **Foto de banco de imagem com pessoas sorrindo em escritório** representando a equipe real. Banco de imagem só em detalhe, nunca no herói, na fachada, no produto ou na equipe
- **Foto clichê do ramo**: latte art vista de cima, croissant com cappuccino, mão no teclado, aperto de mãos
- **Promessa do título que nenhuma foto mostra.** Página de bicicleta que não mostra a bicicleta
- **"Lorem ipsum"** sobrevivendo até a entrega `[lorem]`
- **Ícone genérico** repetido em cada item, sem relação com o conteúdo
- **Ferramenta citada sem o logo real.** WhatsApp, Pix e iFood aparecem com a marca nas cores dela, não letra em círculo
- **Texto sobre foto sem sobreposição suficiente** — bonito na tela grande, ilegível no celular
- **Ilustração, mascote ou personagem desenhado na hora** (em SVG ou CSS) pra preencher espaço vazio. Sai com cara de clip-art e destoa de peça sóbria. Se falta imagem, a resposta é layout tipográfico — não desenho improvisado `[ilustracao-improvisada]`
- **Carinha, boneco ou objeto antropomorfizado** representando marca, produto ou "a IA". Em negócio sério isso custa credibilidade
- **Emoji fazendo papel de ícone** em menu, lista de benefícios ou botão. Some em parte dos sistemas, muda de desenho em cada um, e o leitor de tela lê o nome inteiro do emoji no meio da frase `[emoji-icone]`
- **Estado vazio com ilustração e nada mais.** "Nenhum resultado" com um desenho bonito e sem o botão que cria o primeiro item é a tela onde o usuário novo trava
- **Botão de enviar que nasce desabilitado.** Esconde o que falta preencher; fica habilitado e diz o que falta ao enviar `[envio-desabilitado]`

### 3D (three.js)

A peça 3D entra pra mostrar um objeto real que a pessoa quer olhar; as regras completas estão em
`3d.md`, e o `node scripts/tres.js conferir` mede o que daqui depende de página renderizada.

- **3D de enfeite**: forma flutuante, bolha distorcida, partículas, esfera de vidro, logo girando. É o 3D que denuncia página gerada `[3d-enfeite]`
- **Mais de uma peça 3D na página.** Cada uma é um contexto WebGL a mais na memória do celular `[3d-mais-de-uma]`
- **Texto dentro do WebGL**: não se seleciona, não se traduz e o leitor de tela não lê. Título e rótulo em HTML `[3d-texto]`
- **three.js sem versão exata** (latest, faixa ou nenhuma): muda debaixo da página `[3d-versao-solta]`; de CDN sem hash de integridade `[3d-sem-integridade]`
- **Laço de desenho que não para** fora da tela e com a aba escondida `[3d-sem-pausa]`, e que ignora quem pediu menos movimento `[3d-sem-reduced-motion]`
- **Densidade de pixel sem teto**: `setPixelRatio(devicePixelRatio)` desenha nove vezes os pixels num celular de densidade 3 `[3d-dpr-solto]`
- **Sem imagem de reserva** pra quando falta WebGL, o CDN não responde ou o movimento está reduzido `[3d-sem-reserva]`; reserva sem `alt` que diga o que é o objeto `[3d-sem-descricao]`

---

## O que a IA costuma esquecer

Não é "cara de IA". É peça incompleta, e o efeito na confiança é o mesmo:

- **Link de política de privacidade** e termos, quando há coleta de dado (LGPD)
- **Caminho de volta.** Página ou fluxo sem saída
- **Validação de formulário** (e-mail, campo obrigatório, formato de telefone)
- **Estado vazio, de carregamento e de erro** — o que aparece quando não há resultado?
- **Aviso de cookie**, quando aplicável
- **Contato que funciona.** Link de WhatsApp sem número, `mailto` vazio, telefone que ninguém atende
- **Versão impressa.** Proposta e material que ficam ilegíveis no papel
- **Superfícies do navegador com a cor da marca**: seleção de texto (`::selection`), cursor de digitação (`caret-color`), anel de foco. É o detalhe que ninguém nota até ver o azul padrão do navegador numa peça verde

---

## Ordem de conserto

Quando há muito a arrumar, essa ordem dá o máximo de ganho visível com o mínimo de risco:

0. **O que quebra vem antes da estética** — rolagem lateral no celular, botão abaixo da primeira tela, texto invisível, imagem quebrada (`ver-pagina.js` acusa os quatro)
1. **Trocar a fonte** — maior ganho instantâneo, risco quase zero
2. **Limpar a paleta** — tirar cor sobrando, baixar saturação, unificar família de cinza
3. **Estado de interação** (hover, foco, ativo) — faz a peça parecer viva e cuidada
4. **Layout e espaçamento** — grade, largura máxima, padding consistente
5. **Trocar componente clichê** — sair dos três cards, do herói centralizado
6. **Estados que faltam** (vazio, erro, carregando) — é o que faz parecer terminado
7. **Polir escala tipográfica e microespaçamento** — o acabamento premium

---

## Em redesign: o que nunca muda em silêncio

Ao mexer em algo que já está no ar, **nunca** alterar sem autorização explícita:

- Endereço das páginas (URL)
- Rótulo dos itens de menu
- Nome e ordem dos campos de formulário — quebra integração e preenchimento automático
- Logo e assinatura da marca
- Texto legal, de consentimento e de política

Mudar qualquer um desses sem avisar gera problema que aparece dias depois, longe da peça, e ninguém liga uma coisa à outra.

---

Os quatro looks, o teste da categoria, as fontes de reflexo e vários sinais com identificador vêm do impeccable (github.com/pbakaus/impeccable, Apache-2.0, adaptado e traduzido) e do taste-skill (github.com/Leonxlnx/taste-skill, MIT). Créditos e licenças em `templates/design/creditos.md`.
