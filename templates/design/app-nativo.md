# App nativo — movimento e interação no celular

Referência compartilhada. Lida por `/movimento` e `/interface` quando a peça é aplicativo instalado
(React Native com Expo, ou SwiftUI), e pelo `/backend` quando o sistema vira app. Antes, a pergunta
"Site ou aplicativo" do `templates/backend/stack.md`: sem câmera, leitor, notificação ou
localização na lista, é site, e valem `movimento.md` e `gestos.md`.

Tudo de `movimento.md` continua valendo. O celular muda três coisas:

1. **Não existe hover.** O que a web põe no hover vira toque, posição ou nada
2. **Existem duas linhas de execução**, a da lógica e a que desenha. Animação presa à primeira engasga
3. **O dedo está em cima do elemento.** Interromper no meio e herdar a velocidade do dedo são o piso

---

## Isso deveria se mexer?

| Frequência | Exemplo no app | O que fazer |
|---|---|---|
| Mais de 100 vezes por dia | trocar de aba, abrir o teclado, rolar, chave de configuração | nada: o padrão do sistema |
| Dezenas de vezes | retorno de toque, escolher linha da lista | abaixo de 150ms, ou nada |
| De vez em quando | gaveta de baixo (bottom sheet), modal, aviso flutuante | o padrão deste arquivo |
| Raro | pedido concluído, primeira abertura | pode ter presença |

**Aba nunca desliza.** Abas são vizinhas. Deslizar sugere uma profundidade que não existe, e a
pessoa paga por isso dezenas de vezes por sessão. Movimento sem motivo com nome não entra.

---

## A ferramenta mais barata que resolve

| Precisa de (descer e parar na primeira que serve) | React Native (Expo) | SwiftUI |
|---|---|---|
| Estado que muda sem dedo: toque, chave, cor | transição CSS do Reanimated (`transitionProperty`) | `.animation(_:value:)` |
| Elemento que entra ou sai, lista que se reorganiza | `entering`, `exiting`, `itemLayoutAnimation` | `.transition` + `withAnimation` |
| O que o dedo arrasta ou o que segue a rolagem | `useSharedValue` + `Gesture` + `useAnimatedStyle` | `@State` + `DragGesture` |
| Tela para tela, gaveta que é tela própria | pilha nativa do Expo Router, `presentation: 'formSheet'` | `NavigationStack`, `.sheet` |
| Abas, menu de tocar e segurar | `NativeTabs`, `Link.Menu` (só iOS) | `TabView`, `.contextMenu` |
| Puxar para atualizar | `RefreshControl` | `.refreshable` |
| Interface que acompanha o teclado | `react-native-keyboard-controller` | o sistema já faz |

Valor compartilhado só quando o valor é contínuo ou interrompível: botão que encolhe é transição,
arrastar é valor compartilhado. Instalar com `npx expo install`, que acerta a versão do SDK.

---

## Os tokens de `movimento.md` no app

Mesmos nomes, mesmos números. Onde a fonte usa 250ms (indicador de aba) ou 300 e 250ms (aviso
flutuante), vale o token mais perto: 240ms para entrar, 200ms para sair. A diferença não se vê.

```js
// movimento.js — React Native com Reanimated
import { Easing } from 'react-native-reanimated';
export const DUR = { toque: 120, rapida: 160, media: 240, sai: 200 };
export const EASE_ENTRA = Easing.bezier(0.23, 1, 0.32, 1);    // --ease-entra e --ease-sai
export const EASE_FICA  = Easing.bezier(0.77, 0, 0.175, 1);   // --ease-fica
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);    // a curva da gaveta do iOS
export const MOLA = {
  assenta: { duration: 400, dampingRatio: 1 },     // padrão: chega sem passar do ponto
  volta:   { duration: 400, dampingRatio: 0.8 },   // reposiciona depois de arrastar
  gaveta:  { duration: 300, dampingRatio: 0.8 },   // gaveta solta pelo dedo
  fecha:   { duration: 300, dampingRatio: 1, overshootClamping: true },   // não passa do pé da tela
};
```

