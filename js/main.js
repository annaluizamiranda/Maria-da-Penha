/* =========================================================
   LEI MARIA DA PENHA — navegação full page scroll
   Vanilla JS · sem bibliotecas externas
   ========================================================= */
(function () {
  'use strict';

  /* ---------- referências ---------- */
  var deck       = document.getElementById('deck');
  var sections   = Array.prototype.slice.call(document.querySelectorAll('.section'));
  var dotsWrap   = document.getElementById('dots');
  var menu       = document.getElementById('menu');
  var menuBtn    = document.getElementById('menuBtn');
  var menuList   = document.getElementById('menuList');
  var prevBtn    = document.getElementById('prevBtn');
  var nextBtn    = document.getElementById('nextBtn');
  var pageNum    = document.getElementById('pageNum');
  var pageTotal  = document.getElementById('pageTotal');
  var progressBar= document.getElementById('progressBar');
  var sectionLbl = document.getElementById('sectionLabel');
  var live       = document.getElementById('live');
  var loader     = document.getElementById('loader');
  var loaderBar  = document.getElementById('loaderBar');
  var loaderPct  = document.getElementById('loaderPct');

  var TOTAL   = sections.length;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LOCK     = reduced ? 320 : 960;   // bloqueio durante a transição
  var WHEEL_AT = 46;                    // sensibilidade do scroll
  var TOUCH_AT = 60;                    // sensibilidade do toque

  var current   = 0;
  var animating = false;
  var menuOpen  = false;

  /* =========================================================
     INDICADORES E MENU (construídos pelo JS)
     ========================================================= */
  sections.forEach(function (sec, i) {
    var label = sec.dataset.label || ('Página ' + (i + 1));

    // ponto lateral
    var d = document.createElement('button');
    d.type = 'button';
    d.setAttribute('aria-label', 'Ir para: ' + label);
    d.setAttribute('data-label', label);
    d.innerHTML = '<i></i>';
    d.addEventListener('click', function () { goTo(i); });
    dotsWrap.appendChild(d);

    // item do menu
    var li = document.createElement('li');
    var b  = document.createElement('button');
    b.type = 'button';
    b.innerHTML =
      '<span class="idx">' + pad(i + 1) + '</span>' +
      '<span class="lbl">' + label + '</span>' +
      '<span class="arrow" aria-hidden="true">→</span>';
    b.addEventListener('click', function () {
      closeMenu();
      goTo(i);
    });
    li.appendChild(b);
    menuList.appendChild(li);
  });

  var dots = Array.prototype.slice.call(dotsWrap.children);
  var menuItems = Array.prototype.slice.call(menuList.querySelectorAll('button'));
  pageTotal.textContent = pad(TOTAL);

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* =========================================================
     NAVEGAÇÃO
     ========================================================= */
  function clamp(i) { return Math.max(0, Math.min(TOTAL - 1, i)); }

  function goTo(index, forcedDir) {
    index = clamp(index);
    if (animating || index === current) { if (index === current) syncUI(); return; }

    var from = sections[current];
    var to   = sections[index];
    var dir  = typeof forcedDir === 'number' ? forcedDir : (index > current ? 1 : -1);

    animating = true;

    // prepara a entrada
    to.classList.remove('exit-next', 'exit-prev');
    to.classList.add(dir > 0 ? 'pre-next' : 'pre-prev');
    void to.offsetWidth; // força reflow

    // envia a página atual para fora
    from.classList.remove('is-active');
    from.classList.add(dir > 0 ? 'exit-next' : 'exit-prev');

    // entra a nova página
    to.classList.remove('pre-next', 'pre-prev');
    to.classList.add('is-active');
    try { to.scrollTop = 0; } catch (e) {}

    current = index;
    syncUI();

    try { history.replaceState(null, '', '#' + to.id); } catch (e) {}

    window.setTimeout(function () {
      from.classList.remove('exit-next', 'exit-prev');
      animating = false;
    }, LOCK + 40);
  }

  function next() { goTo(current + 1, 1); }
  function prev() { goTo(current - 1, -1); }

  /* =========================================================
     SINCRONIZAÇÃO DE INTERFACE
     ========================================================= */
  function syncUI() {
    var i = current;
    var total = TOTAL;

    pageNum.textContent = pad(i + 1);
    progressBar.style.width = (((i + 1) / total) * 100) + '%';
    sectionLbl.textContent = sections[i].dataset.label || '';

    prevBtn.disabled = (i === 0);
    nextBtn.disabled = (i === total - 1);

    dots.forEach(function (d, k) {
      d.setAttribute('aria-current', k === i ? 'true' : 'false');
    });
    menuItems.forEach(function (b, k) {
      b.setAttribute('aria-current', k === i ? 'true' : 'false');
    });

    sections.forEach(function (s, k) {
      if (k === i) s.removeAttribute('aria-hidden');
      else s.setAttribute('aria-hidden', 'true');
    });

    document.body.classList.toggle('on-dark', sections[i].classList.contains('section--cover'));

    live.textContent = 'Página ' + (i + 1) + ' de ' + total + ': ' +
      (sections[i].dataset.label || '');
  }

  /* =========================================================
     SCROLL (MOUSE / TOUCHPAD)
     ========================================================= */
  var wheelAcc = 0, wheelTimer = null;

  function canScrollInside(el, dy) {
    if (el.scrollHeight <= el.clientHeight + 2) return false;
    var atTop = el.scrollTop <= 1;
    var atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
    if (dy > 0) return !atBottom;
    return !atTop;
  }

  function onWheel(e) {
    if (menuOpen) return;
    e.preventDefault();

    var dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    else if (e.deltaMode === 2) dy *= window.innerHeight;
    if (Math.abs(dy) < 1) return;

    if (animating) return;

    // permite rolagem interna quando o conteúdo não cabe na tela
    var sec = sections[current];
    if (canScrollInside(sec, dy)) { sec.scrollTop += dy; return; }

    wheelAcc += dy;
    if (wheelTimer) clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function () { wheelAcc = 0; }, 200);

    if (Math.abs(wheelAcc) >= WHEEL_AT) {
      var dir = wheelAcc > 0 ? 1 : -1;
      wheelAcc = 0;
      goTo(current + dir, dir);
    }
  }
  deck.addEventListener('wheel', onWheel, { passive: false });

  /* =========================================================
     TOQUE (CELULAR E TABLET)
     ========================================================= */
  var tStartY = 0, tStartX = 0, axis = null;

  function onTouchStart(e) {
    if (menuOpen) return;
    var t = e.touches[0];
    tStartY = t.clientY;
    tStartX = t.clientX;
    axis = null;
  }

  function onTouchMove(e) {
    if (menuOpen) { e.preventDefault(); return; }
    if (animating) { e.preventDefault(); return; }

    var t = e.touches[0];
    var dy = tStartY - t.clientY;
    var dx = tStartX - t.clientX;

    if (axis === null && (Math.abs(dy) > 8 || Math.abs(dx) > 8)) {
      axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
    }
    if (axis !== 'y') return;

    var sec = sections[current];
    if (canScrollInside(sec, dy)) return; // deixa a rolagem interna acontecer

    e.preventDefault(); // evita "puxar" a página enquanto decide
  }

  function onTouchEnd(e) {
    if (axis !== 'y' || animating || menuOpen) return;
    var t = e.changedTouches[0];
    var dy = tStartY - t.clientY;
    var dx = tStartX - t.clientX;
    if (Math.abs(dy) >= TOUCH_AT && Math.abs(dx) < 70) {
      goTo(current + (dy > 0 ? 1 : -1), dy > 0 ? 1 : -1);
    }
  }

  deck.addEventListener('touchstart', onTouchStart, { passive: true });
  deck.addEventListener('touchmove', onTouchMove, { passive: false });
  deck.addEventListener('touchend', onTouchEnd, { passive: true });

  /* =========================================================
     TECLADO
     ========================================================= */
  document.addEventListener('keydown', function (e) {
    var k = e.key;

    if (k === 'Escape' && menuOpen) { closeMenu(); return; }
    if (menuOpen) return;

    if (k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Spacebar') {
      if (k === ' ' && isTyping(e.target)) return;
      e.preventDefault(); next();
    } else if (k === 'ArrowUp' || k === 'PageUp') {
      e.preventDefault(); prev();
    } else if (k === 'Home') {
      e.preventDefault(); goTo(0, -1);
    } else if (k === 'End') {
      e.preventDefault(); goTo(TOTAL - 1, 1);
    }
  });

  function isTyping(el) {
    if (!el) return false;
    var tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }

  /* =========================================================
     BOTÕES, PONTOS E MENU
     ========================================================= */
  nextBtn.addEventListener('click', next);
  prevBtn.addEventListener('click', prev);

  document.querySelectorAll('[data-goto]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      goTo(parseInt(el.getAttribute('data-goto'), 10));
    });
  });

  function openMenu() {
    menuOpen = true;
    menu.classList.add('is-open');
    menu.setAttribute('aria-hidden', 'false');
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.setAttribute('aria-label', 'Fechar menu de navegação');
    var first = menuItems[current];
    if (first) setTimeout(function () { first.focus(); }, 420);
  }
  function closeMenu() {
    menuOpen = false;
    menu.classList.remove('is-open');
    menu.setAttribute('aria-hidden', 'true');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Abrir menu de navegação');
  }
  menuBtn.addEventListener('click', function () {
    menuOpen ? closeMenu() : openMenu();
  });

  /* =========================================================
     CARREGAMENTO INICIAL
     ========================================================= */
  function runLoader() {
    var t0 = Date.now();
    var pct = 0;
    var finished = false;
    var resourcesReady = false;

    var tick = setInterval(function () {
      if (pct >= 90) return;
      pct = Math.min(90, pct + Math.random() * 14 + 5);
      paint(pct);
    }, 130);

    function paint(v) {
      var v2 = Math.round(v);
      loaderBar.style.width = v2 + '%';
      loaderPct.textContent = v2;
    }

    function tryFinish() {
      if (finished) return;
      if (!resourcesReady) return;
      if (Date.now() - t0 < 900) { setTimeout(tryFinish, 120); return; }
      finished = true;
      clearInterval(tick);
      paint(100);
      setTimeout(function () {
        loader.classList.add('is-done');
        document.body.classList.remove('is-loading');
        syncUI();
      }, 420);
    }

    var loaded = false;
    window.addEventListener('load', function () { loaded = check(); }, { once: true });
    function check() { return loaded || (loaded = document.readyState === 'complete'); }

    function ready() {
      resourcesReady = true;
      tryFinish();
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(ready).catch(ready);
    } else { ready(); }

    // rede de segurança: nunca deixa a tela travada
    setTimeout(function () {
      resourcesReady = true;
      loaded = true;
      tryFinish();
      if (!finished) {
        finished = true;
        clearInterval(tick);
        paint(100);
        loader.classList.add('is-done');
        document.body.classList.remove('is-loading');
        syncUI();
      }
    }, 4500);

    if (document.readyState === 'complete') { loaded = true; tryFinish(); }
    // completa o preenchimento suavemente enquanto carrega
    var poll = setInterval(function () {
      if (finished) { clearInterval(poll); return; }
      if (loaded) { resourcesReady = true; tryFinish(); }
    }, 200);
  }

  /* =========================================================
     INICIALIZAÇÃO
     ========================================================= */
  function initFromHash() {
    var id = (location.hash || '').replace('#', '');
    if (!id) return;
    var idx = sections.findIndex(function (s) { return s.id === id; });
    if (idx < 0 || idx === 0) return;
    sections[0].classList.remove('is-active');
    sections[idx].classList.add('is-active');
    current = idx;
  }

  window.addEventListener('resize', function () { syncUI(); });

  window.addEventListener('hashchange', function () {
    var id = (location.hash || '').replace('#', '');
    var idx = sections.findIndex(function (s) { return s.id === id; });
    if (idx > -1 && idx !== current) goTo(idx);
  });

  initFromHash();
  syncUI();
  runLoader();
})();
