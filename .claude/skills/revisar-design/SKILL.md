---
name: revisar-design
description: >
  Audita a qualidade visual de uma peça (HTML, screenshot, PDF ou URL): contraste WCAG com número,
  hierarquia tipográfica, alinhamento, aderência aos tokens da marca, legibilidade no celular e os
  sinais que denunciam peça gerada por IA. Devolve correções priorizadas. Use quando o usuário pedir
  "revisa o design", "tá bom visualmente?", "o que melhorar nesse layout", "audita essa página",
  "ficou com cara de IA", "parece template", ou /revisar-design.
---

# /revisar-design — Auditoria visual

Olhar crítico sobre peça pronta. Não redesenha: aponta o que está errado, com o motivo e o conserto.

## Dependências

- **Sistema da marca:** `identidade/tokens.css` se existir; senão `identidade/design-guide.md`
- **Referências de design** (ler antes de auditar):
  - `templates/design/anti-generico.md` — a lista completa de sinais de peça genérica
  - `templates/design/qualidade-visual.md` — tipografia, cor, layout e acabamento
  - `templates/design/usabilidade.md` — quando a peça tem tela de uso: as quatro perguntas de aceite, tela a tela
  - `templates/design/movimento.md` — quando a peça tem transição
  - `templates/design/pior-caso.md` — quando a peça mostra dado: o nome longo, a lista vazia, os 500 itens
  - `templates/design/3d.md` — quando a peça tem 3D
- **Conferência por comando:** `node scripts/ver-pagina.js` (fotos em 390 e 1440px e o que só existe renderizado) e `node scripts/verificar.js generico` (cara de IA no código)
- **A peça:** HTML, PNG/print, PDF ou URL

---

## Workflow

### Passo 1 — Ver a peça de verdade

- **HTML local ou URL:** `node scripts/ver-pagina.js <arquivo.html | https://…>`. Ele fotografa a página inteira em 390 e 1440px (a primeira foto de cada tamanho é exatamente a primeira tela), rola a página toda antes pra disparar o que aparece ao rolar, e acusa rolagem lateral, imagem quebrada, fonte que não carregou, texto que nunca aparece, texto encoberto por outra camada, linha longa demais, título colado no bloco de cima e botão abaixo da dobra. Com peça 3D, também `node scripts/tres.js conferir <arquivo.html>`. Olhar todas as fotos. Ler o código também — muita coisa se explica lá
- **Print/PDF:** ler a imagem direto
- **Material que vai ser impresso:** olhar o PDF paginado, não a versão de tela

Nunca auditar só pelo código. Layout quebra na renderização, não no CSS.

**Olhar antes de rodar o detector.** Primeiro as fotos, com o olho de quem desenha: o
teste do concorrente (troque o nome pelo de um concorrente; a página continua servindo?)
e o da categoria (dava pra adivinhar a estética sabendo só o ramo?), do `anti-generico.md`.
Só depois o `verificar.js generico`: ler a lista dele primeiro ancora o olhar no que o
código consegue ver, e o defeito mais caro é justamente o que ele não vê. Detector limpo é
piso, não prova: o laudo diz o que foi varrido, nunca "está limpo".

### Passo 2 — Rodar os sete checks

**1. Contraste (número, não impressão)**
Calcular a razão de cada par texto/fundo. Reprovado: <4.5:1 em texto normal, <3:1 em texto grande, borda ou ícone informativo. Reportar com o valor: "corpo cinza #999 sobre branco = 2.8:1, reprova".

**2. Tipografia**
- Quantos níveis de tamanho existem, e a diferença entre eles é perceptível? (título 42px e subtítulo 38px não são dois níveis)
- Tracking varia com o tamanho, ou é um valor só para tudo? (título grande pede negativo; rótulo pequeno fica perto de zero, em caixa de frase)
- Leading acompanha o tamanho? (título apertado, corpo em 1.5-1.6)
- Só peso 400 e 700, ou existe 500 e 600 dando hierarquia sutil? Título enorme em 800 por inércia?
- A fonte é de reflexo (Inter, Roboto, Montserrat, Poppins…) sem ser a da marca?
- Linha de leitura passa de 75 caracteres? Palavra órfã em título?