```swift
// Movimento.swift — os mesmos números em SwiftUI
extension Animation {
  static let toque   = Animation.timingCurve(0.23, 1, 0.32, 1, duration: 0.12)
  static let rapida  = Animation.timingCurve(0.23, 1, 0.32, 1, duration: 0.16)
  static let media   = Animation.timingCurve(0.23, 1, 0.32, 1, duration: 0.24)
  static let fica    = Animation.timingCurve(0.77, 0, 0.175, 1, duration: 0.24)
  static let assenta = Animation.spring(response: 0.4, dampingFraction: 1)
  static let gaveta  = Animation.spring(response: 0.3, dampingFraction: 0.8)
}
```

`--dur-heroi` não tem par: a abertura do app é a tela de lançamento do sistema. A transição entre
telas fica com a plataforma (o push do iOS tem 350ms). É a única acima de 300ms e não se sobrescreve.

### Mola ou curva

Dedo arrastando, arremessando ou soltando: **mola**. Todo o resto, retorno de toque incluído:
**curva**. A mola carrega a velocidade quando o alvo muda no meio; a curva recomeça do zero.

| Interação | Amortecimento | Resposta | Reanimated | SwiftUI |
|---|---|---|---|---|
| Assentar sem passar do ponto | 1 | 0,4 s | `MOLA.assenta` | `.assenta` |
| Reposicionar depois de arrastar | 0,8 | 0,4 s | `MOLA.volta` + `velocity` | `.spring(response: 0.4, dampingFraction: 0.8)` |
| Gaveta de baixo ou lateral | 0,8 | 0,3 s | `MOLA.gaveta` + `velocity` | `.gaveta` |
| Saída que não pode passar da borda | 1 | 0,3 s | `MOLA.fecha` + `velocity` | `bounce: 0` |

Amortecimento e resposta são os dois números da Apple no lugar de massa, rigidez e atrito. Quique
só **quando o gesto trouxe impulso**: no cartão arremessado parece físico, no menu aberto por botão
parece defeito. Ease-in nunca entra em interface.

---

## Fora da linha que trava

No React Native, o que mata o movimento:

- `setState` em gesto ou rolagem: uma renderização por quadro. O valor fica num `useSharedValue`
- `scheduleOnRN` (o substituto do `runOnJS`, obsoleto no Reanimated 4) em `onUpdate`: 60 a 120
  chamadas por segundo. Ele mora no `onEnd` ou num `useAnimatedReaction` que cruza um limite
- Valor compartilhado tocado na renderização (`.get()` e `.set()` só em worklet, handler e
  efeito), função sem `'worklet'` chamada de um worklet, gesto fora de `useMemo`, `PanResponder`
  e o `Animated` do núcleo no que o dedo toca

No SwiftUI, o callback de ação é síncrono de propósito: a mudança de estado que anima vai **nele**,
no quadro do toque, e o `Task` fica para o trabalho demorado depois. Em `.visualEffect`, que roda
fora do ator principal, copiar o valor na lista de captura (`[pulsando]`), nunca `self`. No iPhone
de 120Hz o quadro tem 8ms: conferir `CADisableMinimumFrameDurationOnPhone` no `Info.plist`.

---

## Toque e o que animar

- **Retorno quando o dedo desce, ação quando sobe.** Esperar o toque terminar é a demora que se sente
- `scale` 0.97 em 120ms (`--dur-toque`) em tudo que se toca. Leva rótulo e ícone junto
- Alvo de 44×44pt no iOS e 48dp no Android, a régua de `interface.md`. Ícone pequeno ganha área com
  `hitSlop`, e `pressRetentionOffset` impede o dedo que escorrega de cancelar o toque
- Ondulação do Android (ripple) só em app no padrão Material; com marca própria, a mesma escala
- `transform` e `opacity` saem de graça. `width`, `height`, `margin`, `padding`, `flex` e `top`
  refazem o layout do elemento e dos vizinhos a cada quadro (no SwiftUI, `.offset` e
  `.scaleEffect` contra `.frame` animado). A exceção é elemento absoluto e sem filhos, como a
  pílula da aba: anima `width` e mantém o raio que o `scaleX` deformaria
