/* bl-plugin: эталонная реализация обязательных компонентов (без зависимостей). */
(function () {
  const DUR = 280;
  /* Тост: всегда ОДИН. Новый вызов сразу заменяет предыдущий, сообщения не копятся в ряд. */
  let host, timer;
  window.blToast = function (text, ms) {
    if (!host) { host = document.createElement('div'); host.className = 'bl-toast-host'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    clearTimeout(timer);
    host.textContent = '';
    const el = document.createElement('div'); el.className = 'bl-toast'; el.textContent = text; host.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.setAttribute('data-open', '')));
    timer = setTimeout(() => { el.removeAttribute('data-open'); setTimeout(() => el.remove(), DUR); }, ms || 2200);
  };
  /* Выпадающие списки: data-open без hidden => плавное открытие и закрытие. */
  function setMenu(btn, open) {
    const m = document.getElementById(btn.getAttribute('aria-controls'));
    btn.setAttribute('aria-expanded', String(open));
    open ? m.setAttribute('data-open', '') : m.removeAttribute('data-open');
    m.toggleAttribute('inert', !open);
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-menu-toggle]');
    if (!e.target.closest('.dropdown-panel')) {
      document.querySelectorAll('[data-menu-toggle][aria-expanded="true"]').forEach(b => { if (b !== t) setMenu(b, false); });
    }
    const x = e.target.closest('[data-menu-close]');
    if (x) setMenu(document.querySelector('[data-menu-toggle][aria-controls="' + x.dataset.menuClose + '"]'), false);
    if (t) setMenu(t, t.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open-dialog]'); if (o) document.getElementById(o.dataset.openDialog).setAttribute('data-open', '');
    const c = e.target.closest('[data-close-dialog]'); if (c) c.closest('[data-dialog]').removeAttribute('data-open');
    if (e.target.matches('[data-dialog]')) e.target.removeAttribute('data-open');
    const cp = e.target.closest('[data-copy]'); if (cp) { const src = document.getElementById(cp.dataset.copy); navigator.clipboard && navigator.clipboard.writeText(src.textContent.trim()); window.blToast(document.documentElement.lang === 'en' ? 'Copied' : 'Скопировано'); }
    const eye = e.target.closest('[data-password-toggle]');
    if (eye) { const i = document.getElementById(eye.getAttribute('aria-controls')); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(show)); }
  });
  /* Запрет масштабирования: Ctrl+колесо, Ctrl +/-/0, pinch, двойной тап. */
  const stop = e => e.preventDefault();
  document.addEventListener('wheel', e => { if (e.ctrlKey) stop(e); }, { passive: false });
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '_', '0'].includes(e.key)) stop(e); });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, stop));
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) stop(e); }, { passive: false });
  let lastTap = 0;
  document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastTap < 300) stop(e); lastTap = n; }, { passive: false });
  /* Глазик не забирает фокус у поля и не выделяет его. */
  document.addEventListener('mousedown', e => { if (e.target.closest('[data-password-toggle]')) e.preventDefault(); });
  document.querySelectorAll('.dropdown-panel').forEach(m => m.setAttribute('inert', ''));
})();

// Круг света за курсором (parts/animations.md). Выключен при prefers-reduced-motion.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = () => {
    const glow = document.createElement('div');
    glow.className = 'bl-glow'; glow.setAttribute('aria-hidden', 'true'); document.body.append(glow);
    const mouse = { x: 0, y: 0 }, at = { x: 0, y: 0 };
    let frame = 0;
    const step = () => {
      at.x += (mouse.x - at.x) * .08; at.y += (mouse.y - at.y) * .08;
      glow.style.transform = `translate(${at.x}px, ${at.y}px)`;
      frame = Math.hypot(mouse.x - at.x, mouse.y - at.y) > .5 ? requestAnimationFrame(step) : 0;
    };
    addEventListener('pointermove', e => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      if (!glow.classList.contains('on')) { Object.assign(at, mouse); glow.classList.add('on'); }
      if (!frame) frame = requestAnimationFrame(step);
    });
    document.documentElement.addEventListener('pointerleave', () => glow.classList.remove('on'));
  };
  document.body ? start() : addEventListener('DOMContentLoaded', start);
})();

// Стрелка «назад» в каждой шапке окна и списка (owner-musts п.29): делает то же, что крестик.
(() => {
  const add = () => document.querySelectorAll('.dialog-header, .list-head').forEach(head => {
    if (head.querySelector(':scope > .bl-back')) return;
    const close = head.querySelector(':scope > .dialog-close, :scope > .list-close');
    const icon = close && close.querySelector('img');
    if (!icon) return;
    const back = document.createElement('button');
    back.type = 'button'; back.tabIndex = -1; back.className = 'bl-back';
    back.setAttribute('aria-label', (document.documentElement.lang || 'ru').startsWith('en') ? 'Back' : 'Назад');
    back.innerHTML = `<img class="icon" src="${icon.getAttribute('src').replace(/x\.svg$/, 'arrow-left.svg')}" alt="" aria-hidden="true">`;
    back.addEventListener('click', () => close.click());
    head.prepend(back);
  });
  const start = () => { add(); new MutationObserver(add).observe(document.body, { childList: true, subtree: true }); };
  document.body ? start() : addEventListener('DOMContentLoaded', start);
  new MutationObserver(() => document.querySelectorAll('.bl-back').forEach(b => b.setAttribute('aria-label', document.documentElement.lang.startsWith('en') ? 'Back' : 'Назад')))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
