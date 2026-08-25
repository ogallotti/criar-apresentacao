# Theming — a identidade num arquivo só

O ponto do seam: o motor (`engine.js`, `engine.css`, `edit.js`,
`presenter.html`) é neutro e copiado verbatim; **toda** a identidade vive no
`theme.css`. Rebrand = editar um arquivo. Nunca cole a paleta de outro deck —
desenhe para a marca do briefing.

## A fronteira

|arquivo|papel|você edita?|
|-|-|-|
|`engine.js` / `edit.js`|mecânica|não|
|`engine.css`|posiciona o chrome, lê tokens|não|
|`presenter.html`|janela do apresentador|não (o CSS inline dele é neutro de propósito)|
|`theme.css`|tokens + componentes de conteúdo|**sim — este é o seu trabalho**|

## Passo 1 — tokens

O `engine.css` lê estes tokens do `:root`; defina no `theme.css`:

|token|controla|
|-|-|
|`--deck-bg` / `--deck-fg`|fundo da página / texto padrão|
|`--deck-accent`|marcador ativo do TOC, barra de progresso, foco, destaques|
|`--deck-muted`|chrome apagado (contador, hint, secundários)|
|`--deck-line`|fios, bordas, marcadores inativos|
|`--deck-elevated`|fundo de controles e tooltips|
|`--deck-danger`|ações de apagar na edição|
|`--deck-maxw` / `--deck-pad`|largura do conteúdo / respiro das bordas|
|`--deck-font` / `--deck-mono`|fonte base / mono do chrome|
|`--deck-ease`|easing das transições|

`--deck-bg` igual ao fundo real e `--deck-accent` na cor da marca já deixam o
chrome com cara de casa.

## Passo 2 — fontes

`<link>`/`@font-face` no `<head>` do deck; nomeie a família em `--deck-font`.
Para funcionar **offline/file:// de verdade**, baixe os woff2 para a pasta e
use `@font-face` local em vez de CDN — com CDN, o deck cai nos fallbacks do
sistema quando estiver sem rede (defina fallbacks dignos na stack).

## Passo 3 — componentes de conteúdo

O theme de exemplo estiliza `.mega/.title/.h2`, `.kicker`, `.lead/.body`,
`.card`, `.grid`, `.pill`, `.dark`. É vocabulário inicial, não contrato: mude
escala, pesos, raios, gradientes; crie componentes novos para layouts novos.

## Passo 4 — tintura por apresentador (opcional)

```css
body[data-owner='ana'] #progress { background: var(--marca-1); }
.sidebar-item[data-owner='ana']:not(.active)::before { background: var(--marca-1); }
```

## Passo 5 — variantes de exibição (todas opt-in)

- **`.slide.dark`** — momento full-bleed escuro; o motor liga `body.on-dark`
  para você adaptar o chrome (botões, hint) em cima do escuro.
- **`body.theme-dark`** — tema escuro do deck inteiro (tecla `D`). Redefina os
  tokens sob `body.theme-dark { --deck-bg:…; --deck-fg:…; }` e o que mais a
  paleta escura pedir. Sem regras, a tecla não muda nada.
- **`body.led`** — telão de LED (tecla `L`): esconda texto pequeno, aumente
  títulos. Ex.: `body.led .kicker{display:none}`.
- **`body.mode-scroll`** — leitura corrida: ajuste cores do rótulo por slide
  (`body.mode-scroll .slide::before`) se os defaults não servirem.

## O que evitar

- Cor hardcoded onde um token serve — rebrand deixa de ser um arquivo só.
- Copiar paleta/fonte/logo de outro projeto — cada briefing tem a sua.
- Estilo visual no HTML do deck além de um ajuste pontual (`max-width` de um
  parágrafo). Look recorrente pertence ao `theme.css`.

## Print e overview

Ambos vivem no `engine.css` e herdam seus tokens — normalmente zero trabalho.
Fundos por imagem/pseudo-elemento: confira no `Ctrl/Cmd+P` que sobrevivem à
impressão; sobrescreva num bloco `@media print` do theme só se precisar.

## Teste de sanidade

Troque `--deck-accent` por uma cor gritante e recarregue: marcador ativo do
TOC, barra de progresso e destaques devem mudar juntos. O que ficou na cor
antiga está hardcoded — aponte-o para um token.
