---
name: cena-3d
description: >
  Põe o produto em 3D na página com three.js: garrafa, pote, lata, frasco, copo ou vaso
  modelados na hora, ou o arquivo .glb do cliente, girando com a rolagem e com o dedo, com
  imagem de reserva, pausa fora da tela e versão fixa conferida por hash. Diz também quando o
  3D não entra (enfeite, produto artesanal, serviço) e confere tudo por comando.
  Use quando o usuário disser "quero o produto em 3D no site", "dá pra girar o produto na
  página?", "coloca um 3D na landing", "three.js", "modelo 3D na página", "visualizador 3D",
  "tenho o arquivo glb do produto", "quero um efeito 3D", ou /cena-3d.
---

# /cena-3d — O produto em 3D, sem cara de demonstração

> **Convenção de pastas:** a peça mora na página que a recebe (`landing/`, `site/`, `produto/`).
> A imagem de reserva vai junto das imagens da página. Na convenção **por cliente**, dentro de
> `clientes/<Nome>/`.

O pedido "quero um 3D" quase sempre vira uma de duas coisas: o enfeite que denuncia página
gerada (esfera de vidro, partículas, bolha roxa girando), ou uma cena bonita na máquina de quem
montou que esquenta o celular de quem visita, some sem WebGL e baixa uma versão do three.js que
muda sozinha. Esta skill faz a terceira: o objeto real, uma peça por página, com o custo medido.

## Dependências

- **Sistema da marca:** `identidade/tokens.css` se existir; o palco, a sombra e o rótulo saem da paleta
- **Contexto:** `_memoria/empresa.md` (o que se vende, de que é feito) e `_memoria/oferta.md`
- **Referências** (ler antes de montar):
  - `templates/design/3d.md`: quando entra, as duas peças, palco, orçamento, conferência
  - `templates/design/anti-generico.md`: a seção 3D
  - `templates/design/movimento.md`: rolagem, dedo e movimento reduzido
- **Molde:** `templates/design/3d/exemplo.html` (passa no `conferir`, no `generico` e no `ver-pagina`)
- **Saída:** a página com a peça e a imagem de reserva (`poster-3d.webp`)

---

## Workflow

### Passo 1 — O teste de corte, antes de qualquer código

Responder em silêncio, com o que o usuário disse e o que a memória tem:

1. **Que objeto a peça mostra?** Tem que ser um produto real do cliente. "Algo em 3D pra deixar
   moderno" não é objeto: é enfeite
2. **A foto resolve?** Com foto boa do produto, a foto entra e o 3D não
3. **É feito ou é artesanal?** Vidro, metal, plástico, embalagem, aparelho: 3D. Pão, bolo,
   cerâmica feita à mão, tecido, planta, comida: foto
4. **É página de loja, serviço ou lugar sem produto físico?** Aí o movimento vem da página
   (`/movimento`), não de WebGL

Se não passar, dizer em duas linhas por quê e oferecer o que resolve (foto, layout tipográfico,
`/movimento`). Não montar 3D que o próprio guia reprova só porque foi pedido; se o usuário insistir
depois de ouvir, montar e registrar a escolha no HTML com
`<!-- contexos:generico-ok 3d-enfeite: escolha do cliente, avisado em DD/MM -->`.

### Passo 2 — Qual peça

- **`modelo`** quando existe o `.glb` do produto (perguntar uma vez: "você ou o fornecedor tem o
  arquivo 3D do produto?"). Conferir tamanho: acima de 3 MB, comprimir com meshopt antes
  (`3d.md`, seção da peça)
- **`torno`** quando não existe e o produto tem uma das seis formas (garrafa, pote, copo, vaso,
  lata, frasco). Medidas e material do produto real; nome no rótulo só o que o cliente deu. Vidro
  incolor some em fundo claro: vidro pede cor ou conteúdo
- Nenhuma das duas serve (forma complexa, sem arquivo): voltar pra foto, e dizer isso

### Passo 3 — Montar

1. O lugar da peça no HTML, com a imagem de reserva e o `alt` que diz o que é o objeto. Título,
   preço e botão ficam em HTML, fora do canvas
2. Altura definida (`aspect-ratio: 4 / 5; max-height: min(86svh, 820px)`). No celular, o botão de
   chamada continua na primeira tela: a peça vem depois dele
3. Landing de um arquivo: `node scripts/tres.js embutir <pagina.html>`
   Site com pasta: `node scripts/tres.js baixar <pasta-do-site>` e colar o mapa e o `<script>` que
   ele imprime
4. Girar sozinho (`ocioso`) só se a peça não for no herói e o produto pedir; o botão de pausa vem
   junto

### Passo 4 — Imagem de reserva

`node scripts/tres.js poster <pagina.html> --saida <pasta>/poster-3d.webp`, e o `src` da
`.cena-poster` apontando pra ela, com `width` e `height` que o comando imprime. Abrir a imagem e
olhar: é o que quem está sem WebGL, sem conexão ou com movimento reduzido vai ver.

### Passo 5 — Conferir

```bash
node scripts/verificar.js generico <pagina.html>
node scripts/tres.js conferir <pagina.html>
node scripts/ver-pagina.js <pagina.html>
```

Erro se conserta e roda de novo, no máximo três rodadas. Olhar as fotos do `ver-pagina` no celular
e no computador: o objeto parece o produto? Está num palco, não no branco liso? Se parece
computação gráfica barata, trocar pela foto é melhor do que entregar.

### Passo 6 — Entregar

Dizer em poucas linhas: o que a peça mostra, onde estão a página e a imagem de reserva, como ver
(a landing abre direto no navegador com internet; site com pasta, `node scripts/tres.js servir
<pasta>`), e que sem WebGL ou com movimento reduzido aparece a imagem.

---

## Regras

- Uma peça por página. Nunca forma flutuante, partícula, bolha ou logo girando
- Nunca inventar nome, volume ou medida no rótulo; o que não se sabe fica fora do rótulo
- Nunca baixar modelo de banco "parecido" com o produto
- O three.js entra só pelo `tres.js` (versão fixa, com hash). Nunca `latest`, nunca outra versão à mão
- Com `prefers-reduced-motion`, fica a imagem; girar sozinho só com botão de pausa
- Texto nunca dentro do canvas
- Efeito de shader (`pontilhado`) só em página de tecnologia, e é o único efeito da página