- Nunca `scale(0)`: entrar de 0.95 com opacidade 0. `transform` é lista, e a ordem importa
- Sombra do Android é `elevation`, e animá-la redesenha a sombra a cada quadro: animar a opacidade
  de uma camada já sombreada. Intensidade de `BlurView` também não se anima

```swift
struct Encolhe: ButtonStyle {   // um estilo de botão para o app inteiro
  func makeBody(configuration c: Configuration) -> some View {
    c.label.frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
      .scaleEffect(c.isPressed ? 0.97 : 1).animation(.toque, value: c.isPressed)
  }
}
```

No React Native, `Pressable` com `onPressIn` e `onPressOut` trocando um estado (duas vezes por toque,
então pode) e um `Animated.View` com `transitionProperty: 'transform'` e `transitionDuration: '120ms'`.

---

## Interromper e acompanhar o dedo

A pessoa fecha o que ainda está abrindo o tempo todo:

- **Animar de onde o elemento está agora.** No começo do gesto, `cancelAnimation` e guardar o valor
  atual. Sem isso, pegar a gaveta no meio da animação faz ela pular
- **O estado muda no toque**, e o botão nunca trava enquanto anima (a guarda `isAnimating` só
  esconde o pulo deixando o app lento). Retorno velho: conferir o `finished` antes de desmontar
- Animação de quadros-chave só no que não volta: carregando, entrada única. O teste de cinco
  toques está no fim do arquivo

### Gesto que acompanha o dedo

Duas fases. **Com o dedo na tela**, a posição é a do dedo, um para um, sem mola e sem duração.
**Ao soltar**, uma mola que começa na velocidade em que o dedo saiu. Essa passagem sem emenda é o
detalhe que mais separa o fluido do correto.

- **Declarar o eixo:** `activeOffsetY([-10, 10])`, 10px antes de decidir. Sem eixo, o gesto rouba
  a rolagem da lista
- **Distância ou velocidade.** A projeção faz um peteleco curto fechar; exigir 40% do caminho pesa
- **Borda elástica**: passar do limite move uma fração. Parada seca parece travamento
- **Véu derivado do mesmo valor** (`interpolate` sobre a posição), e **sai pelo lado que entrou**

```js
// Onde o dedo pararia se continuasse desacelerando (fórmula da Apple, WWDC 2018)
const projetar = (v, taxa = 0.998) => { 'worklet'; return ((v / 1000) * taxa) / (1 - taxa); };
// Quanto mais passa da borda, menos acompanha
const elastico = (x, d, c = 0.55) => { 'worklet'; return (x * d * c) / (d + c * Math.abs(x)); };
```

---

## Gaveta e modal

Primeiro, a do sistema. No Expo Router: descer na hierarquia é `animation: 'default'`; tarefa que
se pode abandonar, `presentation: 'modal'`; interrupção curta (filtro, seletor), `formSheet` com
`sheetAllowedDetents`; entre abas, `animation: 'none'`; com Reduce Motion, `'fade'`. Animação
própria pede `animationMatchesGesture: true`, senão o voltar com o dedo parece outro app. No
`formSheet`, o Android aceita no máximo três pontos de parada e não mostra a alça, não hospeda
cabeçalho nem pilha própria, e `fitToContents` precisa de conteúdo com altura declarada. No
SwiftUI, `.sheet` com `.presentationDetents([.medium, .large])`.

Gaveta feita à mão só quando vive dentro de uma tela que já existe:

