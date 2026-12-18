# Gestos na web — arrastar, soltar e deslizar sem biblioteca

Referência compartilhada. Lida por `/interface`, `/produto` e `/movimento` quando a página ou o
sistema tem algo que se arrasta: gaveta de baixo (bottom sheet), carrossel de fotos, cartão que se
descarta. JavaScript puro, colado na página, porque página do Contex não usa npm. App instalado
fica com `app-nativo.md`. Antes de escrever gesto:

- **Carrossel é rolagem do navegador.** `scroll-snap` resolve sem gesto nenhum (receita no fim)
- **Gaveta é um `<dialog>`.** Ele já dá o foco preso, o Esc que fecha e a página de trás inerte, que
  são as partes difíceis. O arrasto entra por cima
- **Nada essencial só no gesto** (`acessibilidade.md`, critério 2.5.7): gaveta com botão de fechar,
  carrossel com setas à vista, e o que se apaga deslizando com desfazer (`usabilidade.md`)

---

## As duas fases (misturá-las é o defeito número um)

**Dedo na tela: acompanhar.** A posição é a do dedo, um para um, sem transição e sem mola (CSS com
`transition` em `transform` ganha `.arrastando { transition: none }` enquanto o dedo está lá). O
`transform` vai **direto no elemento arrastado**: variável CSS no pai recalcula o estilo de todos
os filhos a cada movimento, e era isso que deixava a gaveta do Vaul lenta a partir de 20 linhas.

**Dedo solto: a física termina.** Uma mola que começa na velocidade com que o dedo saiu, sem emenda.
Duração fixa faz todo arremesso pousar igual, o que se lê como falso, e `@keyframes` recomeça do
zero: nunca em nada que o dedo pode pegar.

### `touch-action`: quem manda em cada eixo

O valor diz o que **o navegador** ainda pode fazer ali. O resto fica com o seu código.

| Superfície | `touch-action` | O navegador continua com |
|---|---|---|
| botão, link, controle | `manipulation` | rolagem e pinça; deixa de esperar o toque duplo |
| alça de gaveta que se arrasta na vertical | `pan-x` | só a rolagem horizontal |
| carrossel com gesto próprio na horizontal | `pan-y` | a rolagem vertical da página |
| superfície toda do gesto (assinatura, mapa próprio) | `none` | nada: só onde ninguém precisa rolar por cima |
| carrossel com `scroll-snap` | nenhum | tudo |

`touchmove` com `preventDefault()` trava a rolagem e deixa o ouvinte lento. Lista da gaveta que, no
fim, passa a rolar a página: `overscroll-behavior: contain` no contêiner que rola.

---

## As peças

### Pointer events e captura

Um código só para dedo, caneta e mouse. Espera 10px antes de decidir o eixo, larga o gesto do outro
eixo, captura o ponteiro (o arrasto segue com o dedo fora do elemento) só depois de decidir, para
não roubar o clique dos botões de dentro, e mede a velocidade pelos últimos 100ms. O deslocamento
se soma à posição de partida: o elemento nunca pula para o centro do dedo.

```js
// Arrastar: posição do dedo um para um, e a velocidade (px/s) na hora de soltar
function arrastar(el, { eixo = 'y', aoComecar, aoMover, aoSoltar }) {
  const ao = (e) => (eixo === 'y' ? e.clientY : e.clientX);
  const outro = (e) => (eixo === 'y' ? e.clientX : e.clientY);
  let id = null, ini = 0, iniOutro = 0, decidido = false, hist = [];
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('[data-sem-arrasto]')) return;
    id = e.pointerId; ini = ao(e); iniOutro = outro(e); decidido = false; hist = [{ p: ini, t: e.timeStamp }];
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const d = ao(e) - ini, lado = Math.abs(outro(e) - iniOutro);
    if (!decidido) {
      if (Math.abs(d) < 10 && lado < 10) return;              // 10px antes de decidir o eixo
      if (lado > Math.abs(d)) { id = null; return; }          // nasceu no outro eixo: larga
      decidido = true; el.setPointerCapture(id); aoComecar?.();
    }
    hist.push({ p: ao(e), t: e.timeStamp });
    while (hist.length > 2 && e.timeStamp - hist[0].t > 100) hist.shift();   // últimos 100ms
    aoMover(d);
  });
  const soltar = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    if (!decidido) return;
    const a = hist[0], b = hist[hist.length - 1];
    aoSoltar(ao(e) - ini, e.type === 'pointerup' && b.t > a.t ? ((b.p - a.p) / (b.t - a.t)) * 1000 : 0);
  };
  el.addEventListener('pointerup', soltar);
  el.addEventListener('pointercancel', soltar);               // o navegador tomou o gesto: solta parado
}
```

