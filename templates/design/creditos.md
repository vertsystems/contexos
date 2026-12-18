# Créditos de design — de onde vieram as regras

Parte do que os moldes de design e os scripts de conferência ensinam foi adaptada de
quatro projetos abertos, e a peça 3D usa o three.js. As ideias foram reescritas em
português, cruzadas com o que o Contex OS já fazia, e o que conflitava foi decidido caso a
caso. Quem quiser ir à fonte encontra o original nos endereços abaixo. Leitura e porte em
16/12/2026; segunda leva (3D, seções, registros, dados por ramo, app nativo, gestos, pior
caso, nota de usabilidade) em 17/12/2026.

## impeccable — Paul Bakaus

- **Origem:** https://github.com/pbakaus/impeccable
- **Licença:** Apache License 2.0, "Copyright 2025 Paul Bakaus". Cópia integral em
  `templates/design/licenca-apache-2.0.txt`
- **O que veio:** os limiares do detector de "AI slop" (texto em gradiente, paleta
  roxa, brilho, faixa lateral, sombra dura, fundo creme, espaçamento monótono, curva com
  quique, ilustração montada com formas, olho acima do título, fontes de reflexo), os
  quatro looks de IA, o teste de adivinhar pela categoria, elevação declarada uma vez,
  superfícies do navegador, e o método de olhar antes de rodar o detector. Na segunda
  leva: as checagens de página renderizada de linha longa demais (80 caracteres), título
  colado no bloco de cima (espaço acima menor que 75% do de baixo) e texto encoberto, e a
  nota de usabilidade (as dez heurísticas de Nielsen de 0 a 4, as faixas do total, a
  severidade P0 a P3 e as cinco pessoas de teste)
- **Modificações:** a lógica foi reescrita em JavaScript em `scripts/generico.js` (o
  original é Rust) e simplificada para HTML de arquivo único; os textos foram traduzidos,
  resumidos e adaptados em `anti-generico.md`, `qualidade-visual.md`, `movimento.md` e
  nas skills `/landing`, `/site` e `/revisar-design`; as checagens de página renderizada
  foram reescritas em JavaScript em `scripts/ver-pagina.js`, e a nota de usabilidade
  resumida no Passo 2b do `/revisar-design`. Nenhum arquivo do original foi
  copiado. O NOTICE do projeto cobre só arquivos que não foram portados (referências de
  iOS e Android, fontes da extensão de navegador)

## taste-skill — Leonxlnx

- **Origem:** https://github.com/Leonxlnx/taste-skill (versão 2.5.1, commit `952435f`)
- **Licença:** MIT, "Copyright (c) 2026 Leonxlnx"
- **O que veio:** a direção de arte antes do HTML (o tipo de negócio decide o que é
  permitido, o acento tirado de algo físico do cliente, a página planejada em telas, a
  lista de fotos que faltam), a checagem no navegador como etapa de entrega, a proibição
  de revelar seção por seção, hover só com mouse, bloco curto que não vira seção, e as
  fontes de reflexo. Os três ajustes (variação, movimento, densidade) que o Contex OS já
  usava vieram de versões anteriores do mesmo projeto. Na segunda leva: as regras da peça
  three.js (quando entra, o palco, o orçamento, um efeito por página, a regra de encaixe
  por tipo de negócio), a lógica de carga preguiçosa, pausa e governador de quadros do kit
  dele, reescrita em `templates/design/3d/cena.js`; o catálogo de seções
  (`secoes.md`); e os doze registros de voz (`templates/copy/registros.md`), com
  exemplos novos

## skills de Emil Kowalski

- **Origem:** https://github.com/emilkowalski/skills
- **Licença:** MIT, "Copyright (c) 2026 Emil Kowalski"
- **O que veio:** o portão de frequência (o que se vê toda hora não anima), as durações
  por tipo de interação, ease-out também na saída, a redução de movimento que mantém o
  fade, escalonamento, interrupção, origem da transformação, hover dentro de
  `(hover: hover)`, e as regras de celular (`100svh`, `safe-area`, `tabular-nums`). Na
  segunda leva: movimento em app nativo, React Native/Expo e SwiftUI (`app-nativo.md`),
  gestos em JavaScript puro, com velocidade, projeção de momento e borda elástica
  (`gestos.md`), o catálogo de pior caso e o de layout shift (`pior-caso.md`), e a escolha
  de biblioteca de interface (`bibliotecas.md`)

## ui-ux-pro-max — Next Level Builder

- **Origem:** https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- **Licença:** MIT, "Copyright (c) 2024 Next Level Builder"
- **O que veio:** o botão de enviar que fica habilitado, o formulário que aceita o
  formato que a pessoa digita e o ciclo do erro (regras que o projeto tirou de WCAG 2.2,
  GOV.UK, Baymard e NN/g), a quebra de e-mail e URL longos, e a correção de que a Inter
  tem eixo óptico no Google Fonts. Na segunda leva, os dados inteiros: 194 ramos de
  negócio com paleta, 89 estilos, 74 pares de fonte, 34 padrões de página, 141 regras de
  usabilidade e 25 tipos de gráfico, traduzidos em `templates/design/dados/`, e a busca
  (o original é BM25 em Python) reescrita em JavaScript em `scripts/direcao.js`, que passa
  paleta, fonte e estilo pelo filtro anti-genérico antes de mostrar

## three.js — mrdoob e colaboradores

- **Origem:** https://github.com/mrdoob/three.js, versão 0.185.0
- **Licença:** MIT, "Copyright © 2010-2026 three.js authors"
- **Como entra:** não vem copiado no Contex OS. A página carrega do jsDelivr com o hash de
  cada arquivo conferido (`scripts/tres.js embutir`), ou o `scripts/tres.js baixar` copia os
  arquivos pro site junto com o LICENSE do projeto

---

## Texto da licença MIT

Vale para os três projetos MIT de design acima, cada um com o seu aviso de copyright (o
three.js leva o próprio LICENSE quando é copiado pro site):

```
MIT License

Copyright (c) 2026 Leonxlnx
Copyright (c) 2026 Emil Kowalski
Copyright (c) 2024 Next Level Builder

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Os nomes impeccable, taste-skill e ui-ux-pro-max aparecem aqui só como crédito. Nada no
Contex OS usa esses nomes como marca, nem sugere endosso dos autores.
