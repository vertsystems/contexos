---
name: audio
description: >
  Locução, trilha e efeito sonoro pra quem não tem estúdio nem ferramenta de áudio: spot de rádio e
  de carro de som, voz pro Reels e pro anúncio, jingle cantado, vinheta, música de fundo e efeito.
  Gera no computador do próprio usuário com o Mirli (grátis, sem conta, sem crédito), recusa modelo
  cuja licença não permite uso comercial, mixa a voz por cima da trilha no volume certo e confere
  duração e volume por comando antes de entregar. Use quando o usuário pedir "locução", "narração",
  "voz pro vídeo", "spot", "carro de som", "jingle", "música da loja", "trilha", "música de fundo",
  "vinheta", "efeito sonoro", "áudio pro anúncio", "não tenho programa de áudio", ou /audio.
---

# /audio — Voz, trilha e efeito sem estúdio

> **Convenção de pastas:** a saída vai em `conteudo/audio-<tema>-<AAAA-MM-DD>/`. Na convenção **por cliente** (freelancer e agência), `clientes/<Nome>/conteudo/audio-<tema>-<AAAA-MM-DD>/`. A pasta nasce só na hora de salvar.

Quem não tem estúdio, locutor nem assinatura de ferramenta de voz costuma ficar
sem spot, sem jingle e com Reels mudo. Esta skill resolve com o **Mirli**, um
app gratuito e de código aberto (licença MIT) que roda modelos de voz, música e
efeito no computador do próprio usuário. Não tem conta, não tem crédito e,
depois de baixado, funciona sem internet. O Contex OS conversa com ele pelo
`scripts/audio.js`, que escolhe o modelo, barra licença que não serve pra
negócio, mixa e mede.

O que sai daqui é arquivo de áudio pronto, com o texto e a licença de cada
parte anotados. Nada é publicado nem enviado.

## Dependências

- **Contexto do negócio:** `_memoria/empresa.md` (nome, endereço, telefone e horário que a locução fala)
- **Tom de voz:** `_memoria/preferencias.md`
- **O que se anuncia:** `_memoria/oferta.md` se existir — preço e prazo da locução têm que bater com a oferta
- **Quem ouve:** `_memoria/publico.md` se existir — a palavra do cliente vale mais que a do redator
- **Copy:** `templates/copy/metodo.md` antes do texto (função, consciência, pilar, motor, barreira)
- **Script:** `scripts/audio.js`, Node 18+, sem instalar nada
- **Mirli:** instalado uma vez, só com o usuário de acordo (seção abaixo). `node scripts/audio.js status` diz se está aberto e o que já dá pra gerar
- **Voz de pessoa real:** só com autorização por escrito, pelo `/autorizacao`

## Primeira vez: instalar o Mirli

Rodar `node scripts/audio.js status`. Se responder que está aberto, pular pro
Workflow.

Se não, explicar em três linhas antes de instalar qualquer coisa:

- é um app grátis que gera voz, música e efeito **no computador dele**, sem mandar nada pra fora
- ocupa espaço: uns 0,6 GB pra voz, 4 GB pra música e 3,5 GB pra efeito, e só se baixa o que a peça pedir
- com placa de vídeo (ou Mac com chip Apple) cada geração leva segundos; sem ela funciona, mas leva minutos

Com o **sim** dele:

1. Baixar o instalador da página oficial de versões,
   `https://github.com/HamSanders/soundbox/releases/latest`: no Mac com chip
   Apple, o `Soundbox_<versão>_aarch64.dmg`; no Mac Intel, o `_x64.dmg`; no
   Windows, o `_x64-setup.exe`. O nome do app agora é Mirli, mas o arquivo
   ainda se chama Soundbox
2. Conferir que o arquivo é o publicado, contra o `SHA256SUMS.txt` da mesma
   versão: `shasum -a 256 <arquivo>` (no Windows, `certutil -hashfile <arquivo> SHA256`)
   tem que dar o mesmo código da linha dele. Se não der, apagar e parar