### Projeção, borda elástica e a mola

```js
// Onde o gesto pararia se continuasse desacelerando (fórmula da Apple, WWDC 2018). 0.99 = mais curto
const projetar = (v, taxa = 0.998) => ((v / 1000) * taxa) / (1 - taxa);
// Quanto mais passa da borda, menos acompanha
const elastico = (excesso, dim, c = 0.55) => (excesso * dim * c) / (dim + c * Math.abs(excesso));
// O ponto de parada mais perto de onde o gesto ia
const maisPerto = (alvo, pontos) => pontos.reduce((a, b) => (Math.abs(b - alvo) < Math.abs(a - alvo) ? b : a));

// Mola com os dois números da Apple: resposta em segundos e amortecimento (1 = sem passar do ponto)
function mola(de, para, v, { resposta = 0.3, amortecimento = 1, trava = false }, aoQuadro, aoFim) {
  const k = (2 * Math.PI / resposta) ** 2, c = (4 * Math.PI * amortecimento) / resposta;
  let x = de, vel = v, antes = performance.now(), raf;
  const passo = (agora) => {
    for (let dt = Math.min((agora - antes) / 1000, 0.064); dt > 0; dt -= 0.004) {   // passos de 4ms
      const h = Math.min(dt, 0.004);
      vel += (-k * (x - para) - c * vel) * h;
      x += vel * h;
    }
    antes = agora;
    if ((trava && (x - para) * (de - para) <= 0) || (Math.abs(x - para) < 0.5 && Math.abs(vel) < 10)) {
      aoQuadro(para); aoFim?.(); return;
    }
    aoQuadro(x); raf = requestAnimationFrame(passo);
  };
  raf = requestAnimationFrame(passo);
  return () => cancelAnimationFrame(raf);                     // interrompe onde a mola está
}
```

A projeção junta distância e velocidade numa conta só: um peteleco a 1.000px/s soma 499px ao ponto
onde o dedo soltou, e soltar devagar quase não soma. Os números: resposta de 0,3 a 0,4 s;
amortecimento 1 para abrir por botão ou voltar sem impulso, 0,8 para voltar depois de um arremesso
(quique só no fim de um arrasto, que aplicou força), e 1 com `trava` para sair da tela sem passar
do pé. Mola esquisita costuma pedir mais amortecimento.

---

## Receitas

### Gaveta que fecha deslizando

```html
<div class="veu" hidden></div>
<dialog class="gaveta" aria-labelledby="gaveta-titulo">
  <div class="gaveta-topo"><h2 id="gaveta-titulo">Filtrar pedidos</h2></div>
  <div class="gaveta-corpo">…<button type="button" data-fechar>Fechar</button></div>
</dialog>
```

```css
.gaveta { position: fixed; inset: auto 0 0; width: 100%; max-width: 40rem; margin: 0 auto;
  max-height: 85svh; padding: 0; border: 0; border-radius: 16px 16px 0 0; }
.gaveta[open] { display: flex; flex-direction: column; }  /* só aberta: fechada, o navegador esconde */
.gaveta::backdrop { background: transparent; }            /* o véu é o .veu, que segue o dedo */
.gaveta-topo { padding: 12px 16px; touch-action: pan-x; user-select: none; }
.gaveta-corpo { overflow-y: auto; overscroll-behavior: contain; padding: 0 16px calc(16px + env(safe-area-inset-bottom, 0px)); }
.veu { position: fixed; inset: 0; z-index: 1000; background: rgb(14 17 22 / 0.45); }   /* acima do cabeçalho fixo */
html:has(.gaveta[open]) { overflow: hidden; }
html { scrollbar-gutter: stable; }                        /* a página não anda de lado ao travar */
```