```jsx
const y = useSharedValue(0), inicio = useSharedValue(0);
const pan = useMemo(() => Gesture.Pan().activeOffsetY([-10, 10])
  .onStart(() => { cancelAnimation(y); inicio.set(y.get()); })     // pega de onde está
  .onUpdate((e) => { const n = inicio.get() + e.translationY;
    y.set(n >= 0 ? n : elastico(n, ALTURA)); })                      // para cima, resiste
  .onEnd((e) => {
    if (y.get() + projetar(e.velocityY) > ALTURA * 0.4) {
      y.set(withSpring(ALTURA, { ...MOLA.fecha, velocity: e.velocityY },
        (ok) => { if (ok) scheduleOnRN(aoFechar); }));
    } else {
      y.set(withSpring(0, { ...MOLA.gaveta, velocity: e.velocityY }));
      scheduleOnRN(Haptics.impactAsync, Haptics.ImpactFeedbackStyle.Light);   // voltou ao lugar
    }
  }), [aoFechar]);
const veu = useAnimatedStyle(() => ({
  opacity: interpolate(y.get(), [0, ALTURA], [1, 0], Extrapolation.CLAMP) }));
```

No SwiftUI, o `onChanged` do `DragGesture` escreve a posição sem `withAnimation`, e o `onEnded`
decide pela projeção do próprio sistema (`predictedEndTranslation`). A mola recebe a velocidade
relativa: a do dedo dividida pela distância que falta. Como o SwiftUI só expõe o alvo, e não o
valor que está na tela, pegar a gaveta andando parte do alvo: mais um motivo para a `.sheet`.

```swift
.onEnded { g in
  let fecha = y + (g.predictedEndTranslation.height - g.translation.height) > altura * 0.4
  let alvo: CGFloat = fecha ? altura : 0
  let v = alvo == y ? 0 : g.velocity.height / (alvo - y)            // velocidade relativa
  withAnimation(.interpolatingSpring(duration: 0.3, bounce: fecha ? 0 : 0.2, initialVelocity: v)) {
    y = alvo
  } completion: { if fecha { aoFechar() } }
}
```

---

## Lista, teclado e háptico

- **Nunca `entering` em linha de `FlatList` ou `FlashList`.** A linha é reaproveitada e a entrada
  dispara de novo a cada volta à tela: a lista pisca enquanto rola. Animar o contêiner uma vez, ou
  `itemLayoutAnimation` só para a reorganização, com o construtor criado fora do componente
- Escalonar de 30 a 80ms só em lista curta e não virtualizada, com o conteúdo que a pessoa pediu
- **Deslizar para apagar:** o `ReanimatedSwipeable` já revela botões; gesto próprio só para
  deslizar que confirma, com projeção. No SwiftUI, `.swipeActions`. Sempre com desfazer à vista e
  um caminho sem gesto (`usabilidade.md`, ação escondida)
- **Cabeçalho que encolhe:** o título grande nativo primeiro. Feito à mão, contêiner de altura
  fixa, conteúdo movido por `translateY` e `Extrapolation.CLAMP`; nunca `height` animado
- **Teclado no React Native:** `useReanimatedKeyboardAnimation()` do `react-native-keyboard-controller`
  (com `KeyboardProvider` na raiz) dá a posição real a cada quadro. `Keyboard.addListener` com
  duração fixa nunca acerta: o teclado anda numa curva privada e o aviso chega atrasado
- **Teclado no SwiftUI:** o sistema sobe o conteúdo; o botão que acompanha vai em
  `.safeAreaInset(edge: .bottom)`. Nos dois, teclado numérico em CEP, CPF e valor

### Háptico

| Momento | expo-haptics | SwiftUI `.sensoryFeedback` |
|---|---|---|
| Valor passa de um degrau: seletor, segmento | `selectionAsync()` | `.selection` |
| Algo encaixa, a gaveta assenta, o arrasto confirma | `impactAsync(Light)` | `.impact(weight: .light)` |
| Objeto pesado assenta, ação que apaga dispara | `impactAsync(Medium)` | `.impact(weight: .medium)` |
| Deu certo, deu errado | `notificationAsync(Success)`, `(Error)` | `.success`, `.error` |

