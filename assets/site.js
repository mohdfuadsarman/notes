/* Shared page behaviour: theme toggle, midsem countdown, open answers when printing. */
(function () {
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  if (saved) root.dataset.theme = saved;
  else if (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) root.dataset.theme = 'dark';

  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }

  ready(function () {
    var btn = document.querySelector('.theme-btn');
    function label() { if (btn) btn.textContent = root.dataset.theme === 'dark' ? '☀︎ Light' : '☾ Dark'; }
    label();
    if (btn) btn.addEventListener('click', function () {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
      label();
    });

    // <div class="countdown" data-when="2026-12-16T21:00:00+08:00">
    Array.prototype.forEach.call(document.querySelectorAll('[data-when]'), function (el) {
      var when = new Date(el.dataset.when), big = el.querySelector('.big'), small = el.querySelector('.small');
      function tick() {
        var ms = when - new Date();
        if (ms <= 0) { big.textContent = '✔'; small.textContent = 'Exam time has passed. Good luck with the results!'; return; }
        var d = Math.floor(ms / 864e5), hrs = Math.floor(ms / 36e5) % 24;
        big.textContent = d > 0 ? d + 'd ' + hrs + 'h' : hrs + 'h ' + Math.floor(ms / 6e4) % 60 + 'm';
      }
      tick(); setInterval(tick, 60000);
    });

    // highlight current topic pill
    var here = location.pathname.split('/').pop() || 'index.html';
    Array.prototype.forEach.call(document.querySelectorAll('.topics a'), function (a) {
      if (a.getAttribute('href') === here) a.classList.add('on');
    });
  });

  // When printing, open every "show answer" box.
  window.addEventListener('beforeprint', function () {
    Array.prototype.forEach.call(document.querySelectorAll('details'), function (d) { d.dataset.wasOpen = d.open; d.open = true; });
  });
  window.addEventListener('afterprint', function () {
    Array.prototype.forEach.call(document.querySelectorAll('details'), function (d) { d.open = d.dataset.wasOpen === 'true'; });
  });
})();
