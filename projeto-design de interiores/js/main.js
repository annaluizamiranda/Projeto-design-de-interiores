/* =========================================================
   CAFÉ — Nova forma de vender
   Full Page Scroll + navegação + animações
   Vanilla JS · sem dependências
   ========================================================= */
(function () {
  'use strict';

  /* ---------- referências ---------- */
  const deck = document.getElementById('deck');
  const slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  const TOTAL = slides.length;

  const progressFill = document.getElementById('progressFill');
  const counterNow = document.getElementById('counterNow');
  const counterTotal = document.getElementById('counterTotal');
  const pageNum = document.getElementById('pageNum');
  const pageLabel = document.getElementById('pageLabel');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const dots = Array.prototype.slice.call(document.querySelectorAll('.dots a'));
  const menuEl = document.getElementById('menu');
  const menuBtn = document.getElementById('menuBtn');
  const menuClose = document.getElementById('menuClose');
  const menuLinks = Array.prototype.slice.call(document.querySelectorAll('.menu__list a'));
  const gotoLinks = Array.prototype.slice.call(document.querySelectorAll('[data-goto]'));

  if (!deck || !TOTAL) return;

  /* ---------- estado ---------- */
  let current = 0;
  let locked = true;          // bloqueado durante transição / pré-carregamento
  let menuOpen = false;
  let started = false;
  let lastFocused = null;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  const DURATION = () => (reduceMotion.matches ? 30 : 950);
  const pad = (n) => (n < 10 ? '0' + n : String(n));

  /* =========================================================
     ALTURA DO CONTEÚDO
     Se a seção não cabe na tela, alinha ao topo para que nada
     fique cortado (o centralizador escondia o início).
     ========================================================= */
  function fitSlides() {
    slides.forEach((s) => {
      const inner = s.querySelector('.slide__inner');
      if (!inner) return;
      const overflow = inner.scrollHeight - inner.clientHeight > 2;
      const had = inner.classList.contains('is-overflow');
      inner.classList.toggle('is-overflow', overflow);
      if (overflow && !had) inner.scrollTop = 0;
    });
  }

  let fitTimer = 0;
  function scheduleFit() {
    window.clearTimeout(fitTimer);
    fitTimer = window.setTimeout(fitSlides, 80);
  }

  /* =========================================================
     NAVEGAÇÃO
     ========================================================= */
  function setActiveClasses(index, direction) {
    const incoming = slides[index];
    const outgoing = slides[current];

    // cada seção começa do topo ao ser acessada
    const inInner = incoming.querySelector('.slide__inner');
    if (inInner) inInner.scrollTop = 0;

    // estado inicial da entrada (sem transição)
    incoming.classList.add('is-priming');
    incoming.classList.add(direction > 0 ? 'slide--enter-b' : 'slide--enter-t');
    if (outgoing && outgoing !== incoming) {
      outgoing.classList.add('is-leaving', direction > 0 ? 'slide--leave-up' : 'slide--leave-down');
    }

    // força reflow para aplicar o estado inicial
    void incoming.offsetWidth;

    // libera a transição
    incoming.classList.remove('is-priming');
    incoming.classList.add('is-active');

    if (outgoing && outgoing !== incoming) {
      outgoing.classList.remove(direction > 0 ? 'slide--enter-t' : 'slide--enter-b');
    }
  }

  function cleanup(direction) {
    slides.forEach((s, i) => {
      if (i === current) {
        s.classList.remove('slide--enter-b', 'slide--enter-t', 'is-priming');
        return;
      }
      if (s.classList.contains('is-active') || s.classList.contains('is-leaving')) {
        s.classList.add('is-priming');
        void s.offsetWidth;
        s.classList.remove(
          'is-active', 'is-leaving', 'is-priming',
          'slide--enter-b', 'slide--enter-t',
          'slide--leave-up', 'slide--leave-down'
        );
      }
    });
  }

  function syncUI() {
    const label = slides[current].getAttribute('data-label') || '';

    document.body.classList.toggle('at-cover', current === 0);

    if (progressFill) progressFill.style.transform = 'scaleX(' + ((current + 1) / TOTAL) + ')';
    if (counterNow) counterNow.textContent = pad(current + 1);
    if (counterTotal) counterTotal.textContent = pad(TOTAL);
    if (pageNum) pageNum.textContent = pad(current + 1);
    if (pageLabel) pageLabel.textContent = label;

    if (prevBtn) prevBtn.disabled = current === 0;
    if (nextBtn) nextBtn.disabled = current === TOTAL - 1;

    dots.forEach((d, i) => {
      const on = i === current;
      d.classList.toggle('is-current', on);
      if (on) d.setAttribute('aria-current', 'true');
      else d.removeAttribute('aria-current');
    });

    menuLinks.forEach((a, i) => a.classList.toggle('is-current', i === current));

    try {
      const hash = '#' + slides[current].id;
      if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
    } catch (err) { /* file:// pode bloquear replaceState */ }
  }

  function goTo(index, force) {
    index = Math.max(0, Math.min(TOTAL - 1, index));
    if (!started) return;
    if (index === current && !force) return;
    if (locked && !force) return;

    const direction = index >= current ? 1 : -1;
    locked = true;

    setActiveClasses(index, direction);
    current = index;
    syncUI();

    const wait = DURATION();
    window.setTimeout(() => {
      cleanup(direction);
      locked = false;
    }, wait);
  }

  const next = () => goTo(current + 1);
  const prev = () => goTo(current - 1);

  /* =========================================================
     SCROLL COM MOUSE / TRACKPAD
     ========================================================= */
  let wheelAccum = 0;
  let wheelResetTimer = 0;
  const WHEEL_THRESHOLD = 42;
  const WHEEL_TIMEOUT = 180;

  function activeInner() {
    return slides[current].querySelector('.slide__inner');
  }

  function canScrollNative(dir) {
    const inner = activeInner();
    if (!inner) return false;
    if (inner.scrollHeight - inner.clientHeight < 4) return false;
    if (dir > 0) {
      return inner.scrollTop + inner.clientHeight < inner.scrollHeight - 2;
    }
    return inner.scrollTop > 2;
  }

  function onWheel(e) {
    if (menuOpen || !started) return;

    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;        // linhas
    else if (e.deltaMode === 2) dy *= window.innerHeight; // páginas

    if (Math.abs(dy) < 1) return;

    const dir = dy > 0 ? 1 : -1;

    // deixa o conteúdo interno rolar naturalmente quando há overflow
    if (canScrollNative(dir)) return;

    e.preventDefault();
    if (locked) { wheelAccum = 0; return; }

    wheelAccum += dy;
    window.clearTimeout(wheelResetTimer);
    wheelResetTimer = window.setTimeout(() => { wheelAccum = 0; }, WHEEL_TIMEOUT);

    if (Math.abs(wheelAccum) >= WHEEL_THRESHOLD) {
      wheelAccum = 0;
      if (dir > 0) next(); else prev();
    }
  }

  window.addEventListener('wheel', onWheel, { passive: false });

  /* =========================================================
     TOQUE / GESTOS
     ========================================================= */
  let touchStartY = null;
  let touchStartX = null;
  let touchLockedAxis = null; // 'x' | 'y' | null
  const TOUCH_THRESHOLD = 56;

  function onTouchStart(e) {
    if (menuOpen || !started || e.touches.length !== 1) return;
    touchStartY = e.touches[0].clientY;
    touchStartX = e.touches[0].clientX;
    touchLockedAxis = null;
  }

  function onTouchMove(e) {
    if (touchStartY === null || menuOpen || locked) return;
    const t = e.touches[0];
    const dy = touchStartY - t.clientY;
    const dx = touchStartX - t.clientX;

    if (touchLockedAxis === null) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      touchLockedAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (touchLockedAxis === 'x') return;
    }
    if (touchLockedAxis !== 'y') return;

    const dir = dy > 0 ? 1 : -1;
    if (canScrollNative(dir)) return; // deixa o mobile rolar o conteúdo

    if (e.cancelable) e.preventDefault();
  }

  function onTouchEnd(e) {
    if (touchStartY === null) return;
    const t = e.changedTouches[0];
    const dy = touchStartY - t.clientY;
    const axis = touchLockedAxis;

    touchStartY = touchStartX = null;
    touchLockedAxis = null;

    if (axis !== 'y' || menuOpen || locked) return;
    if (Math.abs(dy) < TOUCH_THRESHOLD) return;
    if (canScrollNative(dy > 0 ? 1 : -1)) return;

    if (dy > 0) next(); else prev();
  }

  const passiveFalse = { passive: false };
  window.addEventListener('touchstart', onTouchStart, passiveFalse);
  window.addEventListener('touchmove', onTouchMove, passiveFalse);
  window.addEventListener('touchend', onTouchEnd, passiveFalse);
  window.addEventListener('touchcancel', onTouchStart, passiveFalse);

  /* =========================================================
     TECLADO
     ========================================================= */
  function isTypingTarget(el) {
    if (!el) return false;
    const tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }

  function onKey(e) {
    if (e.key === 'Escape' && menuOpen) { closeMenu(); return; }
    if (menuOpen || !started) return;
    if (isTypingTarget(e.target)) return;

    switch (e.key) {
      case 'ArrowDown':
      case 'PageDown':
        e.preventDefault(); next(); break;
      case 'ArrowUp':
      case 'PageUp':
        e.preventDefault(); prev(); break;
      case 'Home':
        e.preventDefault(); goTo(0); break;
      case 'End':
        e.preventDefault(); goTo(TOTAL - 1); break;
      case ' ':
      case 'Spacebar': {
        // espaço navega, mas não rouba a ativação de botões/link focados
        const tag = (e.target && e.target.tagName || '').toLowerCase();
        if (tag === 'button' || tag === 'a') return;
        e.preventDefault();
        if (e.shiftKey) prev(); else next();
        break;
      }
    }
  }

  window.addEventListener('keydown', onKey);

  /* =========================================================
     BOTÕES, PONTOS E MENU
     ========================================================= */
  if (prevBtn) prevBtn.addEventListener('click', prev);
  if (nextBtn) nextBtn.addEventListener('click', next);

  gotoLinks.forEach((el) => {
    el.addEventListener('click', (e) => {
      const raw = el.getAttribute('data-goto');
      if (raw === null) return;
      e.preventDefault();
      const idx = parseInt(raw, 10);
      if (isNaN(idx)) return;
      if (menuOpen) closeMenu();
      // navegação direta pode pular páginas por escolha do usuário
      locked = false;
      goTo(idx, true);
    });
  });

  function openMenu() {
    if (menuOpen) return;
    menuOpen = true;
    lastFocused = document.activeElement;
    menuEl.classList.add('is-open');
    menuEl.setAttribute('aria-hidden', 'false');
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open');
    const first = menuLinks[current] || menuLinks[0];
    if (first) first.focus();
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    menuEl.classList.remove('is-open');
    menuEl.setAttribute('aria-hidden', 'true');
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    // devolve o foco ao botão (o último foco pode estar num link oculto)
    if (menuBtn && menuBtn.focus) menuBtn.focus();
    else if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  if (menuBtn) menuBtn.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
  if (menuClose) menuClose.addEventListener('click', closeMenu);

  if (menuEl) {
    menuEl.addEventListener('click', (e) => { if (e.target === menuEl) closeMenu(); });
    // mantém o foco dentro do menu enquanto aberto
    menuEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !menuOpen) return;
      const focusables = menuEl.querySelectorAll('button, a[href]');
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* =========================================================
     PARALLAX DISCRETO (desktop)
     ========================================================= */
  let parallaxRAF = 0;
  let parallaxX = 0;
  let parallaxY = 0;

  function applyParallax() {
    parallaxRAF = 0;
    const s = slides[current];
    if (!s) return;
    s.style.setProperty('--px', parallaxX.toFixed(1) + 'px');
    s.style.setProperty('--py', parallaxY.toFixed(1) + 'px');
  }

  function onPointerMove(e) {
    if (!started || menuOpen || reduceMotion.matches || !finePointer.matches) return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    parallaxX = nx * -9;
    parallaxY = ny * -7;
    if (!parallaxRAF) parallaxRAF = window.requestAnimationFrame(applyParallax);
  }

  window.addEventListener('mousemove', onPointerMove, { passive: true });

  /* =========================================================
     LINKS INTERNOS (#secao) vindos do hash inicial
     ========================================================= */
  function indexFromHash() {
    const id = (window.location.hash || '').replace(/^#/, '');
    if (!id) return -1;
    for (let i = 0; i < TOTAL; i++) if (slides[i].id === id) return i;
    return -1;
  }

  window.addEventListener('hashchange', () => {
    const i = indexFromHash();
    if (i >= 0 && i !== current) { locked = false; goTo(i, true); }
  });

  /* =========================================================
     PRÉ-CARREGAMENTO + INÍCIO
     ========================================================= */
  function start() {
    if (started) return;
    started = true;

    const fromHash = indexFromHash();
    current = fromHash >= 0 ? fromHash : 0;

    // prepara a primeira página com a mesma animação de entrada
    const first = slides[current];
    first.classList.add('is-priming', 'slide--enter-b');
    void first.offsetWidth;
    first.classList.remove('is-priming');
    first.classList.add('is-active');
    first.classList.remove('slide--enter-b');

    syncUI();
    locked = false;

    // o navegador pode restaurar a rolagem interna ao recarregar
    slides.forEach((s) => {
      const inner = s.querySelector('.slide__inner');
      if (inner) inner.scrollTop = 0;
    });

    fitSlides();

    // revela o site
    window.requestAnimationFrame(() => {
      document.body.classList.add('is-loaded');
    });
  }

  function boot() {
    // pequena espera para as animações do preloader ganharem espaço
    window.setTimeout(start, reduceMotion.matches ? 0 : 60);
  }

  if (document.readyState === 'complete') boot();
  else window.addEventListener('load', boot);

  // segurança: nunca deixa o preloader preso
  window.setTimeout(start, 4000);

  /* =========================================================
     REAJUSTE EM REDIMENSIONAMENTO / CARREGAMENTO DE IMAGENS
     ========================================================= */
  window.addEventListener('resize', scheduleFit);
  window.addEventListener('orientationchange', scheduleFit);

  document.addEventListener('loading', (e) => {
    if (e.target && e.target.tagName === 'IMG') scheduleFit();
  }, true);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleFit);
  }

  /* =========================================================
     VISIBILIDADE DA ABA (pausa transições prolongadas)
     ========================================================= */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wheelAccum = 0; }
  });

})();
