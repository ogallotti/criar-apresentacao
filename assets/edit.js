/* ============================================================
   Modo de edição WYSIWYG — opcional e neutro de marca.
   Inclua este arquivo depois do deck.js para habilitar. Tecla "E"
   liga/desliga. Ligado: textos viram contenteditable; passar o
   mouse num bloco mostra "×" para apagar; a barra oferece
   concluir / exportar / reset e "apagar slide". As edições
   persistem no localStorage; exportar baixa um HTML standalone.

   O que é editável/apagável vem de um conjunto genérico de tags
   + data-attributes — nenhum nome de classe de projeto:
   texto extra editável → [data-edit] · bloco extra apagável → [data-block].
   Um fingerprint do deck "de fábrica" descarta edições locais
   antigas quando o arquivo HTML muda.
   ============================================================ */
(function () {
  'use strict';
  const deck = document.getElementById('deck');
  if (!deck) return;

  const SLUG = (location.pathname.split('/').pop() || 'index.html').replace(/\.html?$/, '') || 'index';
  const DECK_ID = document.body.getAttribute('data-deck-id') || SLUG;
  const KEY = 'deck:' + DECK_ID + ':edits';
  const KEYFP = 'deck:' + DECK_ID + ':edits-fp';

  // o motor grava opacity/transform inline ao animar; limpa para uma edição
  // salva não vencer o reveal e piscar
  const ANIM_PROPS = ['opacity', 'transform', 'visibility', 'will-change'];
  const stripAnimStyles = (root) => {
    root.querySelectorAll('[style]').forEach((el) => {
      ANIM_PROPS.forEach((p) => el.style.removeProperty(p));
      if (el.getAttribute('style') === '') el.removeAttribute('style');
    });
  };

  // fingerprint do deck como veio no arquivo (capturado ANTES de restaurar)
  const baseFP = deck.querySelectorAll('.slide').length + ':' + deck.innerHTML.length;

  const SEL = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,td,th,.lead,.body,.kicker,[data-edit]';
  const DELSEL = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,figure,figcaption,.card,[data-block]';

  let editing = false, currentDel = null;

  /* ---- restaura edições locais (antes do motor iniciar) ---- */
  let hasLocal = false;
  try {
    const saved = localStorage.getItem(KEY);
    const savedFP = localStorage.getItem(KEYFP);
    if (saved && savedFP === baseFP) {
      deck.innerHTML = saved;
      stripAnimStyles(deck);
      deck.querySelectorAll('.slide.active').forEach((s) => s.classList.remove('active'));
      const first = deck.querySelector('.slide');
      if (first) first.classList.add('active');
      hasLocal = true;
    } else if (saved) {
      // o arquivo mudou desde a última edição local → descarta o cache obsoleto
      localStorage.removeItem(KEY);
      localStorage.removeItem(KEYFP);
    }
  } catch (e) {}

  const setEditable = (on) => {
    deck.querySelectorAll(SEL).forEach((el) => {
      if (el.closest('aside.notes')) return;
      if (on) el.setAttribute('contenteditable', 'true');
      else el.removeAttribute('contenteditable');
    });
  };

  const sanitizedHTML = () => {
    const c = deck.cloneNode(true);
    c.querySelectorAll('.slide').forEach((sl) => sl.classList.remove('active'));
    stripAnimStyles(c);
    c.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
    return c.innerHTML.trim();
  };

  const save = () => {
    try {
      localStorage.setItem(KEY, sanitizedHTML());
      localStorage.setItem(KEYFP, baseFP);
      hasLocal = true;
      updateChip();
    } catch (e) {}
  };

  const toggle = () => {
    editing = !editing;
    document.body.classList.toggle('editing', editing);
    setEditable(editing);
    if (!editing) { save(); delEl.style.display = 'none'; currentDel = null; }
  };

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'e' && e.key !== 'E') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (editing && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    e.preventDefault();
    toggle();
  });

  const exportFile = () => {
    save();
    // exporta o documento inteiro: o arquivo baixado é standalone
    const doc = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
    const clean = doc
      .replace(/ contenteditable="true"/g, '')
      .replace(/ class="([^"]*)\bediting\b([^"]*)"/, ' class="$1$2"');
    const blob = new Blob([clean], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = SLUG + '-editado.html';
    document.body.appendChild(a); a.click(); a.remove();
  };

  const reset = () => {
    if (confirm('Descartar TODAS as edições locais e voltar ao original?')) {
      localStorage.removeItem(KEY);
      localStorage.removeItem(KEYFP);
      location.reload();
    }
  };

  /* ---- barra de UI ---- */
  const bar = document.createElement('div');
  bar.id = 'edit-bar';
  const btn = document.createElement('button');
  btn.className = 'edit-btn on'; btn.type = 'button'; btn.textContent = '✓ concluir';
  const exp = document.createElement('button');
  exp.className = 'edit-btn ghost'; exp.type = 'button'; exp.textContent = 'exportar';
  const rst = document.createElement('button');
  rst.className = 'edit-btn ghost'; rst.type = 'button';
  rst.title = 'Descartar edições locais'; rst.textContent = '↺';
  const chip = document.createElement('span');
  chip.className = 'chip';
  bar.append(btn, exp, rst, chip);
  const updateChip = () => { chip.textContent = hasLocal ? 'edições locais' : ''; };

  btn.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
  exp.addEventListener('click', (e) => { e.stopPropagation(); exportFile(); });
  rst.addEventListener('click', (e) => { e.stopPropagation(); reset(); });
  deck.addEventListener('input', () => {
    if (!editing) return;
    clearTimeout(window.__deckSave);
    window.__deckSave = setTimeout(save, 700);
  });

  /* ---- apagar elemento / apagar slide ---- */
  const delEl = document.createElement('button');
  delEl.id = 'del-el'; delEl.type = 'button'; delEl.textContent = '×'; delEl.title = 'Apagar este elemento';
  const delSlide = document.createElement('button');
  delSlide.id = 'del-slide'; delSlide.type = 'button'; delSlide.textContent = 'apagar slide';

  deck.addEventListener('mousemove', (e) => {
    if (!editing) return;
    if (e.target.closest('#del-el')) return;
    const t = e.target.closest(DELSEL);
    if (t && deck.contains(t) && !t.closest('aside.notes')) {
      currentDel = t;
      const r = t.getBoundingClientRect();
      delEl.style.display = 'flex';
      delEl.style.top = (r.top - 10) + 'px';
      delEl.style.left = (r.right - 10) + 'px';
    } else { delEl.style.display = 'none'; currentDel = null; }
  });
  delEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (currentDel) { currentDel.remove(); currentDel = null; delEl.style.display = 'none'; save(); }
  });
  delSlide.addEventListener('click', (e) => {
    e.stopPropagation();
    const act = deck.querySelector('.slide.active');
    if (act && confirm('Apagar este slide inteiro? (o ↺ reverte tudo)')) {
      act.remove(); save(); location.reload();
    }
  });

  window.addEventListener('load', () => {
    document.body.appendChild(bar);
    document.body.appendChild(delEl);
    document.body.appendChild(delSlide);
    updateChip();
  });
})();
