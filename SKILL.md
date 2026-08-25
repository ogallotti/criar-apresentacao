---
name: criar-apresentacao
description: >-
  Cria apresentações HTML completas: deck navegável (teclado, clique, scroll,
  swipe, sumário lateral), janela de apresentador com notas e cronômetro de
  atraso, modo edição, overview, PDF e modo leitura — sem nenhuma dependência
  externa, funcionando online e como arquivo local (file://). Use quando o
  usuário quiser criar, gerar ou montar uma apresentação, slide deck, talk ou
  palestra em HTML; transformar um roteiro/outline/documento em slides; ou
  pedir presenter mode, speaker notes, sumário de slides ou deck editável.
  O motor é neutro de marca: a identidade visual de cada projeto nasce no
  briefing e vive num único theme.css.
---

# criar-apresentacao

Gera uma apresentação HTML a partir de duas coisas que você produz: um
**briefing** respondido e um **theme.css**. Todo o resto — navegação, TOC,
presenter, edição, overview, PDF — é o motor, copiado verbatim, nunca reescrito.

O deck resultante roda em qualquer lugar: servidor, Cloudflare Pages, pendrive,
duplo clique no arquivo (`file://`). Zero CDN obrigatório, zero build, zero
dependência de JS externo.

## Princípio

- **engine** — a mecânica neutra (`engine.js`, `engine.css`, `edit.js`,
  `presenter.html`). Copiada **verbatim** de `assets/`; editá-la é defeito.
- **theme** — o único lugar onde a identidade visual vive (`theme.css`).
- **conteúdo** — os slides, HTML semântico no deck.

Você escreve theme + conteúdo. O contrato exato do que o motor lê do HTML está
em **`references/engine-contract.md`** — consulte ao escrever qualquer markup.

## Processo

### 1. Briefing — pergunte o que faltar, nunca invente identidade

Colete estes campos antes de escrever qualquer arquivo. O que a conversa ou o
material enviado já responder, não pergunte de novo; o que faltar, pergunte
numa única mensagem, oferecendo opções concretas para facilitar a escolha:

| campo | o que definir |
|-|-|
| Objetivo e público | vender, ensinar, reportar? para quem, em que ocasião |
| Conteúdo-fonte | outline, doc, texto solto — ou você propõe a estrutura? |
| Identidade visual | cores (fundo/texto/destaque), fontes, logo, claro ou escuro |
| Referência de marca | site, deck anterior ou material de onde extrair a identidade |
| Tom | sóbrio, enérgico, editorial, técnico… |
| Idioma | dos slides e das notas |
| Ambiente de exibição | projetor, telão LED, laptop, leitura assíncrona |
| Recursos | apresentador com notas? edição ao vivo? PDF? múltiplos apresentadores? |

Se o usuário der uma referência de marca (site, PDF, deck), **extraia** paleta e
fontes dela em vez de perguntar. Se não houver referência nenhuma, proponha 2–3
direções visuais nomeadas (ex.: "editorial claro", "tech escuro") e deixe o
usuário escolher.

Feito quando: cada campo da tabela tem um valor — respondido, extraído ou
explicitamente delegado ("você decide") — e você declarou o briefing resumido
numa mensagem antes de codar.

### 2. Scaffold — copie o motor verbatim

Copie de `assets/` para a pasta do projeto:

- `engine.js`, `engine.css`, `edit.js`, `presenter.html`, `verify.mjs` → **sem alterar**.
- `deck.html` → renomeie para `index.html` (ou o nome do deck).
- `theme.example.css` → copie como `theme.css` (é este que você edita).

Feito quando: abrir o deck no navegador mostra os slides de exemplo navegando
com setas e clique.

### 3. Theme — a identidade do briefing, do zero

Edite `theme.css`: tokens `--deck-*` com a paleta do briefing, fontes da marca
no `<head>` do deck, e os componentes de conteúdo (títulos, cards, kickers) com
a cara do projeto. Tabela de tokens e checklist: **`references/theming.md`**.

Feito quando: trocar `--deck-accent` por uma cor absurda e recarregar move
junto o marcador do TOC, a barra de progresso e os destaques (nada hardcoded) —
e o deck lê como a marca do briefing, não como o placeholder neutro.

### 4. Conteúdo — um slide, uma ideia

Transforme o conteúdo-fonte em `<section class="slide">`. Em cada slide:
`data-sidebar-level` + `data-sidebar-label` (o TOC vira o outline da talk),
`anim` nos elementos que entram em cascata, `data-step` no que aparece sob
demanda (clique a clique), `data-owner` se houver mais de um apresentador.
Padrões de layout e sequenciamento: **`references/authoring-slides.md`**.

Feito quando: todo slide cabe numa tela sem rolar, tem rótulo no TOC, e o
sumário lateral lido de cima a baixo reconta a apresentação.

### 5. Notas e tempo de palco

Slides que merecem deixa ganham `<aside class="notes">` como último filho — a
frase que abre a fala, não o script inteiro. Se o evento tem horário, distribua
`data-min` (minutos-alvo por slide): o presenter mostra o atraso acumulado
real × planejado durante a apresentação.

Feito quando: `P` abre o presenter e cada slide mostra sua nota (e o relógio de
atraso, se houver `data-min`).

### 6. Verificação — prove que funciona antes de entregar

```
node verify.mjs        # da pasta do deck; precisa de Node 21+ e Chrome
```

O verificador serve a pasta, dirige um Chrome headless e testa render, contador,
TOC, teclado, deep-link `?s=N` e sync do presenter. Depois confira no olho o que
script não julga: `O` (overview em grade), `Ctrl/Cmd+P` (uma página por slide,
com fundos), `E` (edição, se incluída), o tema lendo como a marca — e **abra o
arquivo com duplo clique** (`file://`): navegação e presenter devem funcionar
igual, porque o canal de sync tem fallback via localStorage.

Feito quando: `verify.mjs` sai com zero falhas e os testes de olho passaram.
Sem Node/Chrome no ambiente, os testes de olho viram o critério — diga isso
explicitamente ao entregar.

## Mapa de referências

- **`references/engine-contract.md`** — a interface completa do motor:
  atributos, classes, parâmetros de URL, teclas, eventos, protocolo do
  presenter. Consulte ao escrever markup ou estender comportamento.
- **`references/authoring-slides.md`** — outline → slides: níveis de TOC,
  reveal, passos, multi-apresentador, padrões de layout, densidade.
- **`references/theming.md`** — o seam engine/tema, lista de tokens, rebrand
  passo a passo, tema escuro e modo LED.
