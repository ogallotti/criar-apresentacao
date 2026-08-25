/* ============================================================
   Motor de slides — deck.js  ·  v2
   Módulo profundo e neutro de marca: navegação (teclado, click,
   wheel, swipe, TOC), reveal por elemento, passos data-step,
   modo scroll, overview, tema escuro, modo LED, presenter sync.

   Zero dependências: animações via Web Animations API (nativa).
   Funciona em http(s) e file:// — canal duplo BroadcastChannel +
   localStorage cobre o file://, onde o BroadcastChannel não conecta.

   Contrato completo do que este arquivo lê do HTML:
   skill/references/engine-contract.md (única fonte da interface).
   ============================================================ */
(function () {
  'use strict';

  const params = new URLSearchParams(location.search);
  const FORCED = params.get('s');       // ?s=N → abre no slide N (miniaturas do presenter)
  const STILL = params.has('still');    // ?still=1 → quadro estático: sem animação, sem canal
  const EASE = 'cubic-bezier(.22,1,.36,1)';

  const DECK_FILE = location.pathname.split('/').pop() || 'index.html';
  const SLUG = DECK_FILE.replace(/\.html?$/, '') || 'index';
  const DECK_ID = (document.body && document.body.getAttribute('data-deck-id')) || SLUG;
  const PRESENTER = (document.body && document.body.getAttribute('data-presenter')) || 'presenter.html';
  const POS_KEY = 'deck:' + DECK_ID + ':slide';
  const THEME_KEY = 'deck:theme';
  const LED_KEY = 'deck:led';

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- barramento deck ↔ presenter (implementação única) ----------
     Canal duplo: BroadcastChannel + localStorage (evento "storage"). O segundo
     cobre deck e presenter abertos como arquivo (file://). A mesma mensagem
     pode chegar pelos dois — o nonce _r garante processar uma vez só. */
  const makeBus = (id, role, opts) => {
    const still = !!(opts && opts.still);
    const ch = 'deck-bus:' + id;
    const myKey = ch + (role === 'presenter' ? ':cmd' : ':state');
    const theirKey = ch + (role === 'presenter' ? ':state' : ':cmd');
    const bc = (!still && 'BroadcastChannel' in window) ? new BroadcastChannel(ch) : null;
    const seen = [];
    const fresh = (d) => {
      if (!d || !d._r) return true;
      if (seen.indexOf(d._r) !== -1) return false;
      seen.push(d._r); if (seen.length > 50) seen.shift();
      return true;
    };
    let handler = null;
    const accept = (d) => { if (d && fresh(d) && handler) handler(d); };
    if (bc) bc.onmessage = (e) => accept(e.data || null);
    if (!still) window.addEventListener('storage', (e) => {
      if (e.key !== theirKey || !e.newValue) return;
      try { accept(JSON.parse(e.newValue)); } catch (err) {}
    });
    return {
      post(msg) {
        if (still) return;
        const m = Object.assign({}, msg, { _t: Date.now(), _r: Math.random().toString(36).slice(2) });
        if (bc) bc.postMessage(m);
        store.set(myKey, JSON.stringify(m));
      },
      onMessage(fn) { handler = fn; },
      last() { try { return JSON.parse(store.get(theirKey) || 'null'); } catch (e) { return null; } }
    };
  };

  // Superfície pública mínima. O presenter carrega este arquivo só pelo bus().
  window.Deck = { version: '2.0.0', id: DECK_ID, bus: makeBus };

  // Página sem slides (ex.: presenter.html) usa o deck.js como biblioteca: para aqui.
  if (!document.querySelector('.slide')) return;

  const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- reveal por elemento (Web Animations API) ---------- */
  const animOn = () => document.body.classList.contains('js-anim');

  // Força o estado final do reveal do slide ativo. Rede de segurança para aba
  // em segundo plano, onde animações podem não completar — sem isso o slide
  // fica invisível, inclusive a capa ao abrir o deck.
  const forceShow = () => {
    const active = document.querySelector('.slide.active');
    if (!active) return;
    active.querySelectorAll('.anim, [data-step].step-on').forEach((el) => {
      el.getAnimations().forEach((a) => a.cancel());
      el.style.opacity = '1'; el.style.transform = 'none';
    });
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) forceShow(); });
  window.addEventListener('pageshow', forceShow);

  const animateIn = (el, delayMs) => {
    el.getAnimations().forEach((a) => a.cancel());
    el.style.opacity = '0'; el.style.transform = 'translateY(26px)';
    const a = el.animate(
      [{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 600, delay: delayMs, easing: EASE, fill: 'none' }
    );
    a.onfinish = () => { el.style.opacity = '1'; el.style.transform = 'none'; };
  };

  // Revela os .anim do slide em cascata; começa junto com a entrada do slide.
  let revealGuard = null;
  const revealItems = (slide, delay) => {
    if (!slide) return;
    const base = delay == null ? 180 : delay;
    const items = slide.querySelectorAll('.anim');
    if (!animOn()) { forceShow(); return; }
    if (!items.length) return;
    items.forEach((el, i) => animateIn(el, base + i * 80));
    clearTimeout(revealGuard);
    const total = base + 600 + 80 * items.length;
    revealGuard = setTimeout(forceShow, Math.max(1800, total + 500));
  };
  const revealActive = () => revealItems(document.querySelector('.slide.active'));

  /* ---------- passos (data-step): revelar sob demanda dentro do slide ---------- */
  const stepsOf = (slide) => {
    const els = Array.prototype.slice.call(slide.querySelectorAll('[data-step]'));
    return els.sort((a, b) => (parseFloat(a.dataset.step) || 0) - (parseFloat(b.dataset.step) || 0));
  };
  const prepareSteps = (slide, showAll) => {
    stepsOf(slide).forEach((el) => {
      el.getAnimations().forEach((a) => a.cancel());
      el.style.opacity = ''; el.style.transform = '';
      el.classList.toggle('step-on', !!showAll);
    });
  };
  // Mostra o próximo passo pendente; retorna false se não há mais passos.
  const stepForward = (slide) => {
    const pending = stepsOf(slide).filter((el) => !el.classList.contains('step-on'));
    if (!pending.length) return false;
    const el = pending[0];
    el.classList.add('step-on');
    if (animOn()) animateIn(el, 0);
    return true;
  };
  const stepBack = (slide) => {
    const shown = stepsOf(slide).filter((el) => el.classList.contains('step-on'));
    if (!shown.length) return false;
    const el = shown[shown.length - 1];
    el.classList.remove('step-on');
    el.getAnimations().forEach((a) => a.cancel());
    el.style.opacity = ''; el.style.transform = '';
    return true;
  };

  /* ---------- sumário lateral (TOC) ---------- */
  const initSidebar = () => {
    const slides = document.querySelectorAll('.slide');
    const sidebar = document.createElement('nav');
    sidebar.id = 'sidebar-nav';
    sidebar.setAttribute('aria-label', 'Sumário');
    document.body.appendChild(sidebar);

    const inner = document.createElement('div');
    inner.className = 'sidebar-inner';
    sidebar.appendChild(inner);

    slides.forEach((slide, index) => {
      const level = slide.getAttribute('data-sidebar-level') || 'slide';
      const label = slide.getAttribute('data-sidebar-label') || ('Slide ' + (index + 1));
      const item = document.createElement('div');
      item.className = 'sidebar-item';
      item.setAttribute('data-level', level);
      item.setAttribute('data-index', index);
      item.setAttribute('data-owner', slide.getAttribute('data-owner') || 'default');
      const tip = document.createElement('div');
      tip.className = 'sidebar-tooltip';
      tip.textContent = label;
      item.appendChild(tip);
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        document.dispatchEvent(new CustomEvent('requestSlide', { detail: { index } }));
      });
      inner.appendChild(item);
    });

    const ITEM_H = 22;
    const centerActive = (i) => {
      const items = inner.querySelectorAll('.sidebar-item');
      if (!items[i]) return;
      const translateY = sidebar.clientHeight / 2 - (i * ITEM_H + ITEM_H / 2);
      if (!sidebar.matches(':hover')) inner.style.transform = 'translateY(' + translateY + 'px)';
    };

    sidebar.addEventListener('mouseenter', () => {
      inner.style.transform = 'translateY(0)';
      const a = inner.querySelector('.sidebar-item.active');
      if (a) sidebar.scrollTop = Math.max(0, a.offsetTop - sidebar.clientHeight / 2 + a.clientHeight / 2);
    });
    sidebar.addEventListener('mouseleave', () => {
      sidebar.scrollTop = 0;
      const a = inner.querySelector('.sidebar-item.active');
      if (a) centerActive(parseInt(a.getAttribute('data-index'), 10));
    });

    document.addEventListener('slideChanged', (e) => {
      const i = e.detail.index;
      const items = inner.querySelectorAll('.sidebar-item');
      items.forEach((it) => it.classList.remove('active'));
      if (items[i]) items[i].classList.add('active');
      updateModuleIndicator(i);
      centerActive(i);
    });
  };

  /* ---------- indicador de módulo / seção ---------- */
  const isSection = (lvl) => lvl === 'lesson' || lvl === 'section';
  const updateModuleIndicator = (slideIndex) => {
    const slides = document.querySelectorAll('.slide');
    const current = slides[slideIndex];
    if (!current) return;
    let ind = document.getElementById('module-indicator');
    if (!ind) {
      ind = document.createElement('div');
      ind.id = 'module-indicator';
      ind.className = 'module-indicator';
      document.body.appendChild(ind);
    }
    let mod = '', sec = '';
    for (let i = slideIndex; i >= 0; i--) {
      const lvl = slides[i].getAttribute('data-sidebar-level');
      const lbl = slides[i].getAttribute('data-sidebar-label') || '';
      if (lvl === 'module' && !mod) mod = lbl;
      if (isSection(lvl) && !sec) sec = lbl;
      if (mod && sec) break;
    }
    if (current.getAttribute('data-sidebar-level') === 'module') sec = '';
    ind.innerHTML = '<div class="module-name">' + mod + '</div>' +
      (sec ? '<div class="lesson-name section-name">' + sec + '</div>' : '');
  };

  /* ---------- chrome autogerado (criado só se o HTML não trouxer) ---------- */
  const ensureChrome = () => {
    const ensure = (id, build) => {
      let el = document.getElementById(id);
      if (!el) { el = build(); el.id = id; document.body.appendChild(el); }
      return el;
    };
    ensure('progress', () => document.createElement('div'));
    ensure('ui', () => {
      const ui = document.createElement('div');
      ui.innerHTML = '<span class="counter"><span id="current-slide">1</span> / <span id="total-slides">1</span></span>' +
        '<button class="nav-btn" id="prev-btn" type="button" aria-label="Anterior">←</button>' +
        '<button class="nav-btn" id="next-btn" type="button" aria-label="Próximo">→</button>';
      return ui;
    });
    ensure('hint', () => {
      const h = document.createElement('div');
      h.textContent = '→ avance com clique, setas ou espaço';
      return h;
    });
  };

  /* ---------- slides ---------- */
  const initSlides = () => {
    const slides = document.querySelectorAll('.slide');
    const total = slides.length;
    if (!total) return;

    const isScroll = () => document.body.classList.contains('mode-scroll');
    if (params.get('mode') === 'scroll') document.body.classList.add('mode-scroll');
    slides.forEach((s, k) => { s.dataset.n = k + 1; });

    // Tema escuro global (?theme=dark|light ou tecla "d") — persiste entre decks.
    const themeParam = params.get('theme');
    if (themeParam === 'dark' || themeParam === 'light') store.set(THEME_KEY, themeParam);
    if (store.get(THEME_KEY) === 'dark') document.body.classList.add('theme-dark');
    const toggleTheme = () => {
      const dark = document.body.classList.toggle('theme-dark');
      store.set(THEME_KEY, dark ? 'dark' : 'light');
    };
    // Modo painel de LED (?led=1|0 ou tecla "l"): menos texto, títulos maiores.
    const ledParam = params.get('led');
    if (ledParam === '1' || ledParam === '0') store.set(LED_KEY, ledParam);
    if (store.get(LED_KEY) === '1') document.body.classList.add('led');
    const toggleLed = () => { const on = document.body.classList.toggle('led'); store.set(LED_KEY, on ? '1' : '0'); };

    if (!STILL && !REDUCED && !isScroll()) {
      document.body.classList.add('js-anim');
      document.body.classList.add('steps-live');
    }

    const bus = makeBus(DECK_ID, 'deck', { still: STILL });
    const meta = (i) => {
      const s = slides[i]; if (!s) return {};
      const aside = s.querySelector('aside.notes');
      return {
        note: (aside ? aside.innerHTML.trim() : '') || s.dataset.note || s.dataset.notes || '',
        min: parseFloat(s.dataset.min || '0') || 0,
        label: s.dataset.sidebarLabel || '',
        owner: s.dataset.owner || ''
      };
    };
    // minutos planejados acumulados até o slide i (exclusive) e total do deck
    const planned = (i) => { let a = 0; for (let k = 0; k < i && k < total; k++) a += meta(k).min; return a; };
    const plannedTotal = planned(total);
    const broadcast = () => {
      if (STILL) return;
      bus.post(Object.assign(
        { type: 'slide', index: current, total, deck: SLUG, file: DECK_FILE },
        meta(current),
        { next: meta(current + 1), plannedBefore: planned(current), plannedTotal }
      ));
    };

    let saved = FORCED !== null ? parseInt(FORCED, 10) : parseInt(store.get(POS_KEY) || '0', 10);
    if (isNaN(saved) || saved >= total || saved < 0) saved = 0;
    let current = saved;

    ensureChrome();
    const currentEl = document.getElementById('current-slide');
    const totalEl = document.getElementById('total-slides');
    const progress = document.getElementById('progress');
    const hint = document.getElementById('hint');
    if (totalEl) totalEl.textContent = total;
    const setProgress = () => {
      if (progress) progress.style.width = (total > 1 ? (current / (total - 1) * 100) : 100) + '%';
    };

    // Garante que SÓ o slide atual esteja ativo — mesmo se o HTML não trouxer
    // a classe (ex.: deck exportado do modo edição, que remove 'active').
    const settleVisual = () => {
      transitioning = false;
      if (transTimer) { clearTimeout(transTimer); transTimer = null; }
      slides.forEach((s, k) => {
        s.getAnimations().forEach((a) => a.cancel());
        if (k === current) {
          s.classList.add('active'); s.style.visibility = 'visible';
          s.style.opacity = '1'; s.style.transform = 'none';
        } else {
          s.classList.remove('active'); s.style.visibility = 'hidden'; s.style.opacity = '0';
        }
      });
    };
    let transitioning = false;
    let transTimer = null;

    if (!isScroll()) {
      settleVisual();
      // No estado inicial os passos ficam pendentes (aparecem sob demanda),
      // exceto em quadro estático, onde tudo deve estar visível.
      prepareSteps(slides[current], STILL || !document.body.classList.contains('steps-live'));
    } else {
      slides.forEach((s) => s.classList.remove('active'));
      slides[current].classList.add('active');
    }
    if (currentEl) currentEl.textContent = current + 1;

    // Confirma o estado lógico JÁ — a navegação nunca fica refém de callback
    // de animação (aba em segundo plano não trava o deck).
    const commit = () => {
      if (currentEl) currentEl.textContent = current + 1;
      store.set(POS_KEY, String(current));
      setProgress();
      document.dispatchEvent(new CustomEvent('slideChanged', { detail: { index: current } }));
      broadcast();
    };

    /* ---- modo corrido (leitura contínua, ?mode=scroll ou tecla "c") ---- */
    const markCurrent = (i) => {
      current = i;
      slides.forEach((s, k) => s.classList.toggle('active', k === i));
      commit();
    };
    let io = null;
    const watchScroll = () => {
      if (io || !('IntersectionObserver' in window)) return;
      io = new IntersectionObserver((entries) => {
        if (!isScroll()) return;
        let best = null;
        entries.forEach((en) => { if (en.isIntersecting && (!best || en.intersectionRatio > best.intersectionRatio)) best = en; });
        if (!best) return;
        const i = Array.prototype.indexOf.call(slides, best.target);
        if (i >= 0 && i !== current) markCurrent(i);
      }, { threshold: [.55] });
      slides.forEach((s) => io.observe(s));
    };
    const scrollToSlide = (i, smooth) => {
      if (i < 0 || i >= total) return;
      slides[i].scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' });
      markCurrent(i);
    };
    const setMode = (scroll) => {
      if (scroll === isScroll()) return;
      clearTimeout(revealGuard);
      if (transTimer) { clearTimeout(transTimer); transTimer = null; }
      transitioning = false;
      if (scroll) {
        document.body.classList.add('mode-scroll');
        document.body.classList.remove('js-anim');
        document.body.classList.remove('steps-live');
        slides.forEach((s) => {
          s.getAnimations().forEach((a) => a.cancel());
          s.style.visibility = ''; s.style.opacity = ''; s.style.transform = '';
          s.querySelectorAll('.anim, [data-step]').forEach((el) => {
            el.getAnimations().forEach((a) => a.cancel());
            el.style.opacity = ''; el.style.transform = '';
          });
        });
        const target = current;   // o observer pode marcar o slide 0 antes da rolagem
        requestAnimationFrame(() => { scrollToSlide(target, false); setTimeout(watchScroll, 300); });
      } else {
        document.body.classList.remove('mode-scroll');
        if (!STILL && !REDUCED) { document.body.classList.add('js-anim'); document.body.classList.add('steps-live'); }
        window.scrollTo(0, 0);
        settleVisual();
        prepareSteps(slides[current], true);
        revealActive();
        broadcast();
      }
      const u = new URL(location.href);
      if (scroll) u.searchParams.set('mode', 'scroll'); else u.searchParams.delete('mode');
      u.searchParams.set('s', current);
      history.replaceState(null, '', u);
    };
    if (isScroll()) { const target = current; setTimeout(() => { scrollToSlide(target, false); setTimeout(watchScroll, 300); }, 60); }

    /* ---- troca de slide ---- */
    const update = (ni, dir) => {
      if (isScroll()) { scrollToSlide(ni, true); return; }
      if (ni < 0 || ni >= total || ni === current) return;
      if (transitioning) settleVisual();   // interrompe transição pendente; nunca trava
      const out = slides[current], inc = slides[ni];
      if (hint) hint.style.opacity = '0';

      current = ni;
      inc.style.visibility = 'visible';
      inc.classList.add('active');
      // entrando para frente, os passos recomeçam ocultos; voltando, chegam completos
      prepareSteps(inc, dir !== 'next' || STILL || !document.body.classList.contains('steps-live'));
      commit();

      if (!animOn() || document.hidden) {
        settleVisual();
        forceShow();
        return;
      }

      transitioning = true;
      out.getAnimations().forEach((a) => a.cancel());
      out.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(' + (dir === 'next' ? -40 : 40) + 'px)' }],
        { duration: 420, easing: 'ease-in-out', fill: 'forwards' }
      );
      const enter = inc.animate(
        [{ opacity: 0, transform: 'translateY(' + (dir === 'next' ? 40 : -40) + 'px)' }, { opacity: 1, transform: 'none' }],
        { duration: 450, delay: 120, easing: 'ease-out', fill: 'both' }
      );
      enter.onfinish = settleVisual;
      revealItems(inc, 300);
      // rede de segurança: se a animação não completar (aba escondida no meio
      // do caminho), assenta o visual assim mesmo em vez de travar
      transTimer = setTimeout(() => { if (transitioning) { settleVisual(); forceShow(); } }, 1400);
    };

    const next = () => {
      if (!isScroll() && document.body.classList.contains('steps-live') && stepForward(slides[current])) return;
      update(current + 1, 'next');
    };
    const prev = () => {
      if (!isScroll() && document.body.classList.contains('steps-live') && stepBack(slides[current])) return;
      update(current - 1, 'prev');
    };
    const editing = () => document.body.classList.contains('editing');
    const overview = () => document.body.classList.contains('overview');

    /* ---- overview (tecla "o"): grade de todos os slides ---- */
    const toggleOverview = () => {
      if (editing() || isScroll()) return;
      const on = document.body.classList.toggle('overview');
      if (on) {
        const a = slides[current];
        if (a) setTimeout(() => a.scrollIntoView({ block: 'center', behavior: 'instant' }), 0);
      } else {
        settleVisual();
        forceShow();
      }
    };
    document.getElementById('deck')?.addEventListener('click', (e) => {
      if (!overview()) return;
      const s = e.target.closest('.slide');
      if (!s) return;
      e.stopPropagation();
      const idx = Array.prototype.indexOf.call(slides, s);
      document.body.classList.remove('overview');
      if (idx >= 0 && idx !== current) update(idx, idx > current ? 'next' : 'prev');
      else { settleVisual(); forceShow(); }
    });

    document.addEventListener('requestSlide', (e) => {
      const i = e.detail.index;
      if (i !== current) update(i, i > current ? 'next' : 'prev');
    });

    setProgress();
    setTimeout(() => {
      document.dispatchEvent(new CustomEvent('slideChanged', { detail: { index: current } }));
      if (!isScroll()) revealActive();
      broadcast();
    }, 120);

    /* ---- comandos vindos do presenter ---- */
    bus.onMessage((d) => {
      if (d.type !== 'cmd') return;
      if (d.cmd === 'next') next();
      else if (d.cmd === 'prev') prev();
      else if (d.cmd === 'go' && d.index !== current) update(d.index, d.index > current ? 'next' : 'prev');
      else if (d.cmd === 'sync') broadcast();
    });

    document.getElementById('next-btn')?.addEventListener('click', (e) => { e.stopPropagation(); next(); });
    document.getElementById('prev-btn')?.addEventListener('click', (e) => { e.stopPropagation(); prev(); });

    document.addEventListener('keydown', (e) => {
      if (editing()) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') return next();
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') return prev();
      if (e.key === ' ' && !isScroll()) { e.preventDefault(); return next(); }
      if (e.key === 'Home') return update(0, 'prev');
      if (e.key === 'End') return update(total - 1, 'next');
      if (e.key === 'Escape' && overview()) { document.body.classList.remove('overview'); settleVisual(); forceShow(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;   // Cmd+P imprime; não rouba atalhos
      const k = e.key.toLowerCase();
      if (k === 'p') window.open(PRESENTER + '?deck=' + encodeURIComponent(DECK_FILE) + '&id=' + encodeURIComponent(DECK_ID), '_blank');
      else if (k === 'o') toggleOverview();
      else if (k === 'c') setMode(!isScroll());
      else if (k === 'd') toggleTheme();
      else if (k === 'l') toggleLed();
    });

    let lastWheel = 0;
    window.addEventListener('wheel', (e) => {
      if (editing() || isScroll() || overview()) return;
      const now = Date.now(); if (now - lastWheel < 800) return;
      if (e.deltaY > 8) { next(); lastWheel = now; }
      else if (e.deltaY < -8) { prev(); lastWheel = now; }
    }, { passive: true });

    document.addEventListener('click', (e) => {
      if (isScroll() || overview()) return;
      if (editing() || e.target.closest('button') || e.target.closest('a') ||
          e.target.closest('#sidebar-nav') || e.target.closest('#edit-bar') ||
          window.getSelection().toString().length > 0) return;
      next();
    });
    document.addEventListener('contextmenu', (e) => {
      if (editing() || isScroll() || overview()) return;
      e.preventDefault();
      prev();
    });

    let tStart = 0;
    document.addEventListener('touchstart', (e) => { tStart = e.changedTouches[0].screenX; });
    document.addEventListener('touchend', (e) => {
      if (isScroll() || overview()) return;
      const dx = e.changedTouches[0].screenX - tStart;
      if (dx < -50) next();
      if (dx > 50) prev();
    });

    window.Deck.go = (i) => update(i, i > current ? 'next' : 'prev');
    window.Deck.next = next;
    window.Deck.prev = prev;
  };

  /* ---------- boot ---------- */
  window.addEventListener('load', () => {
    // propaga o dono do slide (data-owner herdado do último que define)
    let o = 'default';
    document.querySelectorAll('.slide').forEach((s) => { if (s.dataset.owner) o = s.dataset.owner; else s.dataset.owner = o; });
    document.addEventListener('slideChanged', (e) => {
      const s = document.querySelectorAll('.slide')[e.detail.index];
      document.body.dataset.owner = (s && s.dataset.owner) || 'default';
      document.body.classList.toggle('on-dark', !!(s && s.classList.contains('dark')));
      document.body.classList.toggle('on-cover', !!(s && s.classList.contains('cover')));
    });
    initSidebar();
    initSlides();
  });
})();