**3. Cor e superfície**
- Mais de uma cor de destaque disputando?
- Saturação acima de 80% no destaque?
- Cinza quente e frio misturados?
- Preto puro como fundo, branco puro em peça editorial?
- Sombra preta genérica em vez de tingida? Direção de luz inconsistente?

**4. Alinhamento e ritmo**
- Os elementos compartilham eixos?
- Espaçamento segue grade de 4/8, ou tem valor solto (13px, 27px)?
- Espaço entre blocos é maior que dentro do bloco? (se estiver invertido, a leitura agrupa errado)
- Em peça com vários blocos: tem variação de ritmo, ou é tudo igual?

**5. Aderência à marca**
Comparar com os tokens: cor fora da paleta? fonte que não é do sistema? raio diferente do padrão? Listar cada desvio com o valor encontrado e o token correto.

**6. Legibilidade no celular**
Corpo abaixo de 16px, texto sobre foto sem sobreposição suficiente, alvo de toque menor que 44px, e, em peça para Instagram, texto perto da borda que a prévia corta.

**7. Cara de peça genérica**
Em HTML, rodar `node scripts/verificar.js generico <arquivo.html>`: ele acusa os sinais que dá pra pegar no código, cada um com o identificador da lista (`[fonte-reflexo]`, `[revelar-ao-rolar]`). Depois percorrer o resto do `anti-generico.md` olhando as fotos: os quatro looks de IA, foto de banco, promessa sem foto, bloco curto virando seção. Os que mais aparecem: gradiente roxo-azul, fonte de reflexo, três cards iguais com ícone em quadradinho, tudo centralizado, olho em caixa alta acima do título, numeração de seção, seção aparecendo ao rolar.

Cada um derruba a percepção de valor: apontar sem meias palavras.

**Bônus, quando a peça é uma página web:** as Web Interface Guidelines públicas da Vercel são uma boa lista complementar de checagem de interface. Se houver acesso à internet e a peça for interface de verdade (não carrossel nem PDF), vale buscar e conferir. Nunca depender disso: os sete checks acima rodam sozinhos.

### Passo 2b — Nota de usabilidade (tela de uso, página de venda, fluxo)

Peça que alguém usa, e não só olha (página, formulário, sistema, fluxo de compra), ganha nota nas
dez heurísticas de Nielsen, de 0 a 4 cada. Carrossel, cartaz e PDF pulam este passo.

| # | Heurística | O que olhar |
|---|---|---|
| 1 | Situação visível | toda ação responde (enviou, salvou, carregando); onde a pessoa está no menu |
| 2 | Fala da pessoa | palavras do cliente, não do sistema; ordem do mundo real |
| 3 | Controle e saída | voltar, cancelar, desfazer; nenhuma tela sem saída |
| 4 | Consistência | o mesmo botão faz a mesma coisa e tem o mesmo nome em toda tela |
| 5 | Prevenção de erro | campo que já orienta o formato, confirmação antes do irreversível |
| 6 | Reconhecer em vez de lembrar | opção à vista; nada que exija lembrar o que estava na tela anterior |
| 7 | Atalho pra quem volta | quem usa todo dia faz em menos passos (`n/a` em página de venda) |
| 8 | Só o necessário | cada elemento disputa atenção; o que não ajuda a decidir sai |
| 9 | Erro que se entende | o que deu errado, em português, e como consertar, junto do campo |
| 10 | Ajuda | a dúvida previsível respondida onde ela aparece (`n/a` se não cabe) |

Escala de cada uma: **0** nada funciona, **1** quase nunca, **2** metade, com buraco grande,
**3** bom, com falha pequena, **4** excelente de verdade (4 não é "dá pro gasto"). A maioria das
peças reais fica entre 20 e 32. Heurística que não se aplica vira `n/a` com o motivo, e o total sai
sobre o máximo que sobrou (24/32, nunca "/40" sobre conjunto parcial).

| Total | Leitura |
|---|---|
| 90% ou mais | excelente: só polimento |
| 70 a 89% | bom: base sólida, consertar os pontos fracos |
| 50 a 69% | aceitável: precisa de conserto antes de a pessoa ficar satisfeita |
| 30 a 49% | fraco: a experiência principal está quebrada |
| abaixo de 30% | crítico: refazer |

