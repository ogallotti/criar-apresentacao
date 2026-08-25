# Escrevendo os slides

Como virar um outline em markup de slides. Conteúdo mora no HTML do deck; a
aparência mora no `theme.css`. Estrutura semântica aqui, estilo lá.

## Um slide = uma ideia

Um slide é um `<section class="slide">` com um único `.wrap`. Slides
centralizados adicionam `center` aos dois:

```html
<section class="slide center" data-sidebar-level="slide" data-sidebar-label="A virada">
  <div class="wrap center">
    <h2 class="mega anim">A frase que <span class="grad-text">fica.</span></h2>
    <p class="lead anim">Uma linha de apoio.</p>
  </div>
  <aside class="notes">O que você de fato vai falar aqui.</aside>
</section>
```

## Estruture o TOC enquanto escreve

`data-sidebar-level` faz o sumário lateral e o indicador lerem como outline:
- `module` — um grande bloco da talk (capa, cada abertura de seção, o fecho).
- `section` — subtema dentro de um módulo.
- `slide` — todo o resto (default; pode omitir).

Todo slide ganha um `data-sidebar-label` curto (2–4 palavras) — é o tooltip do
TOC e o texto do indicador.

## Cascata (`.anim`) × passos (`data-step`)

Dois mecanismos diferentes — escolha por intenção:

- **`.anim`** = entra junto com o slide, em cascata automática. Para ritmo
  visual: kicker → título → corpo → cards.
- **`data-step="n"`** = espera um clique. Para argumento construído por partes
  — bullet a bullet, revelação, punchline. Um elemento pode ter os dois
  (`class="anim" data-step="2"` anima ao ser revelado).

```html
<p class="kicker anim">…</p>
<h2 class="h2 anim">…</h2>
<div class="grid g3">
  <div class="card anim">sempre visível ao entrar</div>
  <div class="card" data-step="1">aparece no 1º clique</div>
  <div class="card accent" data-step="2">o punchline, no 2º</div>
</div>
```

Grupo que aparece de uma vez: marque o contêiner, não cada filho. Sem passos, a
alternativa é quebrar em vários slides — funciona, mas incha o deck e o TOC.

## Vários apresentadores / faixas

Marque trechos com `data-owner` (ex.: `ana`, `demo`). Herda para frente: defina
uma vez no começo do trecho. A tintura por dono (progresso, TOC, fundo) é
definida no `theme.css`.

## Notas de palco e tempo

`<aside class="notes">` como último filho: a *deixa* — a frase que abre sua
fala — não o script. Só aparece no presenter. Em eventos com horário, some
`data-min` por slide (aceita fração: `data-min="0.5"`): o presenter compara o
relógio real com o planejado e mostra o atraso acumulado. Cubra todos os
slides de um trecho cronometrado, ou o drift mente.

## Padrões de layout (convenções do theme de exemplo)

|padrão|markup|
|-|-|
|kicker|`<p class="kicker"><span class="dot"></span> Rótulo</p>`|
|escala de título|`.mega` (herói) · `.title` · `.h2`|
|corpo|`.lead` (ênfase) · `.body` (secundário)|
|destaque|`<span class="hl">…</span>` ou `.grad-text`|
|grade de cards|`<div class="grid g3">` + `.card` (e `.card.accent`)|
|pills|`<span class="pill">…</span>`|
|capa/fecho|`.wrap.center.stack`|
|full-bleed escuro|adicione `dark` ao `.slide`|

Precisa de um layout que não existe (timeline, comparação, mock de chat,
tabela)? Escreva HTML semântico novo no slide e estilize as classes novas no
`theme.css`. O motor não olha o que há dentro do slide.

## Densidade

Um título + no máximo um bloco de apoio por slide. Se precisa rolar, divida
(ou use `data-step`). O deck não tem rolagem vertical — tudo cabe num viewport.
Teste em 1280×720 (projetor comum) além da sua tela.

## Estilo inline: quase nunca

`style=""` no markup só para ajuste pontual de um elemento único (um
`max-width` de parágrafo). Look que se repete em 2+ lugares vira classe no
`theme.css` — estilo inline no conteúdo é onde a localidade morre.

## Edição posterior

Com `edit.js` incluído, qualquer pessoa aperta `E`, corrige texto na tela e
exporta um HTML limpo. Editável: tags de texto padrão + `[data-edit]`.
Apagável: blocos padrão + `[data-block]`. Marque elementos fora do padrão com
esses atributos ao escrever o slide.