**No mesmo quadro do visual**: háptico atrasado parece falha. **Um por evento com sentido**, nunca
na rolagem, por quadro ou numa entrada que a pessoa não causou. **Nunca o único retorno**: muita
gente desliga, e boa parte dos Android não vibra. De um worklet, `scheduleOnRN(Haptics.selectionAsync)`.

---

## Reduce Motion e Dynamic Type

Reduce Motion segue a regra de `--mover: 0`. Tira deslocamento, escala, paralaxe e quique, e mantém
a opacidade e a cor que explicam a mudança. No React Native, `useReducedMotion()` do Reanimated,
`reduceMotion: ReduceMotion.System` na mola e `animation: 'fade'` na pilha. No SwiftUI,
`@Environment(\.accessibilityReduceMotion)` decidindo a transição:
`.transition(reduzir ? .opacity : .move(edge: .bottom).combined(with: .opacity))`.

O texto cresce. No React Native, `allowFontScaling` vem ligado e fica ligado; altura medida no
tamanho padrão está errada em 200%, então nada de animar para altura fixa (medir com `onLayout`
ou animar `transform`). No SwiftUI, fonte por estilo (`.body`), fonte da marca com
`.custom("Marca", size: 17, relativeTo: .body)`, ícone e espaço com `@ScaledMetric`, e a linha que
vira coluna quando `dynamicTypeSize.isAccessibilitySize` (troca de `HStackLayout` para
`VStackLayout` por `AnyLayout`).

---

## Quando o "app" é um sistema web no celular

Painel, hub e sistema aberto no navegador do celular ficam com `gestos.md` e com esta base:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<style>
html { -webkit-tap-highlight-color: transparent; -webkit-text-size-adjust: 100%; }
button, a, [role="button"] { touch-action: manipulation; }   /* sem a espera do toque duplo */
button, [role="button"], .aba, .chip { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.casca { height: 100dvh; }                       /* sistema: acompanha a barra do navegador */
.casca-conteudo { overflow-y: auto; overscroll-behavior: contain; }
</style>
```

Um `theme-color` por esquema de cor, com a cor do cabeçalho. Sem o realce cinza, tudo que se toca
precisa de `:active`: ele era o único retorno. `100dvh` é da casca; herói de página fica em
`100svh`. `user-select: none` só em controle, ou ninguém copia o número do pedido nem a chave Pix.
O `interactive-widget` faz o teclado do Android encolher a tela, e o botão do pé fica acima dele.
Testar em celular de verdade, pelo IP da rede: a emulação não reproduz hover preso, espera do
toque, barra que some, área segura nem teclado. Campo de 16px e zoom livre: `acessibilidade.md`.

---

## Antes de entregar

1. Cada animação passou pela tabela de frequência, e molas e curvas saem dos tokens
2. Nada de `setState` em gesto ou rolagem, nada de `scheduleOnRN` em `onUpdate`
3. `GestureHandlerRootView` na raiz (sem ele, gesto nenhum funciona e erro nenhum aparece) e a Nova
   Arquitetura, que o Reanimated 4 exige
4. Teste de cinco toques no aparelho mais lento que o app atende, em build de produção (Expo Go e
   simulador não medem sensação): fechar enquanto abre; abrir enquanto fecha; alternar cinco vezes
   num segundo e terminar no estado do último toque; o voltar do Android no meio fecha e devolve o
   foco a quem abriu; a gaveta pega andando segue o dedo e mantém a velocidade ao soltar
5. Gesto com eixo declarado, decisão por projeção, borda elástica e caminho sem gesto
6. Háptico no mesmo quadro, um por evento, nunca sozinho
7. Reduce Motion ligado e fonte no maior tamanho: a tela explica o que mudou e nada fica cortado

---

Frequência no app, escolha da ferramenta, molas por amortecimento e resposta, projeção, borda
elástica, gaveta, háptico, interrupção e a base de sistema web no celular adaptados das skills de
Emil Kowalski (github.com/emilkowalski/skills, MIT): animate-expo, mobile-native, write-swift,
apple-design e interrupt-ui. Créditos e licenças em `templates/design/creditos.md`.