Cada defeito vira um achado com severidade, que é a faixa do Passo 3: **P0** impede a tarefa e
**P1** atrapalha muito (vão pra "Quebra"; se alguém ligaria pro suporte por causa disso, é no
mínimo P1), **P2** incomoda e tem contorno ("Incomoda"), **P3** é polimento ("Detalhe"). Pra cada
heurística abaixo de 4, dizer quais achados dão o próximo ponto ("consertar 2 e 5 leva a 3").

Antes de dar a nota, passar a peça por cinco pessoas: a **apressada** (quer fazer em três toques),
a **de primeira vez** (não sabe o jargão), a **que depende de acessibilidade** (teclado, leitor de
tela, zoom de 200%), a **que testa o limite** (nome enorme, campo vazio, 500 itens: `pior-caso.md`)
e a **distraída no celular** (uma mão, sinal ruim, interrompida no meio).

### Passo 3 — Devolver priorizado

```
## Quebra (conserta antes de usar)
1. Contraste do corpo: #999 sobre #FFF = 2.8:1 (mínimo 4.5:1)
   → usar var(--text-muted) = #595959 (7.1:1)
2. Botão de CTA com 32px de altura no celular — alvo de toque mínimo é 44px

## Incomoda (a pessoa sente que algo está errado, sem saber o quê)
3. Título 42px e subtítulo 38px: hierarquia indistinguível → subtítulo pra 24px
4. Espaçamento de 13px, 27px e 35px na mesma seção → usar a grade (12/24/32)
5. Três cards iguais na seção de serviços — o layout mais genérico que existe
   → zigue-zague de 2 colunas, ou lista com hierarquia

## Detalhe (polimento)
6. Tracking igual em todos os tamanhos → -0.02em no título, 0 no corpo
7. Sombra preta em 6 elementos — tingir com o matiz do fundo e manter só nos cards
```

No máximo 10 itens. Se houver mais, cortar os detalhes e dizer que cortou. Com a nota do Passo 2b,
ela vem antes da lista, numa linha (`Usabilidade: 27/36, aceitável; 7 e 10 n/a`), e cada item da
lista leva a severidade (`P1`).

Quando fizer sentido, seguir a **ordem de conserto** do `anti-generico.md`: fonte primeiro, paleta depois, layout na sequência. É o que dá mais ganho visível com menos risco.

### Passo 4 — Oferecer o conserto

> "Quer que eu aplique as correções de 'Quebra' e 'Incomoda'?"

Se sim, editar a peça e mostrar o antes/depois renderizado.

**Se a peça já está no ar** (site publicado, página de cliente), antes de mexer conferir a regra de redesign do `anti-generico.md`: **nunca alterar em silêncio** endereço de página, rótulo de menu, campo de formulário, logo ou texto legal. Essas mudanças precisam de autorização explícita, porque o problema que elas causam aparece dias depois e ninguém liga uma coisa à outra.

---

## Regras

- **Sempre com número.** "Contraste baixo" não ajuda; "2.8:1, precisa de 4.5:1" ajuda
- **Sempre com o conserto ao lado.** Diagnóstico sem solução é crítica vazia
- Priorizar por impacto no usuário final, não pela ordem em que os problemas aparecem no arquivo
- Não redesenhar por gosto pessoal. Se a peça está coerente com a marca e legível, dizer que está boa — auditoria que sempre acha 10 problemas perde credibilidade
- Não confundir escolha estética com erro. Fundo escuro não é problema; fundo escuro com texto cinza-escuro é
- Não migrar tecnologia nem trocar biblioteca. Trabalhar com o que a peça já usa
- Mudança pequena e revisável vence reescrita grande
- Se a peça não tem sistema de referência (sem tokens, sem design-guide), avisar que o check 5 foi pulado e sugerir `/design-system`
- Esta skill olha o visual. Se o problema é **conseguir usar** (teclado, foco, alvo, leitor de tela) ou **conseguir esperar** (página lenta, conteúdo que pula), a skill é `/acessivel`, que audita as duas coisas num laudo só. Se é a animação que incomoda, `/movimento`
