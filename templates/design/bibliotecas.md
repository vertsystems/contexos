# Bibliotecas de interface — quando instalar e qual

Referência curta. Lida por `/interface`, `/landing` e `/backend` quando aparece a vontade de instalar
um componente pronto (modal, aviso, carrossel, gráfico).

A lista de origem é toda de React com build. Para a **página** do Contex, que é um HTML só, sem
build e sem npm, nada dela se aplica, e quase sempre a plataforma já resolve. Para o **sistema**
com tela em React, a lista vale como está, passando pelo filtro de quem mantém depois.

---

## Na página: a plataforma no lugar da biblioteca

| Necessidade | O que usar |
|---|---|
| Modal, gaveta de baixo | `<dialog>` com `showModal()`: foco preso, Esc e fundo inerte; arrasto em `gestos.md` |
| Menu, dica, caixa que abre de um botão | atributo `popover` e botão com `popovertarget` |
| Acordeão, perguntas frequentes | `<details>` e `<summary>`; o mesmo `name` abre um de cada vez |
| Aviso flutuante (toast) | uma região `role="status"` fixa no pé, com o texto trocado pelo script |
| Código de verificação | `<input inputmode="numeric" autocomplete="one-time-code" maxlength="6">` |
| Carrossel | `scroll-snap` (`gestos.md`) |
| Número que muda | `Intl.NumberFormat` e `tabular-nums`; contador que sobe ao carregar, não (`movimento.md`) |
| Gráfico | SVG gerado por script junto com a página |
| Lista longa | paginação, ou `content-visibility: auto` (`pior-caso.md`) |
| Tema escuro que não pisca | script em linha no `<head>` (`pior-caso.md`) |

Nem por CDN. A página passa a depender do servidor de outra empresa e paga cada KB no INP
(`desempenho.md`): biblioteca de carrossel de 90 KB para três fotos é o caso clássico.

---

## No sistema: como escolher

1. **Nomear a tarefa, não a biblioteca.** "Preciso de um dropdown" é tarefa de componente acessível,
   qualquer que seja o nome que veio no pedido
2. **Abrir o `package.json` primeiro.** Se o projeto já usa algo para essa tarefa, fica, mesmo que
   não seja o da lista. Trocar dependência que funciona só a pedido
3. **Uma biblioteca por tarefa**, dita numa frase, sem cardápio de opções
4. **Fora da lista, dizer que saiu dela.** E passar pelo critério do `/backend`: toda dependência
   nova é um compromisso, e trinta linhas próprias custam menos que uma biblioteca abandonada

| Tarefa | Biblioteca |
|---|---|
| Diálogo, menu, select, popover acessíveis e sem estilo | Base UI |
| Gaveta de baixo | Base UI Drawer (se o projeto já tem Vaul, fica o Vaul) |
| Aviso flutuante | Sonner |
| Paleta de comandos (Ctrl+K) | cmdk |
| Código de verificação | input-otp |
| Mola, animação de saída, animação de layout, gesto | Motion; hover e fade continuam em CSS |
| Número que muda por ação da pessoa (total do carrinho) | NumberFlow |
| Gráfico | Recharts; Liveline só quando o dado chega ao vivo e o gráfico corre no tempo |
| Lista ou tabela acima de 1.000 linhas | Virtuoso, depois de tentar paginar no servidor (`templates/backend/api.md`) |
| Reordenar arrastando | dnd kit, com botões de subir e descer para quem não arrasta |
| Estado compartilhado entre telas | zustand |
| Classe condicional; componente com variantes de verdade | clsx; cva |
| Tema sem piscar no Next.js | next-themes |

Os sinais de que faltou biblioteca: aviso feito à mão ou com o componente de modal, dropdown de
`<div>` com foco controlado no braço, número animado por renderização a cada quadro, 1.000 linhas
desenhadas de uma vez, o mesmo estado passado por cinco componentes, classe montada com três
ternários.

Ficaram de fora da lista de origem, por não aparecerem em sistema de pequeno negócio: painel de
ajuste para desenvolvedor (Leva), texto animado (torph), globo 3D (Cobe), imagem de
compartilhamento gerada por código (Satori) e realce de código (shiki).

---

A lógica de escolha e a lista de bibliotecas adaptadas da skill pick-ui-library de Emil Kowalski
(github.com/emilkowalski/skills, MIT). Créditos e licenças em `templates/design/creditos.md`.
