/* =========================================================
   Design de Interiores — Campanha de Marketing
   Navegação por scroll de página inteira (full page scroll)
   ========================================================= */
(function () {
  'use strict';

  document.documentElement.classList.remove('no-js');

  var body = document.body;
  var deck = document.getElementById('deck');
  var slides = Array.prototype.slice.call(deck.querySelectorAll('.slide'));
  var TOTAL = slides.length;

  var LABELS = [
    'Capa',
    'Introdução',
    'Objetivos',
    'Desenvolvimento',
    'Ferramentas e conhecimentos',
    'Resultados e conclusão'
  ];
  var IDS = slides.map(function (s) { return s.id; });

  var currentNum = document.getElementById('currentNum');
  var currentTitle = document.getElementById('currentTitle');
  var progressBar = document.getElementById('progressBar');
  var prevBtn = document.getElementById('prevBtn');
  var nextBtn = document.getElementById('nextBtn');
  var hint = document.getElementById('hint');
  var menu = document.getElementById('menu');
  var menuBtn = document.getElementById('menuBtn');
  var loader = document.getElementById('loader');
  var loaderFill = document.getElementById('loaderFill');

  var dots = Array.prototype.slice.call(document.querySelectorAll('.dots__dot'));
  var menuItems = Array.prototype.slice.call(document.querySelectorAll('.menu__list button'));

  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  function duration() { return mqReduce.matches ? 60 : 850; }
  function lockExtra() { return mqReduce.matches ? 0 : 320; }

  var index = 0;
  var locked = true;        /* bloqueio durante transição e carregamento */
  var lockTimer = null;
  var menuOpen = false;
  var hintHidden = false;

  /* -------------------------------------------------------
     Transição entre telas
     ------------------------------------------------------- */
  function activate(slide, dir) {
    slide.classList.remove('from-bottom', 'from-top', 'is-leaving', 'is-leaving-up', 'is-leaving-down');
    slide.classList.add(dir > 0 ? 'from-bottom' : 'from-top');
    /* força reflow para aplicar o estado inicial sem transição */
    void slide.offsetWidth;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        slide.classList.remove('from-bottom', 'from-top');
        slide.classList.add('is-active');
      });
    });
  }

  function deactivate(slide, dir) {
    slide.classList.remove('is-active');
    slide.classList.add('is-leaving', dir > 0 ? 'is-leaving-up' : 'is-leaving-down');
  }

  function cleanup(slide) {
    slide.classList.remove('is-leaving', 'is-leaving-up', 'is-leaving-down', 'from-bottom', 'from-top');
  }

  function updateChrome() {
    var n = index + 1;
    currentNum.textContent = (n < 10 ? '0' : '') + n;
    currentTitle.textContent = LABELS[index];
    progressBar.style.transform = 'scaleX(' + (n / TOTAL) + ')';

    dots.forEach(function (d, i) {
      var on = i === index;
      d.classList.toggle('is-active', on);
      if (on) { d.setAttribute('aria-current', 'true'); } else { d.removeAttribute('aria-current'); }
    });
    menuItems.forEach(function (b, i) {
      b.classList.toggle('is-current', i === index);
    });

    prevBtn.disabled = index === 0;
    nextBtn.disabled = index === TOTAL - 1;

    body.setAttribute('data-slide', String(index));
    body.classList.toggle('theme-light', index === 2);

    try {
      history.replaceState(null, '', '#' + IDS[index]);
    } catch (err) { /* file:// pode bloquear */ }

    if (index > 0) hideHint();
  }

  function hideHint() {
    if (hintHidden) return;
    hintHidden = true;
    hint.classList.add('is-hidden');
  }

  function goTo(target) {
    target = Math.max(0, Math.min(TOTAL - 1, target));
    if (locked || target === index) return;

    var from = index;
    var dir = target > from ? 1 : -1;
    locked = true;
    index = target;

    deactivate(slides[from], dir);
    activate(slides[target], dir);
    updateChrome();

    clearTimeout(lockTimer);
    lockTimer = setTimeout(function () {
      cleanup(slides[from]);
      locked = false;
    }, duration() + lockExtra());
  }

  function step(delta) { goTo(index + delta); }

  /* -------------------------------------------------------
     Rolagem: mouse, trackpad e touchpad
     ------------------------------------------------------- */
  function findScroller(target, dy) {
    var el = target && target.nodeType === 1 ? target : null;
    while (el && el !== deck) {
      if (el.scrollHeight > el.clientHeight + 1) {
        var oy = getComputedStyle(el).overflowY;
        if (oy === 'auto' || oy === 'scroll') {
          var canDown = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
          var canUp = el.scrollTop > 0;
          if ((dy > 0 && canDown) || (dy < 0 && canUp)) return el;
        }
      }
      el = el.parentElement;
    }
    return null;
  }

  var wheelAcc = 0;
  var wheelReset = null;

  deck.addEventListener('wheel', function (e) {
    if (menuOpen || e.ctrlKey) return;

    var dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    else if (e.deltaMode === 2) dy *= window.innerHeight;
    if (!dy) return;

    /* deixa o conteúdo interno rolar quando possível */
    if (findScroller(e.target, dy)) return;

    e.preventDefault();
    if (locked) return;

    wheelAcc += dy;
    clearTimeout(wheelReset);
    wheelReset = setTimeout(function () { wheelAcc = 0; }, 240);

    if (Math.abs(wheelAcc) >= 55) {
      step(wheelAcc > 0 ? 1 : -1);
      wheelAcc = 0;
    }
  }, { passive: false });

  /* -------------------------------------------------------
     Toque (celulares e tablets)
     ------------------------------------------------------- */
  var touch = { x: 0, y: 0, active: false, target: null };

  deck.addEventListener('touchstart', function (e) {
    if (menuOpen || e.touches.length !== 1) { touch.active = false; return; }
    touch.active = true;
    touch.x = e.touches[0].clientX;
    touch.y = e.touches[0].clientY;
    touch.target = e.target;
  }, { passive: true });

  deck.addEventListener('touchend', function (e) {
    if (!touch.active) return;
    touch.active = false;
    if (menuOpen || locked) return;

    var t = e.changedTouches[0];
    var dx = touch.x - t.clientX;
    var dy = touch.y - t.clientY;

    if (Math.abs(dy) < 55 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
    if (findScroller(touch.target, dy)) return;

    step(dy > 0 ? 1 : -1);
  }, { passive: true });

  /* -------------------------------------------------------
     Teclado
     ------------------------------------------------------- */
  window.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;

    if (menuOpen) {
      if (e.key === 'Escape') { e.preventDefault(); toggleMenu(false); }
      return;
    }

    var tag = e.target && e.target.tagName;
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (typing) return;

    switch (e.key) {
      case 'ArrowDown':
      case 'PageDown':
        e.preventDefault(); step(1); break;
      case 'ArrowUp':
      case 'PageUp':
        e.preventDefault(); step(-1); break;
      case ' ':
        if (tag === 'BUTTON' || tag === 'A') return; /* deixa o botão ser acionado */
        e.preventDefault(); step(e.shiftKey ? -1 : 1); break;
      case 'Home':
        e.preventDefault(); goTo(0); break;
      case 'End':
        e.preventDefault(); goTo(TOTAL - 1); break;
      case 'Escape':
        if (hint && !hintHidden) hideHint(); break;
      default:
        if (/^[1-6]$/.test(e.key)) { e.preventDefault(); goTo(parseInt(e.key, 10) - 1); }
    }
  });

  /* -------------------------------------------------------
     Menu
     ------------------------------------------------------- */
  function toggleMenu(force) {
    var open = typeof force === 'boolean' ? force : !menuOpen;
    if (open === menuOpen) return;
    menuOpen = open;
    body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Fechar menu de navegação' : 'Abrir menu de navegação');
    menu.setAttribute('aria-hidden', String(!open));

    if (open) {
      setTimeout(function () {
        var el = menuItems[index] || menuItems[0];
        if (el) el.focus();
      }, 420);
    } else {
      menuBtn.focus();
    }
  }

  menuBtn.addEventListener('click', function () { toggleMenu(); });

  menu.addEventListener('click', function (e) {
    if (e.target === menu.querySelector('.menu__bg')) toggleMenu(false);
  });

  /* -------------------------------------------------------
     Clique em qualquer elemento com data-goto
     ------------------------------------------------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-goto]') : null;
    if (!el) return;
    var target = parseInt(el.getAttribute('data-goto'), 10);
    if (isNaN(target)) return;
    if (menuOpen) toggleMenu(false);
    goTo(target);
  });

  prevBtn.addEventListener('click', function () { step(-1); });
  nextBtn.addEventListener('click', function () { step(1); });

  /* -------------------------------------------------------
     Deep link por hash (#secao)
     ------------------------------------------------------- */
  function indexFromHash() {
    var id = (location.hash || '').replace(/^#/, '');
    var i = IDS.indexOf(id);
    return i;
  }

  window.addEventListener('hashchange', function () {
    var i = indexFromHash();
    if (i >= 0 && i !== index) goTo(i);
  });

  /* -------------------------------------------------------
     Carregamento inicial
     ------------------------------------------------------- */
  function boot() {
    var done = false;
    var minTime = new Promise(function (res) { setTimeout(res, 1500); });
    var fontsReady = (document.fonts && document.fonts.ready)
      ? document.fonts.ready.catch(function () {})
      : Promise.resolve();
    var imgReady = new Promise(function (res) {
      var img = document.querySelector('.cover__photo img');
      if (!img || img.complete) { res(); return; }
      img.addEventListener('load', res, { once: true });
      img.addEventListener('error', res, { once: true });
    });

    var progress = 0;
    var tick = setInterval(function () {
      progress = Math.min(progress + 8 + Math.random() * 16, 92);
      loaderFill.style.transform = 'scaleX(' + (progress / 100) + ')';
    }, 170);

    Promise.all([minTime, fontsReady, imgReady]).then(function () {
      if (done) return;
      done = true;
      clearInterval(tick);
      loaderFill.style.transform = 'scaleX(1)';

      setTimeout(function () {
        loader.classList.add('is-done');

        /* entrada da capa */
        var first = slides[0];
        first.classList.remove('is-active');
        activate(first, 1);

        updateChrome();
        locked = false;

        /* deep link inicial */
        var start = indexFromHash();
        if (start > 0) goTo(start);
      }, 420);
    });

    /* falhou por algum motivo? libera mesmo assim */
    setTimeout(function () {
      if (done) return;
      done = true;
      clearInterval(tick);
      loader.classList.add('is-done');
      updateChrome();
      locked = false;
    }, 6000);
  }

  updateChrome();
  boot();

  /* atualiza duração se a preferência de movimento mudar */
  if (mqReduce.addEventListener) {
    mqReduce.addEventListener('change', function () { /* lido sob demanda */ });
  }
})();
