/* макет-настройки. Подключать после bl-ui.js, вместе с макет-хедер.
   BLSettings.mount({ project: 'Название', icons: '../картинки/значки/', categories: [
     { id: 'a', icon: 'inbox', name: { ru: '...', en: '...' }, sections: [{ id: 'one', name: { ru: '...', en: '...' } }] }
   ], render(content, category, section, lang) { ... } })
   Названия категорий и разделов даёт владелец, не придумывай. */
(() => {
  const TEXT = {
    ru: { search: 'Поиск разделов', found: 'Найденное', close: 'Закрыть', clear: 'Очистить', none: '• Ничего не найдено.', categories: 'Категории', sections: 'Разделы' },
    en: { search: 'Search sections', found: 'Results', close: 'Close', clear: 'Clear', none: '• Nothing found.', categories: 'Categories', sections: 'Sections' }
  };
  const escape = value => String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lang = () => ((document.documentElement.lang || 'ru').startsWith('en') ? 'en' : 'ru');
  const pick = (name, l = lang()) => (typeof name === 'string' ? name : name[l] ?? name.ru);
  // оба языка в одной ячейке: смена языка ничего не сдвигает (owner-musts п.4)
  const fit = name => `<span class="fit"><span data-lang="ru">${escape(pick(name, 'ru'))}</span><span data-lang="en">${escape(pick(name, 'en'))}</span></span>`;

  function mount(options) {
    const icons = options.icons || '../картинки/значки/';
    const cats = options.categories;
    const icon = n => `<img class="icon" src="${icons}${n}.svg" alt="" aria-hidden="true">`;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="bl-layout">
        <nav class="bl-rail">${cats.map((c, i) => `<button type="button" tabindex="-1" class="button" data-bl-cat="${i}">${icon(c.icon)}<span class="button-label">${fit(c.name)}</span></button>`).join('')}</nav>
        <main class="bl-main">
          <header class="bl-sub">
            <div class="bl-sub-head"><button type="button" tabindex="-1" class="bl-back">${icon('arrow-left')}</button><h1 class="bl-sub-title"><img class="icon" alt="" aria-hidden="true"><span></span></h1>
              <div class="bl-find">${icon('search')}<input type="text" autocomplete="off"><button type="button" tabindex="-1" class="list-close">${icon('x')}</button></div></div>
            <nav class="bl-tabs"></nav>
          </header>
          <div class="bl-content"></div>
        </main>
      </div>
      <div class="bl-results" inert><header class="list-head">${icon('search')}<h2 class="list-title"></h2><button type="button" tabindex="-1" class="list-close">${icon('x')}</button></header><div class="bl-hits"></div></div>`);

    const $ = s => document.querySelector(s);
    const rail = $('.bl-rail'), main = $('.bl-main'), tabs = $('.bl-tabs'), content = $('.bl-content'), title = $('.bl-sub-title');
    const find = $('.bl-find'), input = find.querySelector('input'), wipe = find.querySelector('.list-close');
    const box = $('.bl-results'), hits = $('.bl-hits');
    const mark = Object.assign(document.createElement('i'), { className: 'bl-mark' });
    let cat = -1, section = null, depth = 0; // depth: сколько переходов можно вернуть стрелкой
    const back = $('.bl-sub-head .bl-back');
    back.addEventListener('click', () => (depth ? history.back() : open(0)));

    function fade() {
      tabs.style.setProperty('--l', tabs.scrollLeft > 2 ? '48px' : '0px');
      tabs.style.setProperty('--r', tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 2 ? '48px' : '0px');
    }
    function moveMark() {
      fade();
      const b = tabs.querySelector('[aria-current="page"]');
      if (!b) return;
      mark.style.width = b.offsetWidth + 'px';
      mark.style.transform = `translateX(${b.offsetLeft}px)`;
    }
    const replay = el => { el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); el.addEventListener('animationend', () => el.classList.remove('enter'), { once: true }); };

    function draw() {
      const c = cats[cat];
      document.title = `${pick(section.name)} / ${options.project}`;
      content.textContent = '';
      options.render?.(content, c, section, lang());
    }
    function open(catIndex, sectionId, push = true) {
      const c = cats[catIndex];
      if (!c) return;
      if (catIndex !== cat) {
        cat = catIndex;
        rail.querySelectorAll('[data-bl-cat]').forEach(b => (+b.dataset.blCat === cat ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
        title.querySelector('.icon').src = `${icons}${c.icon}.svg`;
        title.querySelector('span').innerHTML = fit(c.name);
        tabs.innerHTML = c.sections.map(s => `<button type="button" tabindex="-1" class="bl-tab" data-bl-section="${escape(s.id)}">${fit(s.name)}</button>`).join('');
        tabs.append(mark);
        replay(title);
      }
      section = c.sections.find(s => s.id === sectionId) || c.sections[0];
      tabs.querySelectorAll('.bl-tab').forEach(b => (b.dataset.blSection === section.id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
      const hash = `#${encodeURIComponent(c.id)}/${encodeURIComponent(section.id)}`;
      if (push && location.hash !== hash) { if (location.hash) depth++; history.pushState(null, '', hash); }
      draw();
      replay(content);
      moveMark();
      const b = tabs.querySelector('[aria-current="page"]');
      tabs.scrollTo({ left: b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
    }
    function fromHash() {
      const [c, s] = location.hash.slice(1).split('/').map(decodeURIComponent);
      const i = cats.findIndex(x => x.id === c);
      open(i < 0 ? 0 : i, s, false);
    }

    function place() {
      const r = find.getBoundingClientRect(), width = Math.min(Math.max(r.width, 320), innerWidth - 16);
      box.style.width = width + 'px';
      box.style.left = Math.max(8, Math.min(r.right - width, innerWidth - width - 8)) + 'px';
      box.style.top = r.bottom + 8 + 'px';
    }
    function show(on) { if (on) place(); box.toggleAttribute('data-open', on); box.inert = !on; }
    function search() {
      const q = input.value.trim().toLowerCase();
      wipe.classList.toggle('on', !!input.value);
      if (!q) return show(false);
      const found = cats.flatMap((c, i) => c.sections.map(s => ({ i, s, name: pick(s.name), where: pick(c.name) })))
        .filter(x => `${x.name} ${x.where}`.toLowerCase().includes(q));
      hits.innerHTML = found.length ? found.map(x => {
        const at = x.name.toLowerCase().indexOf(q);
        const label = at < 0 ? escape(x.name) : `${escape(x.name.slice(0, at))}<mark>${escape(x.name.slice(at, at + q.length))}</mark>${escape(x.name.slice(at + q.length))}`;
        return `<button type="button" tabindex="-1" class="button" data-bl-hit="${x.i}" data-bl-id="${escape(x.s.id)}">${icon('file-text')}<span class="button-label">${label}</span><small>${escape(x.where)}</small></button>`;
      }).join('') : `<p>${TEXT[lang()].none}</p>`;
      show(true);
    }
    const reset = () => { input.value = ''; search(); };

    function label() {
      const t = TEXT[lang()];
      rail.setAttribute('aria-label', t.categories);
      rail.querySelectorAll('[data-bl-cat]').forEach(b => b.setAttribute('aria-label', pick(cats[+b.dataset.blCat].name))); // на телефоне подпись скрыта
      tabs.setAttribute('aria-label', t.sections);
      back.setAttribute('aria-label', lang() === 'en' ? 'Back' : 'Назад');
      input.placeholder = t.search;
      input.setAttribute('aria-label', t.search);
      wipe.setAttribute('aria-label', t.clear);
      box.querySelector('.list-title').textContent = t.found;
      box.querySelector('.list-close').setAttribute('aria-label', t.close);
    }

    input.addEventListener('input', search);
    input.addEventListener('focus', () => input.value && show(true));
    find.addEventListener('click', e => { if (e.target.closest('.list-close')) reset(); input.focus(); });
    addEventListener('click', e => {
      const hit = e.target.closest('[data-bl-hit]'), c = e.target.closest('[data-bl-cat]'), s = e.target.closest('[data-bl-section]');
      if (hit) { open(+hit.dataset.blHit, hit.dataset.blId); return reset(); }
      if (c) open(+c.dataset.blCat);
      if (s) open(cat, s.dataset.blSection);
      if (e.target.closest('.bl-results .list-close')) return reset();
      if (!e.target.closest('.bl-results, .bl-find')) show(false);
    });
    tabs.addEventListener('scroll', fade, { passive: true });
    tabs.addEventListener('wheel', e => { if (!e.ctrlKey && tabs.scrollWidth > tabs.clientWidth) { e.preventDefault(); tabs.scrollLeft += e.deltaY + e.deltaX; } }, { passive: false });
    main.addEventListener('scroll', () => box.hasAttribute('data-open') && place(), { passive: true });
    addEventListener('resize', () => { moveMark(); if (box.hasAttribute('data-open')) place(); });
    addEventListener('popstate', () => { depth = Math.max(0, depth - 1); fromHash(); });
    new MutationObserver(() => { label(); reset(); draw(); moveMark(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    label();
    fromHash();
    document.fonts.ready.then(moveMark);
    return { open };
  }
  window.BLSettings = { mount };
})();