3. Instalar e abrir. O app ainda não tem assinatura digital, então na primeira
   vez o sistema pergunta se confia: no Mac, Ajustes do Sistema → Privacidade e
   Segurança → Abrir mesmo assim. **Quem clica é o usuário**: nunca desligar a
   proteção do sistema por comando
4. `node scripts/audio.js modelos` mostra o pacote recomendado e a licença de
   cada modelo. Baixar só o que a peça precisa, depois de ele ler a licença:

   ```bash
   node scripts/audio.js baixar audiocpp-kokoro --aceito-licenca           # voz em português
   node scripts/audio.js baixar audiocpp-ace-step --aceito-licenca         # música, inclusive cantada
   node scripts/audio.js baixar audiocpp-midashenglm-gen --aceito-licenca  # efeito sonoro
   ```

O `--aceito-licenca` só entra depois que ele aceitou. Sem ele o script recusa.

**Se ele não quiser ou não puder instalar** (computador fraco, pouco espaço): a
mixagem e a conferência funcionam sem o Mirli. Ele grava a própria voz no
celular, a trilha vem de uma biblioteca gratuita com licença clara (a Biblioteca
de Áudio do YouTube, por exemplo), e o Passo 4 junta as duas no volume certo.
Gravação de celular vira WAV com `ffmpeg -i gravacao.m4a voz.wav`.

---

## Workflow

### Passo 1 — Entender a peça

| Peça | Onde toca | Duração | O que entra |
|---|---|---|---|
| **Spot** | Rádio, carro de som, status do WhatsApp | 15, 30 ou 60 s | Voz + trilha, mixadas |
| **Locução de vídeo** | Reels, anúncio, vídeo institucional | A do vídeo | Voz (a imagem é do `/video`) |
| **Jingle** | Loja, rádio, vídeo | 15 a 60 s | Música cantada com letra |
| **Trilha ou vinheta** | Fundo de vídeo, abertura, espera do telefone | 5 a 60 s | Música instrumental |
| **Efeito** | Vídeo, apresentação, app | 1 a 10 s | Efeito sonoro |

Perguntar só o que faltar: onde vai tocar, quanto tempo, o que precisa ser dito
(oferta, prazo, endereço, telefone) e o clima (animado, sério, acolhedor).

### Passo 2 — Texto antes de voz

O texto se escreve pra ouvido, não pra leitura:

- Frase curta, uma ideia por frase. Quem ouve não volta pra reler
- **Número por extenso, do jeito que se fala:** "dezenove e noventa", não "R$ 19,90"; "Rua Sete de Setembro, cem", não "R. 7 de Setembro, 100". A voz lê errado sigla, abreviação e símbolo
- Nome da loja no começo e no fim. Endereço ou telefone, um só, repetido no fim
- Uma chamada pra ação, no fim
- Spot de 30 s fica perto de 70 palavras como ponto de partida, mas quem decide é a duração medida no Passo 5

O texto passa pelo `/revisar` antes de virar voz, como toda peça pública. Salvar
em `locucao.txt` na pasta da peça.

**Jingle:** a letra vai em `letra.txt`, com as partes marcadas em inglês, que é
como o modelo entende: `[verse]`, `[chorus]`, `[bridge]`. A letra em si fica em
português. Rima simples, refrão com o nome da loja, e nunca trecho de música
que existe (é direito autoral de outra pessoa).

### Passo 3 — Gerar

```bash
node scripts/audio.js voz "$(cat <pasta>/locucao.txt)" <pasta>/voz.wav --voz pf_dora
node scripts/audio.js musica "upbeat forró, accordion and zabumba, 120 bpm, instrumental" <pasta>/trilha.wav --duracao 35
node scripts/audio.js musica "sertanejo pop, female vocals, 110 bpm, catchy" <pasta>/jingle.wav --duracao 30 --letra <pasta>/letra.txt
node scripts/audio.js efeito "shop door opening with a small bell" <pasta>/porta.wav --duracao 2
```

