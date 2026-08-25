# Contrato do motor (engine.js v2)

Tudo o que o `engine.js` lê do seu HTML e tudo o que ele faz. Você nunca edita
o `engine.js`; você satisfaz este contrato pelo markup do deck e pelo
`theme.css`. Esta é a única fonte da interface — se o motor mudar, este
arquivo muda junto.

## Estrutura mínima

|elemento|exigência|
|-|-|
|`<main id="deck">`|envolve todos os slides (obrigatório para edit.js e overview)|
|`<section class="slide">`|um por slide; o motor ativa exatamente um|

Só isso. O chrome — `#progress`, `#ui` (contador + botões), `#hint`,
`#sidebar-nav`, `#module-indicator` — é **criado pelo motor** se o HTML não o
trouxer. Um deck que traz os próprios elementos (para customizar conteúdo ou
posição) mantém os deles: o motor cria só o que faltar, pelos mesmos ids.

Ordem de carga: CSS no `<head>` (`engine.css` → `theme.css`); scripts no fim do
`<body>` (`engine.js` → `edit.js` opcional).

## Atributos do slide

|atributo|valores|efeito|
|-|-|-|
|`data-sidebar-level`|`module` \| `section` (alias `lesson`) \| `slide`|tamanho do marcador no TOC + o que o indicador de módulo mostra. `slide` é o default|
|`data-sidebar-label`|texto curto|tooltip do TOC + indicador. Sem ele: `Slide N`|
|`data-owner`|token livre (ex.: `ana`, `demo`)|marca o dono/faixa do slide; herda para os próximos até outro definir. Alimenta `body[data-owner=…]` e `.sidebar-item[data-owner=…]` para tintura no theme, e vai ao presenter|
|`data-min`|minutos (número)|tempo-alvo do slide; o presenter soma e mostra atraso real × planejado|
|`data-note` ou `data-notes`|texto de 1 linha|nota de palco (forma curta; prefira `aside.notes`)|
|`class="dark"`|—|slide full-bleed escuro; o motor liga `body.on-dark` para o chrome adaptar|
|`class="cover"`|—|capa; o motor liga `body.on-cover` (ex.: esconder selos duplicados)|

## Atributos do body

|atributo|default|efeito|
|-|-|-|
|`data-deck-id`|nome do arquivo sem `.html`|namespace do localStorage e do canal do presenter. Defina quando servir mais de um deck com o mesmo nome de arquivo|
|`data-presenter`|`presenter.html`|arquivo que a tecla `P` abre (ex.: `../presenter.html` num subdiretório)|

## Reveal e passos

- **`.anim`** — o elemento entra em cascata (fade + sobe 26px, stagger 80ms)
  quando o slide entra. Ordem = ordem no DOM. Animação via Web Animations API,
  nativa do navegador — nenhuma biblioteca. Com `prefers-reduced-motion`,
  `?still=1` ou modo scroll, tudo aparece instantâneo.
- **`[data-step="n"]`** — aparece **sob demanda**: cada "próximo" revela o
  passo seguinte (ordem numérica, depois DOM) antes de trocar de slide.
  "Anterior" esconde o último passo. Entrar num slide voltando chega com todos
  os passos visíveis; overview, print, scroll e `?still=1` mostram tudo.

## Notas de palco

Por slide, uma das formas (nesta precedência):
1. `<aside class="notes">…</aside>` como filho do slide — multi-linha, aceita HTML; nunca renderiza no slide;
2. `data-note="…"` / `data-notes="…"` — linha única.

O motor transmite a nota do slide ativo (e a do próximo) ao presenter.

## Entradas de navegação

- Clique / `→` / `PageDown` / `Espaço` / roda para baixo → próximo (passo ou slide)
- Clique direito / `←` / `PageUp` / roda para cima → anterior
- `Home` / `End` → primeiro / último · swipe em touch · clique num marcador do TOC → pula
- `O` overview (grade; clique escolhe; `Esc`/`O` fecha) · `P` presenter · `E` edição (se `edit.js` presente)
- `C` modo leitura corrida (scroll) · `D` tema escuro · `L` modo painel de LED
- `Ctrl/Cmd+P` → PDF (uma página paisagem por slide; nativo do navegador)
- Atalhos de letra ignoram teclas com `Cmd`/`Ctrl`/`Alt`; seleção de texto
  suprime o clique-avança; roda tem debounce de 800ms
