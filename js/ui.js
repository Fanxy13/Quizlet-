/* ==========================================================================
   ui.js - Grundgerüst: Navigation, Router, wiederverwendbare Bausteine
   ========================================================================== */
window.App = window.App || {};

(function (App) {
  'use strict';

  var u = App.util;
  var el = u.el;

  var viewHost = null;
  var railHost = null;
  var routes = {};
  var currentKeyHandler = null;
  var currentCleanup = null;

  /* ---------- Theme ---------- */

  function applyTheme() {
    var theme = App.store.settings().theme;
    document.documentElement.dataset.theme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f6f7fb' : '#0a092d');
    // Symbol und Beschriftung des Schalters in der Leiste nachziehen - sonst
    // zeigte sie nach einem Wechsel in den Einstellungen das falsche Symbol.
    renderRail();
  }

  function toggleTheme() {
    var button = railHost && railHost.contains(document.activeElement) && document.activeElement;
    var hadFocus = !!(button && button.dataset && button.dataset.action === 'theme');
    App.store.updateSettings({ theme: App.store.settings().theme === 'light' ? 'dark' : 'light' });
    applyTheme();
    // Die Leiste wird neu gebaut; der Fokus soll beim Schalter bleiben
    if (hadFocus) {
      var fresh = railHost.querySelector('[data-action="theme"]');
      if (fresh) fresh.focus();
    }
  }

  /* ---------- Navigation ---------- */

  var NAV = [
    { icon: 'home', route: '#/', title: 'Start' },
    { icon: 'plus', route: '#/new', title: 'Karten hinzufügen' },
    { icon: 'library', route: '#/library', title: 'Meine Sets' },
    { icon: 'settings', route: '#/settings', title: 'Einstellungen' }
  ];

  function renderRail() {
    if (!railHost) return;
    u.clear(railHost);
    var hash = location.hash || '#/';

    railHost.appendChild(el('a', { class: 'rail__logo', href: '#/', title: 'QuizFree' }, [u.icon('logo')]));

    var nav = el('nav', { class: 'rail__nav' });
    NAV.forEach(function (item) {
      var active = hash === item.route || (item.route !== '#/' && hash.indexOf(item.route) === 0);
      nav.appendChild(el('a', {
        class: 'rail__link' + (active ? ' is-active' : ''),
        href: item.route,
        title: item.title,
        'aria-label': item.title
      }, [u.icon(item.icon), el('span', { class: 'rail__label', text: item.title })]));
    });
    railHost.appendChild(nav);

    var theme = App.store.settings().theme;
    var links = (App.LINKS || {});
    railHost.appendChild(el('div', { class: 'rail__bottom' }, [
      el('a', {
        class: 'rail__link',
        href: links.profile || 'https://github.com/',
        target: '_blank',
        rel: 'noopener noreferrer',
        title: 'GitHub-Profil',
        'aria-label': 'GitHub-Profil'
      }, [u.icon('github')]),
      el('button', {
        class: 'rail__link',
        type: 'button',
        title: theme === 'light' ? 'Dunkel' : 'Hell',
        'aria-label': 'Design wechseln',
        dataset: { action: 'theme' },
        onclick: toggleTheme
      }, [u.icon(theme === 'light' ? 'moon' : 'sun')])
    ]));
  }

  /* ---------- Bausteine ---------- */

  function topbar(options) {
    var bar = el('header', { class: 'topbar' });
    if (options.back) {
      bar.appendChild(el('a', { class: 'iconbtn', href: options.back, title: 'Zurück', 'aria-label': 'Zurück' }, [u.icon('arrow-left')]));
    }
    var titles = el('div', { class: 'topbar__titles' }, [
      // title: Bei langen Namen steht der volle Text im Tooltip
      el('h1', { class: 'topbar__title', text: options.title || '', title: options.title || null })
    ]);
    if (options.subtitle) titles.appendChild(el('p', { class: 'topbar__subtitle', text: options.subtitle }));
    bar.appendChild(titles);
    if (options.actions && options.actions.length) {
      bar.appendChild(el('div', { class: 'topbar__actions' }, options.actions));
    }
    return bar;
  }

  /** Fortschrittsring als SVG. */
  function ring(percent, size, label) {
    size = size || 56;
    var radius = (size - 8) / 2;
    var circumference = 2 * Math.PI * radius;
    var offset = circumference * (1 - Math.max(0, Math.min(100, percent)) / 100);
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ring');
    svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    var track = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    track.setAttribute('class', 'ring__track');
    track.setAttribute('cx', size / 2); track.setAttribute('cy', size / 2); track.setAttribute('r', radius);
    var value = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    value.setAttribute('class', 'ring__value');
    value.setAttribute('cx', size / 2); value.setAttribute('cy', size / 2); value.setAttribute('r', radius);
    value.setAttribute('stroke-dasharray', circumference);
    value.setAttribute('stroke-dashoffset', offset);
    value.setAttribute('transform', 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')');
    var text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('class', 'ring__text');
    text.setAttribute('x', size / 2); text.setAttribute('y', size / 2);
    text.setAttribute('text-anchor', 'middle'); text.setAttribute('dominant-baseline', 'central');
    var caption = String(label !== undefined ? label : percent + '%');
    text.textContent = caption;
    // Lange Beschriftungen ("100%" im kleinen Ring) schrumpfen, bis sie in den
    // Ring passen - die Schriftgröße selbst steht im CSS (--fit).
    var em = 0.64 * caption.length + 0.1;
    text.style.setProperty('--fit', Math.floor(((size - 12) * 0.82 / em) * 10) / 10 + 'px');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', caption);
    svg.appendChild(track); svg.appendChild(value); svg.appendChild(text);
    return svg;
  }

  function bar(value, max) {
    var percent = max ? Math.round((value / max) * 100) : 0;
    return el('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': percent }, [
      el('div', { class: 'bar__fill', style: 'width:' + percent + '%' })
    ]);
  }

  function empty(iconName, text, action) {
    return el('div', { class: 'empty' }, [
      el('div', { class: 'empty__icon' }, [u.icon(iconName)]),
      el('p', { class: 'empty__text', text: text }),
      action || null
    ]);
  }

  /* ---------- Overlay / Dialog ---------- */

  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  var modalCount = 0;

  /** Offene (nicht gerade ausblendende) Dialoge, der oberste zuletzt. */
  function openModals() { return u.qsa('.modal:not(.modal--out)'); }

  function modal(options) {
    options = options || {};
    var titleId = 'modal-title-' + (++modalCount);
    var opener = document.activeElement;
    var closed = false;
    var backdrop = el('div', { class: 'modal' });

    function onKey(event) {
      // Der Dialog wurde beim Seitenwechsel entfernt: Zuhörer aufräumen
      if (!backdrop.isConnected) { document.removeEventListener('keydown', onKey, true); return; }
      var stack = openModals();
      if (stack[stack.length - 1] !== backdrop) return; // nur der oberste reagiert
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      // Fokus bleibt im Dialog
      var items = u.qsa(FOCUSABLE, box).filter(function (node) { return node.offsetParent !== null; });
      if (!items.length) { event.preventDefault(); return; }
      var first = items[0];
      var last = items[items.length - 1];
      var inside = box.contains(document.activeElement);
      if (event.shiftKey && (!inside || document.activeElement === first)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (!inside || document.activeElement === last)) { event.preventDefault(); first.focus(); }
    }

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      backdrop.classList.add('modal--out');
      setTimeout(function () { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); }, 160);
      // Fokus dorthin zurück, wo der Dialog geöffnet wurde
      if (opener && opener !== document.body && typeof opener.focus === 'function' && document.contains(opener)) {
        try { opener.focus(); } catch (error) { /* egal */ }
      }
      if (typeof options.onClose === 'function') options.onClose();
    }

    var box = el('div', {
      class: 'modal__box', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId
    }, [
      el('div', { class: 'modal__head' }, [
        options.icon ? el('div', { class: 'modal__icon' }, [u.icon(options.icon)]) : null,
        el('h2', { class: 'modal__title', id: titleId, text: options.title || '' }),
        el('button', { class: 'iconbtn', type: 'button', title: 'Schließen', 'aria-label': 'Schließen', onclick: close }, [u.icon('x')])
      ]),
      options.body ? el('div', { class: 'modal__body' }, options.body) : null,
      options.actions ? el('div', { class: 'modal__actions' }, options.actions) : null
    ]);
    backdrop.appendChild(box);
    backdrop.addEventListener('click', function (event) { if (event.target === backdrop) close(); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(backdrop);

    // Startfokus auf eine Schaltfläche, nie in ein Textfeld: auf dem Handy würde sonst
    // sofort die Tastatur aufgehen. Erst die Fußzeile (bei Rückfragen "Abbrechen" - die
    // sichere Wahl), dann der Inhalt (Menüpunkte), zuletzt das Schließen-Kreuz.
    // Dialoge, die ein Feld wollen, fokussieren es selbst.
    var start = u.qs('.modal__actions button, .modal__actions a[href]', box)
      || u.qs('.modal__body button, .modal__body a[href]', box)
      || u.qs('.modal__head button', box);
    if (start) start.focus({ preventScroll: true });

    return { close: close, node: box };
  }

  function confirm(message, iconName) {
    return new Promise(function (resolve) {
      var answered = false;
      function answer(value) {
        if (answered) return;
        answered = true;
        resolve(value);
      }
      var dialog = modal({
        title: message,
        icon: iconName || 'alert',
        // Escape, Kreuz und Klick daneben zählen als "Nein"
        onClose: function () { answer(false); },
        actions: [
          el('button', { class: 'btn', type: 'button', text: 'Abbrechen', onclick: function () { dialog.close(); } }),
          el('button', { class: 'btn btn--danger', type: 'button', onclick: function () { answer(true); dialog.close(); } }, [u.icon('check'), el('span', { text: 'Ja' })])
        ]
      });
    });
  }

  /* ---------- Tastatur ---------- */

  /**
   * Seitenweite Tastenkürzel. Jeder Eintrag ist eine Funktion oder
   * { run, always, passive, command }:
   *  - always:  auch beim Tippen in einem Feld auslösen (z. B. Enter)
   *  - passive: Standardverhalten des Browsers nicht unterdrücken
   *  - command: nur mit Strg/Cmd (z. B. Strg+S); ohne Flag lösen Kürzel nie
   *             zusammen mit Strg/Cmd/Alt aus (Strg+R, Alt+Pfeil usw. bleiben dem Browser)
   * Gibt run false zurück, bleibt das Standardverhalten erhalten.
   */
  function keys(map) {
    if (currentKeyHandler) document.removeEventListener('keydown', currentKeyHandler);
    currentKeyHandler = function (event) {
      // Solange ein Dialog offen ist, gehören die Tasten ihm
      if (openModals().length) return;
      var target = event.target;
      var typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      var key = event.key;
      if (!key) return;
      var handler = map[key] || map[key.toLowerCase()];
      if (!handler) return;
      var modified = event.ctrlKey || event.metaKey;
      if (handler.command ? !modified : (modified || event.altKey)) return;
      if (typing && !handler.always) return;
      var result = handler.run ? handler.run(event) : handler(event);
      if (result !== false && !handler.passive) event.preventDefault();
    };
    document.addEventListener('keydown', currentKeyHandler);
  }

  /* ---------- Router ---------- */

  /** decodeURIComponent, das bei kaputten Prozentzeichen nicht wirft. */
  function safeDecode(value) {
    try { return decodeURIComponent(value); } catch (error) { return value; }
  }

  function parseHash() {
    var hash = (location.hash || '#/').slice(1);
    var parts = hash.split('?');
    var path = parts[0].replace(/^\/+|\/+$/g, '');
    var query = {};
    (parts[1] || '').split('&').forEach(function (pair) {
      if (!pair) return;
      var kv = pair.split('=');
      query[safeDecode(kv[0])] = safeDecode((kv[1] || '').replace(/\+/g, ' '));
    });
    return { segments: path ? path.split('/') : [], query: query };
  }

  function register(name, handler) { routes[name] = handler; }

  function go(hash) { location.hash = hash; }

  function render() {
    if (currentCleanup) { try { currentCleanup(); } catch (error) { /* egal */ } currentCleanup = null; }
    if (currentKeyHandler) { document.removeEventListener('keydown', currentKeyHandler); currentKeyHandler = null; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();

    // Offene Dialoge gehören zur verlassenen Seite
    u.qsa('.modal').forEach(function (node) {
      if (node.parentNode) node.parentNode.removeChild(node);
    });

    var route = parseHash();
    var name = route.segments[0] || 'home';
    var handler = routes[name] || routes.notfound;

    u.clear(viewHost);
    viewHost.scrollTop = 0;
    window.scrollTo(0, 0);
    var cleanup = handler(viewHost, route.segments.slice(1), route.query);
    if (typeof cleanup === 'function') currentCleanup = cleanup;
    renderRail();
  }

  function start() {
    viewHost = document.getElementById('view');
    railHost = document.getElementById('rail');
    applyTheme();
    window.addEventListener('hashchange', render);
    render();
  }

  App.ui = {
    start: start, register: register, go: go, render: render,
    topbar: topbar, ring: ring, bar: bar, empty: empty,
    modal: modal, confirm: confirm, keys: keys,
    applyTheme: applyTheme, toggleTheme: toggleTheme
  };
})(window.App);
