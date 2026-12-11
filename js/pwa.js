/* Installable app + offline support. Kept separate from the generator code on purpose. */
(function () {
  'use strict';

  var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  var deferred = null;

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        document.documentElement.dataset.sw = 'registered';
        return navigator.serviceWorker.ready.then(function () { document.documentElement.dataset.sw = 'ready'; return reg; });
      }).catch(function () { document.documentElement.dataset.sw = 'failed'; });
    });
  }

  // Header button, shown only when installing is possible
  var header = document.querySelector('.header-inner');
  if (!header || isStandalone) return;
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'install-app';
  btn.className = 'btn small install-btn hidden';
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg> Install app';
  header.appendChild(btn);

  var tip = document.createElement('div');
  tip.className = 'install-tip hidden';
  tip.id = 'install-tip';
  tip.setAttribute('role', 'dialog');
  tip.setAttribute('aria-label', 'How to install');
  header.appendChild(tip);

  function show(el, on) { el.classList.toggle('hidden', !on); }

  // Chrome, Edge, Android: native install prompt
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    show(btn, true);
  });
  window.addEventListener('appinstalled', function () {
    deferred = null;
    show(btn, false);
    show(tip, false);
  });

  // Safari (iPhone, iPad, Mac) has no prompt; show how to add it manually
  var ua = navigator.userAgent;
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isSafari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR/.test(ua);
  if (isSafari) {
    tip.innerHTML = isIOS
      ? '<b>Install FreeQR</b><br>Tap the <b>Share</b> button, then <b>Add to Home Screen</b>. It works offline after that.'
      : '<b>Install FreeQR</b><br>In the menu bar choose <b>File &gt; Add to Dock</b>. It works offline after that.';
    show(btn, true);
  }

  btn.addEventListener('click', function () {
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.finally(function () { deferred = null; show(btn, false); });
    } else {
      show(tip, tip.classList.contains('hidden'));
    }
  });
  document.addEventListener('click', function (e) {
    if (!tip.contains(e.target) && e.target !== btn && !btn.contains(e.target)) show(tip, false);
  });
})();
