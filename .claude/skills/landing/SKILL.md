---
name: landing
description: >
  Cria landing page de conversão em HTML único e responsivo, com a identidade da marca, copy
  estruturada em seções de função clara, SEO/OG/schema, checklist de performance e variantes de
  headline. Use quando o usuário pedir "landing page", "página de vendas", "página de captura",
  "site de uma página", "página pro anúncio", "criar site simples", ou /landing. Pra site com
  várias páginas (home, sobre, serviços, contato), é /site.
---

# /landing — Página de conversão

> **Convenção de pastas:** os caminhos desta skill seguem a convenção **por tipo** (todo perfil que não é freelancer nem agência). Se o `CLAUDE.md` do workspace usa a convenção **por cliente** (freelancer e agência) e a peça é de um cliente, prefixar com `clientes/<Nome>/`. A pasta nasce só na hora de salvar.

Uma página com um objetivo. Se ela tenta fazer duas coisas, não faz nenhuma.

## Dependências

- **Sistema visual:** `identidade/tokens.css` se existir; senão `identidade/design-guide.md`; senão padrão sóbrio
- **Cliente real:** `_memoria/publico.md` se existir (`/publico`) — a dor na palavra dele, e as objeções
- **Oferta ativa:** `_memoria/oferta.md` se existir (`/oferta`) — o que está sendo vendido, garantia, preço
- **Contexto e contato:** `_memoria/empresa.md` (o CTA precisa apontar pra WhatsApp/formulário/telefone real)
- **Tom:** `_memoria/preferencias.md`
- **Se existirem:** dossiê em `pesquisa/` (dado e citação do público), `seo/` (keyword da página)
- **Saída:** `site/<nome>/index.html`
- **Referências de design** (ler antes de produzir):
  - `templates/design/briefing-visual.md` — declarar a leitura, escrever a direção de arte e definir os três ajustes
  - `templates/design/qualidade-visual.md` — tipografia, cor, layout, acabamento
  - `templates/design/movimento.md` — se a página tiver qualquer transição
  - `templates/design/anti-generico.md` — conferir antes de entregar
  - `templates/design/secoes.md` — que seções entram, em que ordem, e o que cada uma precisa do cliente
  - `templates/design/pior-caso.md` — o dado real que quebra a página (nome longo, preço grande, lista vazia)
  - `templates/design/3d.md` — só se a direção de arte pedir o produto em 3D (aí é o `/cena-3d`)
- **Ponto de partida por ramo:** `node scripts/direcao.js "<o negócio>"` — o que o ramo precisa ter e evitar, paleta e fontes já filtradas pelo anti-genérico. É ponto de partida: a marca vence
- **Conferência:** `scripts/verificar.js` (`html`, `alvo`, `generico`) e `scripts/ver-pagina.js` (a página renderizada no celular e no computador, com as fotos)
- **Referências de copy:**
  - `templates/copy/metodo.md` — diagnóstico antes de escrever: função, consciência, pilar, motor, barreira
  - `templates/copy/psicologia.md` — atalhos de decisão e o limite ético de cada um
  - `templates/copy/ganchos.md` — os quatro tempos (gancho, exposição, virada, solução), onde o gancho começa e a régua de qualidade
  - `templates/copy/formatos.md` — seção 9: nível de leitura, tamanho pela consciência, mensagem casada com o anúncio
  - `templates/copy/edicao.md` — lista negra de clichê, gordura e regras de estilo
  - `templates/copy/registros.md` — o registro de voz (como o texto soa), escolhido pela marca e pelo comprador

---

## Workflow

**Antes de tudo: declarar a leitura.** Uma linha, visível pro usuário: *"Estou lendo isso como: [peça] para [público], com linguagem [vibe]."* Depois a **direção de arte**, escrita antes do HTML (`templates/design/briefing-visual.md`, seção 3): o que o tipo de negócio permite, de que objeto do cliente sai a cor de destaque, a página planejada em telas e a lista de fotos que faltam. E os três ajustes (variação / movimento / densidade). É o passo que impede a peça de cair no visual padrão de IA.

### Passo 1 — Definir o objetivo (uma pergunta que decide tudo)

> "Qual a **única** ação que essa página precisa fazer a pessoa executar?
> (chamar no WhatsApp, preencher formulário, ligar, comprar, baixar material)"