```js
function gaveta(dialog, veu) {
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
  let y = 0, h = 0, base = 0, parar = () => {};
  const pintar = (n) => {                                     // o véu sai do mesmo número
    y = n; dialog.style.transform = `translateY(${n}px)`;
    veu.style.opacity = String(Math.min(Math.max(1 - n / h, 0), 1));
  };
  const ir = (alvo, v, depois, amortecimento = 1) => {
    parar();
    if (!reduzir.matches) {
      parar = mola(y, alvo, v, { resposta: 0.3, amortecimento, trava: alvo > 0 }, pintar, depois);
    } else if (depois) dialog.animate({ opacity: [1, 0] }, 160).finished.then(depois);   // fecha num fade
    else pintar(alvo);                                                          // muda de lugar, sem viagem
  };
  const abrir = () => {
    veu.hidden = false; dialog.showModal(); h = dialog.offsetHeight;
    pintar(reduzir.matches ? 0 : h);
    if (reduzir.matches) dialog.animate({ opacity: [0, 1] }, 160);
    ir(0, 0);
  };
  const fechar = (v = 0) => ir(h, v, () => { dialog.close(); veu.hidden = true; pintar(0); });

  arrastar(dialog.querySelector('.gaveta-topo'), {
    aoComecar: () => { parar(); base = y; },                  // pega no meio, de onde está
    aoMover: (d) => { const n = base + d; pintar(n >= 0 ? n : elastico(n, h)); },
    aoSoltar: (d, v) => (y + projetar(v) > h * 0.4 ? fechar(v) : ir(0, v, null, 0.8)),
  });
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); });    // Esc também desliza
  dialog.addEventListener('click', (e) => { if (e.target === dialog) fechar(); }); // toque fora
  dialog.querySelector('[data-fechar]')?.addEventListener('click', () => fechar());
  return { abrir, fechar };
}
// uso: const filtro = gaveta(document.querySelector('.gaveta'), document.querySelector('.veu'));
```

Sobe de baixo e fecha descendo, pelo mesmo caminho; o véu acompanha a posição no meio do arrasto;
puxar para cima resiste; peteleco curto fecha, arrasto lento até 40% volta; pegar no meio continua
de onde está. Dois pontos de parada: `maisPerto(y + projetar(v), [0, h / 2, h])` no `aoSoltar`.

### Carrossel com scroll-snap

```html
<section class="carrossel" aria-label="Fotos do produto">
  <div class="trilho" tabindex="0">
    <img src="frente.webp" width="800" height="800" alt="Panela vista de frente">
    <img src="tampa.webp" width="800" height="800" alt="Tampa de vidro aberta">
  </div>
  <button type="button" class="ant" aria-label="Foto anterior">‹</button> <button type="button" class="prox" aria-label="Próxima foto">›</button>
</section>
```

```css
.trilho { display: flex; gap: 8px; overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: none; }
.trilho > img { flex: 0 0 100%; scroll-snap-align: start; scroll-snap-stop: always; height: auto; aspect-ratio: 1; object-fit: cover; }
```

```js
function carrossel(raiz) {
  const trilho = raiz.querySelector('.trilho');
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
  const ir = (lado) => trilho.scrollBy({ left: lado * trilho.clientWidth, behavior: reduzir.matches ? 'auto' : 'smooth' });
  raiz.querySelector('.ant').addEventListener('click', () => ir(-1));
  raiz.querySelector('.prox').addEventListener('click', () => ir(1));
}
```

O dedo rola com a física do sistema; `scroll-snap-stop: always` anda uma foto por peteleco; o
`tabindex` libera as setas do teclado; `overscroll-behavior-x` impede que o fim do trilho vire o
voltar do navegador. Uma foto só: sem setas (`pior-caso.md`). Rotação automática, nunca.

---

## Reduce motion e entrega

Acompanhar o dedo **fica**: quem produz o movimento é a pessoa. Sai o que a física acrescenta,
arremesso e quique. Na soltura, a gaveta muda de lugar direto e fecha num fade de 160ms
(`--dur-rapida`), e o carrossel rola com `behavior: 'auto'`: o `--mover: 0` de `movimento.md` no JS.
Antes de entregar:

1. Celular de verdade, pelo IP da rede: trackpad mente sobre toque, e 120Hz mostra o que 60Hz esconde
2. `touch-action` em cada superfície, nada de `touchmove` com `preventDefault`, nada de transição
   ou variável CSS no pai com o dedo na tela
3. Pegar no meio da animação e soltar: continua do ponto e com a velocidade
4. Caminho sem gesto (botão, seta, Esc), alvo de 44px, e com reduce motion a soltura não viaja

---

As duas fases, a projeção, a borda elástica, a mola com amortecimento e resposta, a decisão por
distância ou velocidade, `touch-action` e a captura de ponteiro adaptados das skills de Emil
Kowalski (github.com/emilkowalski/skills, MIT): gestures, apple-design e mobile-native, portadas de
Motion e React para JavaScript de navegador. Créditos e licenças em `templates/design/creditos.md`.