- **Vozes em português:** `pf_dora` (feminina), `pm_alex` e `pm_santa` (masculinas). Sem `--voz`, o script usa a feminina
- **Descrição de música e efeito em inglês** costuma funcionar melhor nesses modelos: gênero, instrumentos, andamento em bpm, clima, e `instrumental` quando não tem voz. A letra continua em português
- **Duas ou três tomadas** com `--semente 1`, `--semente 2`… e o usuário escolhe ouvindo. Anotar a semente da escolhida: com ela, o resultado se repete
- Limites por geração: música até 60 s e efeito até 30 s. O script avisa antes de pedir mais
- Se o modelo licenciado pra uso comercial não estiver baixado, o script diz qual baixar e para. Nunca contornar com `--uso-pessoal` em peça de negócio

### Passo 4 — Mixar (spot)

```bash
node scripts/audio.js mixar <pasta>/voz.wav <pasta>/trilha.wav <pasta>/spot.wav
```

A trilha abre sozinha por 1,5 s, abaixa 12 dB enquanto a voz fala (desce um pouco
antes da primeira sílaba e não sobe a cada respiro) e fecha em 2 s, com o volume
final em −16 LUFS. Os ajustes: `--entrada`, `--cauda`, `--abaixar` (quanto a
trilha desce sob a voz), `--trilha` (volume da trilha quando está sozinha) e
`--alvo`.

A trilha precisa ser mais longa que entrada + voz + cauda. Se não for, o script
diz a duração e para: gerar a trilha de novo com o `--duracao` que ele indicar.
MP3 sai trocando a extensão pra `.mp3`, se o ffmpeg estiver instalado.

### Passo 5 — Conferir

```bash
node scripts/audio.js conferir <pasta>/spot.wav --duracao 30
```

Reprova duração a mais de 0,5 s do pedido, arquivo mudo e estouro. Avisa
volume fora da faixa e silêncio longo nas pontas. Spot que passou do tempo se
conserta **cortando texto**, nunca acelerando a voz.

Depois de medir, ouvir inteiro: o script mede, não escuta. É na escuta que
aparece nome próprio pronunciado errado, número trocado e respiração no lugar
errado. O conserto é reescrever a palavra como ela soa (separar sílaba, trocar a
letra que a voz lê errado) e gerar de novo só aquela parte.

### Passo 6 — Entregar

Na pasta da peça:

```
conteudo/audio-<tema>-<AAAA-MM-DD>/
├── spot.wav (ou .mp3)     a peça final
├── voz.wav, trilha.wav    as partes, pra refazer só uma
├── locucao.txt, letra.txt o texto exato que virou voz
└── como-usar.md           onde tocar, duração medida e a licença de cada parte
```

O `como-usar.md` anota, pra cada parte, o modelo que gerou, a licença e a
condição quando houver (o script mostra as duas na hora de gerar). É o que o
usuário mostra se alguém perguntar de onde veio o áudio.

---

## Regras

- **Licença de cada modelo manda no uso do áudio.** O script recusa modelo que não permite uso comercial; `--uso-pessoal` é só pra teste do próprio usuário, nunca pra peça de negócio. Licença condicional (Stable Audio: grátis abaixo de US$ 1 milhão de faturamento por ano) se avisa ao usuário
- **Voz de pessoa real só com autorização escrita** (`/autorizacao`). Nunca imitar voz de famoso, político ou locutor conhecido, nem com permissão de terceiro
- **Nunca pedir "no estilo de" um artista.** Descrever gênero, instrumento e clima. Nem usar letra ou melodia que já existe
- **Nada se instala sem o usuário concordar, e nenhum modelo se baixa sem ele aceitar a licença**
- **Ouvir antes de entregar.** O comando confere duração, volume e estouro; pronúncia e sentido só o ouvido confere
- Não publicar, não enviar, não subir em plataforma. Entrega o arquivo