- Em edição e overview, a navegação normal fica suspensa

## Parâmetros de URL

|param|efeito|
|-|-|
|`?s=N`|abre no slide N (0-based); deep-link e miniaturas do presenter|
|`?still=1`|quadro estático: sem animação, sem canal de sync, tudo visível|
|`?mode=scroll`|modo leitura corrida (slides empilhados, rótulo por slide)|
|`?theme=dark` \| `light`|liga/desliga tema escuro e persiste|
|`?led=1` \| `0`|liga/desliga modo LED e persiste|

## Modos de exibição (classes que o motor põe no body)

|classe|quando|estilize no theme|
|-|-|-|
|`js-anim`|animações ativas|(engine esconde `.anim` até revelar)|
|`steps-live`|passos sob demanda ativos|(engine esconde `[data-step]` pendente)|
|`mode-scroll`|leitura corrida|cores do rótulo/borda por slide|
|`overview`|grade de slides|anel de seleção, se quiser|
|`theme-dark`|tema escuro global|**a paleta escura é sua**: redefina tokens sob `body.theme-dark`|
|`led`|telão de LED|esconda texto pequeno, aumente títulos|
|`on-dark` / `on-cover`|slide ativo é `.dark` / `.cover`|chrome sobre fundo escuro / capa|
|`editing`|modo edição ligado (edit.js)|—|
|`data-owner` (atributo)|dono do slide ativo|tintura por apresentador|

`theme-dark` e `led` sem regras no theme simplesmente não mudam nada — são
opt-in visuais.

## Persistência (localStorage)

|chave|conteúdo|
|-|-|
|`deck:<id>:slide`|último slide visitado (retomada)|
|`deck:theme` / `deck:led`|preferências globais de tema/LED|
|`deck-bus:<id>:state` / `:cmd`|último estado/comando do canal (fallback file://)|
|`deck:<id>:edits` / `:edits-fp`|edições locais + fingerprint (edit.js)|

Tudo em try/catch: sem localStorage, o deck funciona sem retomada.

## Protocolo deck ↔ presenter

Uma implementação só: `Deck.bus(id, papel)` dentro do `engine.js` — o
presenter carrega o `engine.js` (página sem `.slide` = modo biblioteca) e usa o
mesmo bus. Canal duplo: `BroadcastChannel('deck-bus:<id>')` **e** localStorage
(evento `storage`), porque BroadcastChannel não conecta em `file://`. Cada
mensagem leva `_t` (timestamp) e `_r` (nonce); o receptor descarta `_r`
repetido (janela de 50) — a mesma mensagem chegando pelos dois canais é
processada uma vez.

- Deck → presenter: `{type:'slide', index, total, deck, file, note, min, label,
  owner, next:{note,min,label,owner}, plannedBefore, plannedTotal}` a cada troca.
- Presenter → deck: `{type:'cmd', cmd:'next'|'prev'|'go'|'sync', index?}`.
- Quadros `?still=1` não abrem canal — é o que impede as miniaturas do
  presenter de sequestrarem o deck. Invariante: só o deck vivo transmite.
- O presenter abre com `?deck=<arquivo>` (e `&id=` se o deck tiver
  `data-deck-id` próprio); ao abrir, lê o último estado persistido e emite
  `cmd:'sync'`.

## API pública (window.Deck)

|membro|uso|
|-|-|
|`Deck.version`|versão do motor|
|`Deck.id`|deck-id resolvido|
|`Deck.bus(id, 'deck'\|'presenter')`|o barramento de sync (presenter usa)|
|`Deck.go(i)` / `Deck.next()` / `Deck.prev()`|navegação programática|

## Eventos (para estender sem tocar no motor)

- `slideChanged` → `{detail:{index}}` dispara após cada troca confirmada.
- Dispare `requestSlide` → `{detail:{index}}` para pular programaticamente.

## Robustez que o motor garante (você não precisa tratar)

- **Aba em segundo plano**: a troca de slide confirma o estado lógico antes de
  animar; watchdogs assentam o visual se a animação não completar. Voltar para
  a aba (`visibilitychange`/`pageshow`) força o estado final. Um deck aberto
  junto do presenter nunca trava nem fica invisível.
- **HTML sem `.active`** (ex.: export da edição): o motor normaliza para
  exatamente um slide ativo.
- **`data-owner`** herda para frente automaticamente.