E em seguida:
1. "De onde vem o tráfego? (anúncio, orgânico, bio do Insta, e-mail)" — muda o nível de contexto do visitante
2. "O que a pessoa já sabe quando chega?" — quem vem de anúncio de busca já sabe que tem o problema; quem vem do Insta não
3. "Qual a objeção número 1 que trava a decisão?"

### Passo 2 — Estruturar as seções

Cada seção tem função. Sem seção decorativa.

| Seção | Função | Cuidado |
|---|---|---|
| **Hero** | Diz o que é, pra quem, e o próximo passo — em 5 segundos | Headline sobre o benefício do cliente, não sobre a empresa. CTA visível sem rolar |
| **Prova imediata** | Reduz desconfiança logo depois da promessa | Número real, cliente conhecido, certificação. Sem "+1000 clientes satisfeitos" inventado |
| **Problema** | A pessoa se reconhece | Na linguagem dela (citação do `/pesquisa` funciona bem aqui) |
| **Solução** | Como funciona, concreto | 3-4 blocos com verbo. Nada de "tecnologia de ponta" |
| **Oferta** | O que exatamente ela recebe | Lista específica. Se tem preço, mostra o preço |
| **Objeções** | Derruba o que trava | Responder a objeção nº 1 de frente, não escondida no FAQ |
| **Prova social** | Confirma com terceiros | Depoimento com nome e contexto. Sem depoimento fictício, nunca |
| **CTA final** | Fecha | Mesma ação do hero. Uma ação só |
| **FAQ** | Últimas dúvidas + ganho de SEO | 5-8 perguntas reais, com FAQPage schema |

CTA repetido 3x na página (hero, meio, fim) com o mesmo texto e mesmo destino.

### Passo 3 — Escrever a copy

Seguir `preferencias.md`. Antes de montar o HTML, mostrar a copy em texto e esperar aprovação: errar o texto e descobrir depois de montar a página é retrabalho caro.

Entregar **3 variantes de headline** com ângulos diferentes (benefício direto / problema evitado / prova) pra ele escolher ou testar.

**Nível de leitura de 5º a 7º ano.** No relatório de 2024 da Unbounce (41 mil páginas), páginas assim converteram 11,1%, contra 5,3% das escritas em nível profissional, e palavra difícil foi o fator mais ligado à queda (`templates/copy/formatos.md`, seção 9). Se a página recebe anúncio, a primeira dobra repete a promessa e o vocabulário do anúncio.

**A ordem psicológica dentro das seções** são os quatro tempos de `templates/copy/ganchos.md`: o herói faz o gancho, o problema faz a exposição, a virada (a causa real do problema, o motivo de as outras soluções falharem) entra antes da solução, e oferta, prova e objeções fecham o quarto tempo.

### Passo 4 — Montar o HTML

Arquivo único, CSS inline (ou `<style>` no head), Google Fonts como única dependência externa.

**Obrigatório:**
- Responsivo de 360px a 1920px, testado nos dois extremos
- `<title>` e meta description com a keyword, Open Graph completo (título, descrição, imagem 1200x630), favicon
- Schema JSON-LD: `LocalBusiness` (ou `Organization`) + `FAQPage`
- Formulário funcional (se houver): validação básica, e destino definido com o usuário — não deixar `action=""`
- Link de WhatsApp com mensagem pré-preenchida (`wa.me/55DDDNUMERO?text=...`)
- Acessibilidade: `alt` em imagem, contraste WCAG AA, foco visível, hierarquia de heading correta (um `h1` só)

**Para não sair com cara de IA** (o porquê de cada um no `anti-generico.md`):
- Fonte escolhida pelo negócio, fora da lista de reflexo, a menos que seja a da marca
- Herói em `100svh`; barra fixa de compra ou WhatsApp com `env(safe-area-inset-bottom)`
- Movimento: uma entrada só, no herói. Nenhuma seção aparece conforme a página rola; hover que move fica dentro de `@media (hover: hover) and (pointer: fine)`; botão de WhatsApp não pulsa sem parar (`templates/design/movimento.md`)
- Nada de olho em caixa alta acima do título, numeração de seção, três cards iguais com ícone em quadradinho, nem emoji de ícone

**Performance:**
- Imagem otimizada e com `width`/`height` declarados (evita layout pulando)
- `font-display: swap`
- Sem biblioteca JS pra coisa que CSS resolve
- Sem carrossel automático no hero (mata conversão e performance)

