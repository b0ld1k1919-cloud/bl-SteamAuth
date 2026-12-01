/* Готовые темы bl-plugins: обычный цвет, стекло и виды анимаций (parts/themes.md).
   Подключать после style.css, лучше в <head>, чтобы тема встала до первой отрисовки.
   Списки для настроек появляются в любом элементе с атрибутом data-bl-themes. */
(() => {
  // id, обычный (ru), стекло (ru), en, оттенок (null - без цвета), насыщенность
  const COLORS = [
    ['dark', 'тёмная', 'тёмное', 'Dark', null, 0],
    ['red', 'красная', 'красное', 'Red', 0, 1], ['crimson', 'малиновая', 'малиновое', 'Crimson', 340, 1],
    ['pink', 'розовая', 'розовое', 'Pink', 320, 1], ['violet', 'фиолетовая', 'фиолетовое', 'Violet', 270, 1],
    ['indigo', 'индиго', 'индиго', 'Indigo', 245, 1], ['blue', 'синяя', 'синее', 'Blue', 220, 1],
    ['sky', 'голубая', 'голубое', 'Sky', 200, 1], ['teal', 'бирюзовая', 'бирюзовое', 'Teal', 175, 1],
    ['green', 'зелёная', 'зелёное', 'Green', 140, .85], ['lime', 'лаймовая', 'лаймовое', 'Lime', 90, .8],
    ['yellow', 'жёлтая', 'жёлтое', 'Yellow', 48, .85], ['orange', 'оранжевая', 'оранжевое', 'Orange', 26, 1],
    ['brown', 'коричневая', 'коричневое', 'Brown', 22, .45]
  ];
  const MOTIONS = [
    ['calm', 'спокойные', 'Calm', {
      '--move': 'cubic-bezier(.2,.8,.2,1)', '--move-spring': 'cubic-bezier(.2,.8,.2,1)', '--enter-from': 'translateY(14px)', '--enter-filter': 'blur(0)',
      '--menu-from': 'translateY(10px)', '--dialog-from': 'translateY(14px)', '--page-ms': '320ms', '--enter-ms': '360ms', '--step-ms': '70ms',
      '--menu-ms': '240ms', '--dialog-ms': '320ms', '--tab-ms': '280ms', '--item-ms': '260ms', '--toast-ms': '280ms', '--switch-ms': '200ms' }],
    ['smooth', 'плавные', 'Smooth', {}], // значения по умолчанию в style.css
    ['fast', 'быстрые', 'Fast', {
      '--move': 'cubic-bezier(.25,1,.5,1)', '--move-spring': 'cubic-bezier(.34,1.56,.64,1)', '--enter-from': 'scale(.92)', '--enter-filter': 'blur(0)',
      '--menu-from': 'scale(.85)', '--dialog-from': 'scale(.88)', '--page-ms': '220ms', '--enter-ms': '260ms', '--step-ms': '45ms',
      '--menu-ms': '180ms', '--dialog-ms': '240ms', '--tab-ms': '220ms', '--item-ms': '200ms', '--toast-ms': '220ms', '--switch-ms': '160ms' }]
  ];
  const TITLES = { ru: ['Обычный цвет', 'Стекло', 'Виды анимаций'], en: ['Solid colour', 'Glass', 'Animation style'] };
  const root = document.documentElement;
  const store = {
    get(key, fallback) { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* приватное окно: выбор живёт до закрытия */ } }
  };

  // Обычный цвет устроен как тёмная-тема (ровно и непрозрачно), стекло - как тёмное-стекло (пятна света).
  function colorVars(hue, k, glass) {
    if (hue === null) return {};
    const c = (sat, l, a = 1) => `hsla(${hue},${Math.round(sat * k)}%,${l}%,${a})`;
    const v = {
      '--button-border': c(85, 70, .9), '--highlight': c(85, 70), '--field-hover-border': '#ffffff',
      '--glow': `0 0 16px ${c(90, 62, .45)}, 0 5px 15px ${c(90, 55, .25)}`, '--focus-glow': `0 0 20px ${c(90, 62, .55)}`,
      '--field-hover-glow': `0 0 10px ${c(90, 62, .4)}`, '--field-focus-glow': `0 0 26px ${c(90, 62, .65)}`, '--list-glow': `0 0 8px ${c(90, 62, .5)}`
    };
    if (glass) {
      v['--back'] = `radial-gradient(520px at 12% 18%,${c(78, 45)},transparent 70%),radial-gradient(600px at 88% 30%,${c(78, 37)},transparent 70%),radial-gradient(560px at 45% 95%,${c(78, 29)},transparent 70%),#0b0b0d`;
    } else {
      Object.assign(v, {
        '--page': c(68, 8), '--panel': c(68, 13), '--control': c(68, 18), '--selected': c(68, 27), '--border': c(58, 28),
        '--muted': c(18, 74), '--eye-bg': c(68, 22), '--eye-bg-hover': c(68, 28),
        '--circle': c(90, 65, .10), '--circle-half': c(90, 60, .05)
      });
    }
    return v;
  }

  let used = { theme: [], motion: [] };
  function set(part, vars) {
    used[part].forEach(p => root.style.removeProperty(p));
    used[part] = Object.keys(vars);
    used[part].forEach(p => root.style.setProperty(p, vars[p]));
  }
  const current = {
    theme: store.get('bl-theme', 'dark'),   // 'violet' или 'violet-glass'
    motion: store.get('bl-motion', 'smooth')
  };

  function setTheme(value) {
    const glass = value.endsWith('-glass');
    const id = glass ? value.slice(0, -6) : value;
    const color = COLORS.find(c => c[0] === id) || COLORS[0];
    current.theme = color[0] + (glass ? '-glass' : '');
    root.dataset.theme = glass ? 'glass' : 'dark';
    set('theme', colorVars(color[4], color[5], glass));
    store.set('bl-theme', current.theme);
    mark();
  }
  function setMotion(value) {
    const motion = MOTIONS.find(m => m[0] === value) || MOTIONS[1];
    current.motion = motion[0];
    set('motion', motion[3]);
    store.set('bl-motion', current.motion);
    mark();
  }
  function mark() {
    document.querySelectorAll('[data-bl-theme]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.blTheme === current.theme)));
    document.querySelectorAll('[data-bl-motion]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.blMotion === current.motion)));
  }

  function render(box) {
    const en = !(root.lang || 'ru').startsWith('ru');
    const title = TITLES[en ? 'en' : 'ru'];
    const icons = box.dataset.blIcons || '../картинки/значки/';
    const button = (attr, value, mark_, label) =>
      `<button type="button" class="button" ${attr}="${value}">${mark_}<span class="button-label">${label}</span></button>`;
    const swatch = (hue, k) => `<span class="bl-swatch" style="background:${hue === null ? '#3a3a3a' : `hsl(${hue},${Math.round(70 * k)}%,52%)`}"></span>`;
    const colors = glass => COLORS.map(([id, ru, ruGlass, enName, hue, k]) => button('data-bl-theme', id + (glass ? '-glass' : ''), swatch(hue, k),
      en ? enName + (glass ? ' glass' : '') : glass ? `${ruGlass}-стекло` : `${ru}-тема`)).join('');
    const motions = MOTIONS.map(([id, ru, enName]) =>
      button('data-bl-motion', id, `<img class="icon" src="${icons}sparkles.svg" alt="" aria-hidden="true">`, en ? enName : ru)).join('');
    box.innerHTML = [colors(false), colors(true), motions]
      .map((list, i) => `<h3>${title[i]}</h3><div class="bl-theme-list" role="group" aria-label="${title[i]}">${list}</div>`).join('');
    mark();
  }

  addEventListener('click', event => {
    const button = event.target.closest('[data-bl-theme], [data-bl-motion]');
    if (!button) return;
    if (button.dataset.blTheme) setTheme(button.dataset.blTheme);
    else setMotion(button.dataset.blMotion);
  });

  const renderAll = () => document.querySelectorAll('[data-bl-themes]').forEach(render);
  setTheme(current.theme);
  setMotion(current.motion);
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', renderAll);
  else renderAll();
  new MutationObserver(renderAll).observe(root, { attributes: true, attributeFilter: ['lang'] });
  window.BLThemes = { setTheme, setMotion, render, current };
})();
