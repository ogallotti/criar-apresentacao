# criar-apresentacao

Uma skill de agente que cria **apresentações HTML completas** — deck navegável,
janela de apresentador com notas e cronômetro, revelação passo a passo,
overview, exportação em PDF e modo edição — **sem nenhuma dependência
externa**. O resultado abre em qualquer lugar: servidor, pendrive ou duplo
clique no arquivo (`file://`), até offline.

O agente conversa com você para definir o que faltar (objetivo, conteúdo,
cores, fontes, tom…), monta o deck com a **sua** identidade visual e verifica o
resultado antes de entregar.

## Instalação — cole isto no seu agente

Copie o bloco abaixo e cole no seu agente de IA (Claude Code, Codex, Cursor,
ou qualquer agente que leia arquivos e execute comandos):

```text
Instale a skill de criação de apresentações deste repositório:
https://github.com/ogallotti/criar-apresentacao

1. Baixe o conteúdo do repositório (git clone, ou o zip de
   https://github.com/ogallotti/criar-apresentacao/archive/refs/heads/main.zip).
2. Se o seu ambiente tem sistema de skills (ex.: Claude Code): copie todo o
   conteúdo para ~/.claude/skills/criar-apresentacao/ — crie a pasta e
   substitua a versão anterior se existir.
3. Se o seu ambiente NÃO tem sistema de skills: guarde a pasta do repositório
   junto ao projeto e trate o SKILL.md dela como instrução permanente — sempre
   que eu pedir uma apresentação, slides ou deck, siga o processo do SKILL.md
   (briefing → scaffold com assets/ → theme → conteúdo → notas → verificação),
   consultando os arquivos de references/ quando o SKILL.md indicar.
4. Ao terminar, liste os arquivos instalados e me diga com que frase eu invoco
   a skill.
```

Para **atualizar** no futuro, cole o mesmo prompt de novo — a instalação
substitui a versão anterior.

## Como usar

Depois de instalada, peça ao agente em linguagem natural:

> Cria uma apresentação sobre [tema] para [público/ocasião].

O agente então:

1. **Faz o briefing** — pergunta só o que a conversa ainda não respondeu:
   objetivo, conteúdo-fonte, cores/fontes/logo, tom, idioma, onde será exibida,
   recursos desejados. Se você der um site ou material de referência, ele
   extrai a identidade de lá em vez de perguntar.
2. **Monta o deck** — copia o motor (verbatim, nunca reescrito), escreve um
   `theme.css` com a sua identidade e transforma o conteúdo em slides.
3. **Verifica** — roda um smoke test headless (`verify.mjs`) e confere
   overview, PDF e presenter antes de entregar.

## O que o deck entregue faz

|recurso|como|
|-|-|
|Navegação|clique, teclado, roda do mouse, swipe, sumário lateral clicável|
|Apresentador|tecla `P`: notas de palco, slide atual + próximo, cronômetro com atraso real × planejado|
|Revelação|`.anim` entra em cascata; `data-step` aparece clique a clique|
|Overview|tecla `O`: grade de todos os slides|
|PDF|`Ctrl/Cmd+P`: uma página por slide, com fundos|
|Edição ao vivo|tecla `E`: corrige texto na tela e exporta HTML limpo|
|Modo leitura|tecla `C`: slides empilhados para leitura corrida|
|Tema escuro / telão LED|teclas `D` / `L` (opt-in no theme)|
|Offline / `file://`|zero CDN; sync do apresentador tem fallback via localStorage|

Zero build, zero framework, zero dependência de JavaScript externo — as
animações usam a Web Animations API nativa do navegador.

## Estrutura

|caminho|o que é|
|-|-|
|`SKILL.md`|o processo que o agente segue (briefing → entrega)|
|`assets/`|o motor: `engine.js`, `engine.css`, `edit.js`, `presenter.html`, template de deck, theme de exemplo e `verify.mjs`|
|`references/`|o contrato do motor, o guia de autoria de slides e o guia de theming|

O princípio de arquitetura: **engine** (mecânica neutra, copiada verbatim) ×
**theme** (um único CSS com toda a identidade) × **conteúdo** (HTML semântico
dos slides). Rebrand = trocar um arquivo. A interface completa do motor está
escrita em [`references/engine-contract.md`](references/engine-contract.md).

## Requisitos

- Nenhum para **apresentar** (qualquer navegador moderno).
- Para o passo de verificação automática: Node 21+ e Google Chrome — opcional;
  sem eles, o agente entrega com checagem visual.

## Licença

[MIT](LICENSE). Use, adapte e compartilhe à vontade.