**UTM e medição:** se a página vai receber anúncio, avisar que os links precisam preservar UTM e sugerir onde colar o Analytics/Pixel.

### Passo 5 — Conferir antes de entregar

Três comandos, nessa ordem, e só mostrar quando os três passarem:

```bash
node scripts/verificar.js html site/<nome>/index.html       # arquivo que viaja sozinho, link vazio
node scripts/verificar.js generico site/<nome>/index.html   # cara de IA que dá pra pegar no código
node scripts/ver-pagina.js site/<nome>/index.html           # a página renderizada em 390 e 1440px
```

O `ver-pagina` acusa rolagem lateral, imagem quebrada, fonte que não carregou, texto que
nunca aparece, texto encoberto por outra camada, linha longa demais, título colado no bloco de
cima e botão abaixo da primeira tela, e salva as fotos. Página com peça 3D roda também
`node scripts/tres.js conferir`. **Olhar as fotos** antes de
mostrar: a primeira tela do celular e a do computador, e a página inteira, contra o
`anti-generico.md`, começando pelo teste do concorrente. É aí que aparece o que nenhum
comando vê: foto de banco, hierarquia fraca, página que serviria a qualquer um.

Aviso do `generico` que for escolha da marca (a fonte do manual, o creme da fachada) fica
registrado no próprio arquivo, com o motivo: `<!-- contexos:generico-ok fonte-reflexo: … -->`.
Corrigir e rodar de novo, no máximo três rodadas; o que sobrar depois disso vai pro usuário
dizendo o que ficou e por quê.

### Passo 6 — Entregar

```
✓ site/<nome>/index.html

Pra ver: abre o arquivo no navegador
Pra publicar (mais simples primeiro):
  1. Netlify Drop — arrasta a pasta em app.netlify.com/drop, sai no ar em segundos
  2. Cloudflare Pages / Vercel — se quiser domínio próprio
  3. Ou manda o arquivo pra quem cuida do seu site

Headlines alternativas no fim do arquivo, em comentário — se testar, troca uma por semana.
```

---


## Autonomia do arquivo (obrigatório)

A peça vai ser enviada por WhatsApp, e-mail ou Drive: sozinha, longe da pasta. Se depender do `identidade/tokens.css` por caminho relativo, chega sem estilo: em teste real, um deck ficou **preto sobre preto**, ilegível.

**Copiar o bloco `:root` do `tokens.css` pra dentro do `<style>` da própria peça.** O `tokens.css` continua sendo a fonte da verdade; o que muda é a peça carregar uma cópia inline. Google Fonts é a única dependência externa aceita.

Antes de entregar:

```bash
node scripts/verificar.js html <caminho-da-peça>.html
```

Ele acusa CSS local externo, `var()` sem fallback, `@page` inválido, placeholder esquecido e link vazio (`href="#"`, `mailto:` sem endereço, `wa.me` sem número). Só entregar quando sair "Tudo certo".

## Regras

- Se o pedido é **comparar e escolher** (planos, cardápio, catálogo, tabela de preços), a skill é `/produto` — e ela grava em outra pasta de propósito, para não escrever por cima de uma landing que já existe

- **Uma página, uma ação.** Se o usuário quiser duas, perguntar qual vale mais e mandar a outra pro rodapé
- Nunca inventar depoimento, número de clientes, prêmio ou certificação. Sem prova real, a seção sai
- Preço: mostrar quando existe. Página que esconde preço perde quem já ia comprar
- **Parcelamento sempre com o total.** "2× R$ 470 (R$ 940 no total)". Omitir o total quando o parcelado custa mais é o tipo de omissão que o cliente descobre depois — e cobra
- **Prazo de entrega igual em todo lugar.** Se o herói promete "40 minutos" e o FAQ diz "5 dias úteis", a página se contradiz sozinha. O prazo mora em `_memoria/oferta.md`; conferir contra ele
- CTA sempre com verbo de ação específico ("Pedir orçamento no WhatsApp"), nunca "Saiba mais"
- Nada de pop-up de saída, contador falso de escassez ou "restam 3 vagas" mentiroso — queima a marca e é problema legal
- Se `tokens.css` existir, usar os tokens; não redefinir cor na mão
- Formulário que coleta dado pessoal precisa de aviso de privacidade — lembrar o usuário (LGPD)
