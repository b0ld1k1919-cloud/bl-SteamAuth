// A single outline icon set for static controls and buttons rendered by app.js.
(() => {
  const paths = {
    shield: '<path d="M12 2 4 5v6c0 5 3.4 8.7 8 11 4.6-2.3 8-6 8-11V5l-8-3Z"/><path d="M12 8v5"/><circle cx="12" cy="16" r=".5"/>',
    list: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 9h9M8 14h9"/>',
    settings: '<path d="M10 2h4l.5 2.4 1.4.6 2-1.3 2.8 2.8-1.3 2 .6 1.4L22 10v4l-2.4.5-.6 1.4 1.3 2-2.8 2.8-2-1.3-1.4.6L14 22h-4l-.5-2.4-1.4-.6-2 1.3-2.8-2.8 1.3-2-.6-1.4L2 14v-4l2.4-.5.6-1.4-1.3-2 2.8-2.8 2 1.3 1.4-.6L10 2Z"/><circle cx="12" cy="12" r="3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3-3 15 0 18M12 3c3 3 3 15 0 18"/>',
    translate: '<path d="M3 5h12M9 3v2m4 0c-.5 4.5-3.5 8-9 10m2-7c1 3 4 6 8 8M14 21l4-10 4 10m-6.7-3h5.4"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 .3l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7-.3l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3-7 8-7s8 3 8 7"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    file: '<path d="M6 2h8l5 5v15H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"/><path d="M14 2v5h5M8 12h8M8 16h8"/>',
    unlock: '<rect x="5" y="11" width="14" height="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
    login: '<path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M8 12h10m-4-4 4 4-4 4"/>',
    refresh: '<path d="M20 11a8.1 8.1 0 0 0-15.5-2M4 4v5h5"/><path d="M4 13a8.1 8.1 0 0 0 15.5 2M20 20v-5h-5"/>',
    back: '<path d="m12 19-7-7 7-7M19 12H5"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    actions: '<path d="m13 2-8 11h6l-1 9 9-12h-6l1-8Z"/>',
    key: '<circle cx="8" cy="15" r="5"/><path d="m12 11 9-9m-4 0 4 4m-7-1 4 4"/>',
    password: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    recovery: '<path d="M12 2 4 5v6c0 5 3.4 8.7 8 11 4.6-2.3 8-6 8-11V5l-8-3Z"/><circle cx="12" cy="11" r="2"/><path d="M12 13v3"/>',
    edit: '<path d="m4 16 12-12 4 4L8 20H4v-4ZM14 6l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 11v6m4-6v6"/>',
    save: '<path d="M4 3h14l3 3v15H3V3h1ZM7 3v6h10V3M7 21v-8h10v8"/>',
    mail: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>',
    game: '<path d="M7 8h10a4 4 0 0 1 4 3l1 7a2 2 0 0 1-3 2l-4-3H9l-4 3a2 2 0 0 1-3-2l1-7a4 4 0 0 1 4-3ZM7 12v4m-2-2h4m7 0h.01M19 12h.01"/>',
    gift: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9H8a3 3 0 1 1 3-3c0 1.5 1 3 1 3Zm0 0h4a3 3 0 1 0-3-3c0 1.5-1 3-1 3Z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4M12 17h.01"/>',
    gem: '<path d="M3 8h18l-9 13L3 8Zm0 0 4-5h10l4 5M7 3l5 18L17 3"/>',
    coins: '<path d="M3 7c0-2 4-3 9-3s9 1 9 3-4 3-9 3-9-1-9-3Zm0 0v4c0 2 4 3 9 3s9-1 9-3V7M3 11v4c0 2 4 3 9 3s9-1 9-3v-4M12 10v8"/>',
    document: '<path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm9 0v5h4M8 12h8M8 16h8"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 2 4 3 9 3s9-1 9-3V5M3 12c0 2 4 3 9 3s9-1 9-3"/>',
    at: '<circle cx="12" cy="12" r="9"/><path d="M16 8v6a2 2 0 0 0 4 0M16 10a4 4 0 1 0 0 5"/>',
    lifebuoy: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m5.6 5.6 3.6 3.6m5.6 5.6 3.6 3.6m0-12.8-3.6 3.6m-5.6 5.6-3.6 3.6"/>',
    x: '<path d="M5 5 19 19M19 5 5 19"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  };
  const rules = [
    ['.nav-item[data-view="authenticators"] .nav-icon', 'shield'],
    ['.nav-item[data-view="data"] .nav-icon', 'list'],
    ['#settingsButton, .head-settings', 'settings'], ['#appLanguageButton, .head-language', 'translate'],
    ['#networkButton', 'globe'], ['.list-close', 'x'], ['.page-icon-codes', 'shield'], ['.page-icon-manage', 'list'],
    ['.search > span, .language-search > span', 'search'],
    ['#addAuthenticatorButton, [data-i18n="btnAddAuth"], [data-i18n="btnAddSubmit"]', 'plus'],
    ['[data-i18n="addModeImport"], .file-picker-icon', 'file'],
    ['[data-i18n="addModeManual"]', 'plus'], ['[data-i18n="btnDecrypt"], [data-unlink], [data-i18n="unlinkConfirm"]', 'unlock'],
    ['[data-i18n="btnSteamLoginSubmit"]', 'login'],
    ['[data-i18n="btnResend"], [data-i18n="actionsRefresh"]', 'refresh'],
    ['[data-i18n="btnConfirmArrow"], [data-i18n="btnDone"], [data-action-operation="allow"]', 'check'],
    ['[data-i18n="btnActivate"]', 'shield'],
    ['[data-i18n="btnDownloadMafile"], [data-download]', 'download'],
    ['[data-copy-field]', 'copy'],
    ['[data-i18n="copyCode"], [data-copy-code]:not(.steam-code)', 'copy'],
    ['[data-copy-login]', 'user'], ['[data-copy-password]', 'password'],
    ['[data-actions]', 'actions'], ['[data-recovery]', 'recovery'],
    ['[data-edit-mafile], [data-i18n="editMaFile"]', 'edit'],
    ['[data-delete]', 'trash'], ['[data-i18n="saveMaFilePassword"]', 'save'],
    ['[data-edit-field="password"]', 'key'], ['[data-edit-field="email"]', 'mail'],
    ['[data-edit-field="game"]', 'game'], ['[data-action-operation="cancel"]', 'x'],
    ['[data-remove-file]', 'trash'], ['.dialog-close', 'x'],
  ];
  const svg = (name) => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
  const titleIcons = [
    ['#importDialog h2', 'plus'], ['#setupDialog [data-setup-step="login"] h2', 'login'],
    ['#setupDialog [data-setup-step="guard"] h2', 'shield'],
    ['#setupDialog [data-setup-step="sms"] h2', 'key'],
    ['#setupDialog [data-setup-step="done"] h2', 'check'],
    ['#recoveryDialog h2', 'key'], ['#actionsDialog h2', 'actions'],
    ['#editChoiceDialog h2', 'edit'], ['#passwordDialog h2', 'key'],
    ['#emailDialog h2', 'mail'], ['#gameDialog h2', 'game'],
    ['#unlinkDialog h2', 'unlock'],
  ];
  let pending = false;
  function decorate() {
    pending = false;
    for (const [selector, name] of rules) {
      document.querySelectorAll(selector).forEach((element) => {
        if (element.querySelector(':scope > .ui-icon')) return;
        const existing = element.matches('.nav-icon, .file-picker-icon, .search > span, .language-search > span') ? element : null;
        if (existing) { existing.innerHTML = svg(name); return; }
        element.insertAdjacentHTML('afterbegin', svg(name));
      });
    }
    for (const [selector, name] of titleIcons) {
      document.querySelectorAll(selector).forEach((heading) => {
        if (!heading.querySelector(':scope > .dialog-title-icon')) {
          heading.insertAdjacentHTML('afterbegin', svg(name).replace('class="ui-icon"', 'class="ui-icon dialog-title-icon"'));
        }
      });
    }
    document.querySelectorAll('.eye').forEach((button) => {
      if (button.querySelector(':scope > .eye-glyph')) return;
      button.querySelector(':scope > .ui-icon')?.remove();
      button.insertAdjacentHTML('afterbegin', `<span class="eye-glyph" aria-hidden="true">${svg('eye')}</span>`);
    });
    const confirm = document.querySelector('#confirmAcceptButton');
    if (confirm) {
      const kind = confirm.dataset.kind;
      const name = ({ delete: 'trash', download: 'download', recovery: 'key', reject: 'x' })[kind] || 'check';
      const title = document.querySelector('#confirmTitle');
      const titleIcon = title?.querySelector(':scope > .dialog-title-icon');
      if (title && titleIcon?.dataset.name !== name) {
        titleIcon?.remove();
        title.insertAdjacentHTML('afterbegin', svg(name).replace('class="ui-icon"', `class="ui-icon dialog-title-icon" data-name="${name}"`));
      }
      const icon = confirm.querySelector(':scope > .ui-icon');
      if (icon?.dataset.kind !== name) {
        icon?.remove();
        confirm.insertAdjacentHTML('afterbegin', svg(name));
        confirm.querySelector(':scope > .ui-icon').dataset.kind = name;
      }
    }
  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(decorate);
  }
  new MutationObserver((changes) => {
    if (changes.some((change) => change.type === 'attributes' ||
      [...change.addedNodes, ...change.removedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE))) schedule();
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-kind', 'aria-pressed'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule, { once: true });
  else schedule();
})();
