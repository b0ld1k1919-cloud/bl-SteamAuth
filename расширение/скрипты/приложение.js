import { generateSteamCode, getRemainingSeconds } from "../../работа/steam/steam-коды.js";
import { encryptVault, decryptVault } from "../../настройки/шифрование.js";
import {
  parseMaFileText,
  buildMaFile,
  createAuthenticatorFromSteamResponse,
  withUpdatedMaFilePassword,
  withUpdatedMaFileEmail,
  withUpdatedMaFileGame,
  decryptMaFile,
  isMaFileEncrypted,
} from "../../работа/steam/mafile.js";
import {
  rsaEncrypt,
  getRsaKey,
  beginAuthSession,
  resendEmailCode,
  submitGuardCode as steamSubmitGuardCode,
  pollForToken,
  generateDeviceId,
  addAuthenticator as steamAddAuthenticator,
  finalizeAuthenticator as steamFinalizeAuthenticator,
  removeAuthenticator as steamRemoveAuthenticator,
  getConfirmations,
  sendConfirmationAction,
  resolveMobileAccessToken,
} from "../../работа/steam/steam-запросы.js";
import { ensureAccountNumbers, addAccountNumber, isDuplicateAuthenticator, groupAuthenticatorsByGame } from "../../работа/аккаунты/каталог.js";
import { rememberSetupDraft, restoreSetupDraft } from "../../работа/аккаунты/черновик-входа.js";
import { maFileSavePickerOptions, loadMaFileSaveHandle, rememberMaFileSaveHandle, startMaFileSaveOnClick } from "../../работа/steam/место-сохранения-mafile.js";
import { removeSavedAuthenticator } from "../../работа/steam/отвязка.js";
import { prepareMaFileBatch } from "../../работа/steam/пакетный-импорт.js";

import { LANG } from "../../настройки/переводы.js";
import { languages, sortLanguagesForMenu } from "../../настройки/список-языков.js";
import { MENU_TRANSLATIONS } from "../../настройки/переводы-меню.js";
import { VAULT_KEY, DEVICE_KEY, OLD_VAULT_KEY, LANG_KEY } from "../../настройки/хранилище.js";

const $ = (selector) => {
  const node = document.querySelector(selector);
  if (node && !node.forEach)
    node.forEach = (callback) => callback(node, 0, [node]);
  return node;
};
const $$ = (selector) => [...document.querySelectorAll(selector)];
const t = (key) =>
  LANG[state.language]?.[key] ?? LANG.en[key] ?? LANG.ru[key] ?? key;
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>'"]/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[
        char
      ],
  );
const makeId = () =>
  crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const state = {
  vault: { version: 4, authenticators: [] },
  encryptedRecord: null,
  vaultPassword: "",
  pendingMaFiles: [],
  setup: null,
  previousSetupDraft: null,
  search: "",
  view: "authenticators",
  ticker: null,
  language: localStorage.getItem(LANG_KEY) || "ru",
  confirmResolver: null,
  confirmAcceptAction: null,
  removal: null,
  actions: null,
  passwordAuthId: null,
  emailAuthId: null,
  gameAuthId: null,
  editAuthId: null,
  lastCodePeriod: null,
  lastMaFileSaveHandle: null,
};
const menuText = (key) => MENU_TRANSLATIONS[state.language]?.[key]
  || MENU_TRANSLATIONS.en[key];
const shortLanguageCode = (code) => ({ zgh: "BER", prs: "FA", no: "NB" })[code]
  || code.split("-")[0].toUpperCase();

const els = {
  searchInput: $("#searchInput"),
  globalCountdown: $("#globalCountdown"),
  authenticatorsGrid: $("#authenticatorsGrid"),
  emptyState: $("#emptyState"),
  noResults: $("#noResults"),
  dataGrid: $("#dataGrid"),
  dataEmpty: $("#dataEmpty"),
  importDialog: $("#importDialog"),
  importForm: $("#importForm"),
  importPane: $("#importPane"),
  importModeButton: $("#importModeButton"),
  manualModeButton: $("#manualModeButton"),
  importSubmitButton: $("#importSubmitButton"),
  setupDialog: $("#setupDialog"),
  setupLoginForm: $("#setupLoginForm"),
  setupGuardForm: $("#setupGuardForm"),
  setupSmsForm: $("#setupSmsForm"),
  setupSteamLogin: $("#setupSteamLogin"),
  setupSteamPassword: $("#setupSteamPassword"),
  setupLoginError: $("#setupLoginError"),
  setupLoginSubmit: $("#setupLoginSubmit"),
  setupRestorePrevious: $("#setupRestorePrevious"),
  setupGuardTitle: $("#setupGuardTitle"),
  setupGuardNote: $("#setupGuardNote"),
  setupGuardLabel: $("#setupGuardLabel"),
  setupGuardCode: $("#setupGuardCode"),
  setupGuardError: $("#setupGuardError"),
  setupGuardSubmit: $("#setupGuardSubmit"),
  setupSmsAccountBadge: $("#setupSmsAccountBadge"),
  setupResendBtn: $("#setupResendBtn"),
  setupResendNote: $("#setupResendNote"),
  setupSmsCode: $("#setupSmsCode"),
  setupSmsError: $("#setupSmsError"),
  setupSmsSubmit: $("#setupSmsSubmit"),
  setupDoneInfo: $("#setupDoneInfo"),
  setupDownloadMaFile: $("#setupDownloadMaFile"),
  maFileInput: $("#maFileInput"),
  maFileLabel: $("#maFileLabel"),
  setupSteamEmail: $("#setupSteamEmail"),
  setupSteamGame: $("#setupSteamGame"),
  importDecryptRow: $("#importDecryptRow"),
  importDecryptPassword: $("#importDecryptPassword"),
  importDecryptConfirm: $("#importDecryptConfirm"),
  importDecryptError: $("#importDecryptError"),
  importSummary: $("#importSummary"),
  selectedFilesList: $("#selectedFilesList"),
  selectedFilesCount: $("#selectedFilesCount"),
  importError: $("#importError"),
  languageButton: $("#appLanguageButton"),
  languageSearch: $("#languageSearch"),
  languageList: $("#languageList"),
  recoveryDialog: $("#recoveryDialog"),
  actionsDialog: $("#actionsDialog"),
  actionsAccount: $("#actionsAccount"),
  actionsStatus: $("#actionsStatus"),
  actionsList: $("#actionsList"),
  actionsRefresh: $("#actionsRefresh"),
  passwordDialog: $("#passwordDialog"),
  editChoiceDialog: $("#editChoiceDialog"),
  editChoiceAccount: $("#editChoiceAccount"),
  passwordForm: $("#passwordForm"),
  passwordAccount: $("#passwordAccount"),
  newMaFilePassword: $("#newMaFilePassword"),
  passwordError: $("#passwordError"),
  passwordSubmit: $("#passwordSubmit"),
  emailDialog: $("#emailDialog"),
  emailForm: $("#emailForm"),
  emailAccount: $("#emailAccount"),
  newMaFileEmail: $("#newMaFileEmail"),
  emailError: $("#emailError"),
  emailSubmit: $("#emailSubmit"),
  gameDialog: $("#gameDialog"),
  gameForm: $("#gameForm"),
  gameAccount: $("#gameAccount"),
  newMaFileGame: $("#newMaFileGame"),
  gameError: $("#gameError"),
  gameSubmit: $("#gameSubmit"),
  recoveryCodeDisplay: $("#recoveryCodeDisplay"),
  recoveryVisibilityButton: $("#recoveryVisibilityButton"),
  recoveryCopyBtn: $("#recoveryCopyBtn"),
  confirmDialog: $("#confirmDialog"),
  confirmTitle: $("#confirmTitle"),
  confirmText: $("#confirmText"),
  confirmAccount: $("#confirmAccount"),
  confirmCancelButton: $("#confirmCancelButton"),
  confirmAcceptButton: $("#confirmAcceptButton"),
  unlinkDialog: $("#unlinkDialog"),
  unlinkConfirmForm: $("#unlinkConfirmForm"),
  unlinkAccount: $("#unlinkAccount"),
  unlinkError: $("#unlinkError"),
  unlinkConfirmSubmit: $("#unlinkConfirmSubmit"),
  toast: $("#toast"),
};

function showToast(message) {
  const modal = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("dialog.dialog[open]")
    ?? $$('dialog.dialog[open]').at(-1);
  const host = modal ?? document.body;
  if (els.toast.parentElement !== host) {
    if (els.toast.matches(":popover-open")) els.toast.hidePopover();
    host.append(els.toast);
  }
  els.toast.textContent = message;
  if (!els.toast.matches(":popover-open")) els.toast.showPopover();
  els.toast.classList.add("visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    els.toast.classList.remove("visible");
    setTimeout(() => {
      if (els.toast.classList.contains("visible")) return;
      if (els.toast.matches(":popover-open")) els.toast.hidePopover();
      if (els.toast.parentElement !== document.body) document.body.append(els.toast);
    }, 460);
  }, 2200);
}

// Короткое сообщение о действии с аккаунтом.
function notify(message, auth) {
  const game = auth?.game || t("noGameGroup");
  showToast(auth?.accountName ? `${message} ${auth.accountName} · ${game}` : message);
}

async function loadVault() {
  state.lastMaFileSaveHandle = await loadMaFileSaveHandle(indexedDB).catch(() => null);
  const stored = await chrome.storage.local.get([
    VAULT_KEY,
    DEVICE_KEY,
    OLD_VAULT_KEY,
  ]);
  state.vaultPassword = stored[DEVICE_KEY] || makeId();
  state.encryptedRecord = stored[VAULT_KEY] || null;
  if (state.encryptedRecord) {
    state.vault = await decryptVault(
      state.encryptedRecord,
      state.vaultPassword,
    );
  } else if (stored[OLD_VAULT_KEY]?.authenticators) {
    state.vault = stored[OLD_VAULT_KEY];
  }
  await chrome.storage.local.set({ [DEVICE_KEY]: state.vaultPassword });
  ensureAccountNumbers(state.vault);
  await saveVault();
}

async function saveVault() {
  state.encryptedRecord = await encryptVault(
    state.vault,
    state.vaultPassword,
    state.encryptedRecord?.salt || null,
  );
  await chrome.storage.local.set({ [VAULT_KEY]: state.encryptedRecord });
  await chrome.storage.local.remove(OLD_VAULT_KEY);
}

function applyLanguage() {
  document.documentElement.lang = state.language;
  document.documentElement.dir = ["ar", "he", "fa", "ur", "ps", "prs", "dv"].includes(state.language) ? "rtl" : "ltr";
  $$("[data-i18n]").forEach((node) => {
    const label = t(node.dataset.i18n);
    const icon = node.querySelector(":scope > .ui-icon");
    if (icon) {
      for (const child of [...node.childNodes]) if (child !== icon) child.remove();
      node.append(document.createTextNode(label));
    } else {
      node.textContent = label;
    }
    if (node.matches("button")) node.title = label;
  });
  $$("[data-i18n-ph]").forEach(
    (node) => (node.placeholder = t(node.dataset.i18nPh)),
  );
  const language =
    languages.find((item) => item.code === state.language) ||
    languages.find((item) => item.code === "en") ||
    languages[0];
  els.languageButton.title = language.native;
  els.languageSearch.placeholder = menuText("search");
  els.recoveryVisibilityButton.setAttribute(
    "aria-label",
    t(els.recoveryVisibilityButton.getAttribute("aria-pressed") === "true" ? "hidePassword" : "showPassword"),
  );
  document.body.dataset.viewTitle = `${t(state.view === "data" ? "navManage" : "navAuthenticators")} / bl-SteamAuth`;
  if (!document.body.classList.contains("in-settings")) document.title = document.body.dataset.viewTitle;
  $$("[data-i18n-label]").forEach((node) => node.setAttribute("aria-label", t(node.dataset.i18nLabel)));
  requestAnimationFrame(moveSlider);
  $$('[data-password]').forEach((button) => {
    const shown = document.getElementById(button.dataset.password)?.type === "text";
    button.setAttribute("aria-label", t(shown ? "hidePassword" : "showPassword"));
    button.setAttribute("aria-pressed", String(shown));
  });
  $$('[data-copy-field]').forEach((button) => {
    const label = t(button.dataset.copyLabel);
    button.setAttribute("aria-label", label);
    button.title = label;
  });
  renderLanguageList();
}

function renderLanguageList() {
  const query = (els.languageSearch.value || "").trim().toLowerCase();
  const sortedLanguages = sortLanguagesForMenu(languages);
  els.languageList.innerHTML = sortedLanguages
    .filter((language) => {
      return `${language.native} ${language.russian} ${language.code} ${language.search}`
        .toLowerCase()
        .includes(query);
    })
    .map((language) => `<button class="button lang-option ${language.code === state.language ? "active" : ""}" data-lang="${language.code}" type="button" dir="ltr" title="${escapeHtml(language.russian)}"><img class="flag" src="../картинки/флаги/${language.country}.svg" alt="" loading="lazy" /><span class="language-name" dir="auto">${escapeHtml(language.native)}</span><small>${shortLanguageCode(language.code)}</small></button>`)
    .join("");
}

function setLanguage(code) {
  const nextLanguage = languages.some((language) => language.code === code) ? code : "en";
  state.language = nextLanguage;
  localStorage.setItem(LANG_KEY, nextLanguage);
  applyLanguage();
  renderAll();
}

function moveSlider() {
  const active = $(".nav-item.active");
  const slider = $(".nav-slider");
  if (!active || !slider || !active.offsetWidth) return;
  slider.style.height = `${active.offsetHeight}px`;
  slider.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
}

// Карточки появляются по очереди только при открытии раздела, а не при каждой смене кода.
function enterView(panel) {
  panel.classList.add("entering");
  clearTimeout(enterView.timer);
  enterView.timer = setTimeout(() => $$(".view").forEach((view) => view.classList.remove("entering")), 1400);
}

function switchView(view) {
  if (view === state.view) return;
  state.view = view;
  $$(".nav-item").forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  $$(".view").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `${view}View`);
    if (panel.id === `${view}View`) enterView(panel);
  });
  $(".timer").classList.toggle("hidden", view !== "authenticators");
  applyLanguage();
}

function filteredAuthenticators() {
  const query = state.search.trim().toLowerCase();
  if (!query) return state.vault.authenticators;
  return state.vault.authenticators.filter((item) =>
    `${item.accountName} ${item.accountNumber || ""} ${item.game || ""}`.toLowerCase().includes(query),
  );
}

function renderGameGroup(game, count, cards, gridClass) {
  const label = escapeHtml(game || t("noGameGroup"));
  return `<section class="game-group" aria-label="${label}"><div class="game-group-heading"><h2>${label}</h2><span>${count}</span></div><div class="${gridClass}">${cards}</div></section>`;
}

async function renderAuthenticators() {
  const items = filteredAuthenticators();
  els.emptyState.classList.toggle(
    "hidden",
    state.vault.authenticators.length > 0,
  );
  els.noResults.classList.toggle("hidden", !state.search || items.length > 0);
  const groups = groupAuthenticatorsByGame(items, state.language);
  els.authenticatorsGrid.innerHTML = (
    await Promise.all(groups.map(async ({ game, items: accounts }) =>
      renderGameGroup(game, accounts.length, (await Promise.all(accounts.map(renderAuthCard))).join(""), "game-group-grid"),
    ))
  ).join("");
}

const accountHead = (auth) => `<div class="who"><small class="selectable">${t("accountNumber")}${auth.accountNumber}</small><strong class="selectable">${escapeHtml(auth.accountName)}</strong></div>`;

async function renderAuthCard(auth, index) {
  const code = await generateSteamCode(auth.sharedSecret);
  return `<article class="card auth-card-item" style="--i:${index}" data-id="${escapeHtml(auth.id)}">${accountHead(auth)}<div class="code-box"><span class="steam-code selectable" data-copy-code>${code}</span><button class="bl-copy-button" data-copy-code type="button" aria-label="${t("copyCode")}" title="${t("copyCode")}"></button></div><div class="card-actions"><button class="secondary" data-actions type="button">${t("actionsButton")}</button><button class="secondary square" data-copy-login type="button" aria-label="${t("copyLogin")}" title="${t("copyLogin")}"></button><button class="secondary square" data-copy-password type="button" aria-label="${t("copyPassword")}" title="${t("copyPassword")}" ${auth.password ? "" : "disabled"}></button></div></article>`;
}

function renderData() {
  els.dataEmpty.classList.toggle("hidden", state.vault.authenticators.length > 0);
  els.dataGrid.innerHTML = filteredAuthenticators()
    .map((auth, index) => `<article class="card data-card" style="--i:${index}" data-id="${escapeHtml(auth.id)}">${accountHead(auth)}${auth.game ? `<span class="account-game selectable">${escapeHtml(auth.game)}</span>` : ""}<div class="data-action-buttons"><button class="secondary" data-recovery type="button">${t("recoveryAction")}</button><button class="secondary" data-download type="button">${t("downloadAction")}</button><button class="secondary" data-edit-mafile type="button">${t("editMaFile")}</button><button class="secondary" data-delete type="button">${t("deleteAction")}</button><button class="danger-button" data-unlink type="button">${t("unlinkAction")}</button></div></article>`)
    .join("");
}

function renderAll() {
  renderAuthenticators().catch((error) => showToast(error.message));
  renderData();
}

function startTicker() {
  clearInterval(state.ticker);
  const tick = () => {
    const remaining = getRemainingSeconds();
    els.globalCountdown.textContent = String(remaining);
    document.documentElement.style.setProperty("--left", String(remaining / 30));
    const period = Math.floor(Date.now() / 30000);
    if (state.lastCodePeriod !== period) {
      state.lastCodePeriod = period;
      renderAuthenticators().catch(() => {});
    }
  };
  tick();
  state.ticker = setInterval(tick, 1000);
}

function setLoading(button, active, text = "Загрузка…") {
  if (!button) return;
  if (active) {
    button.dataset.oldText = button.textContent;
    button.textContent = text;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.oldText || button.textContent;
    button.disabled = false;
  }
}

function openImportDialog() {
  els.importForm.reset();
  resetPasswordVisibility(els.importDialog);
  els.maFileLabel.textContent = t("importPickFile");
  els.importDecryptRow.classList.add("hidden");
  els.importSummary.classList.remove("is-visible");
  els.importSummary.style.height = "0px";
  els.selectedFilesList.textContent = "";
  els.selectedFilesCount.textContent = "";
  els.importError.textContent = "";
  els.importDecryptError.textContent = "";
  state.pendingMaFiles = [];
  els.importModeButton.classList.add("active");
  els.manualModeButton.classList.remove("active");
  els.importDialog.showModal();
}

function renderSelectedMaFiles() {
  const panel = els.importSummary;
  const previousHeight = panel.getBoundingClientRect().height;
  panel.style.height = `${previousHeight}px`;
  els.selectedFilesCount.textContent = String(state.pendingMaFiles.length);
  els.selectedFilesList.innerHTML = state.pendingMaFiles.map((item) => {
    const details = item.auth
      ? `<span class="selectable">${escapeHtml(item.auth.accountName)}</span><div class="selected-file-fields"><div class="selected-file-field"><label for="importPassword-${item.id}">${t("importPasswordOptional")}</label><div class="field-control password-wrap has-eye"><input id="importPassword-${item.id}" class="input" data-import-password="${item.id}" type="password" autocomplete="off" /><button class="eye" data-password="importPassword-${item.id}" type="button" aria-label="${t("showPassword")}" aria-pressed="false"></button><button class="field-copy" data-copy-field="importPassword-${item.id}" data-copy-label="copyPassword" type="button" aria-label="${t("copyPassword")}" title="${t("copyPassword")}"></button></div></div><div class="selected-file-field"><label for="importEmail-${item.id}">${t("emailLabel")}</label><div class="field-control"><input id="importEmail-${item.id}" class="input" data-import-email="${item.id}" type="email" autocomplete="email" value="${escapeHtml(item.emailOverride || "")}" /><button class="field-copy" data-copy-field="importEmail-${item.id}" data-copy-label="copyEmail" type="button" aria-label="${t("copyEmail")}" title="${t("copyEmail")}"></button></div></div><div class="selected-file-field"><label for="importGame-${item.id}">${t("gameLabel")}</label><div class="field-control"><input id="importGame-${item.id}" class="input" data-import-game="${item.id}" type="text" autocomplete="off" value="${escapeHtml(item.gameOverride || "")}" /><button class="field-copy" data-copy-field="importGame-${item.id}" data-copy-label="copyGame" type="button" aria-label="${t("copyGame")}" title="${t("copyGame")}"></button></div></div></div>`
      : `<span>${t("encryptedMaFile")}</span>`;
    return `<article class="selected-file-item" data-file-id="${item.id}"><div class="selected-file-head"><div><strong class="selectable">${escapeHtml(item.name)}</strong>${details}</div><button data-remove-file="${item.id}" class="selected-file-remove" type="button" aria-label="${t("removeSelectedFile")}"></button></div></article>`;
  }).join("");
  for (const item of state.pendingMaFiles) {
    const input = document.getElementById(`importPassword-${item.id}`);
    if (input) input.value = item.passwordOverride;
  }
  els.importDecryptRow.classList.toggle("hidden", !state.pendingMaFiles.some((item) => !item.auth));
  requestAnimationFrame(() => {
    const expanded = state.pendingMaFiles.length > 0;
    panel.classList.toggle("is-visible", expanded);
    panel.style.height = expanded ? `${panel.querySelector(".selected-files-inner").scrollHeight + 2}px` : "0px";
  });
}

async function previewMaFiles(files) {
  if (!files?.length) return;
  els.importError.textContent = "";
  els.importDecryptError.textContent = "";
  const additions = await Promise.all([...files].map(async (file) => {
    const text = await file.text();
    let raw;
    try { raw = JSON.parse(text); }
    catch { throw new Error(`${file.name}: maFile содержит некорректный JSON.`); }
    const auth = isMaFileEncrypted(raw) ? null : parseMaFileText(text);
    return {
      id: makeId(), name: file.name,
      fileKey: `${file.name}:${file.size}:${file.lastModified}`,
      raw, auth, passwordOverride: "", emailOverride: auth?.email || "", gameOverride: auth?.game || "",
    };
  }));
  const existingKeys = new Set(state.pendingMaFiles.map((item) => item.fileKey));
  for (const item of additions) {
    if (existingKeys.has(item.fileKey)) continue;
    state.pendingMaFiles.push(item);
    existingKeys.add(item.fileKey);
  }
  els.maFileInput.value = "";
  renderSelectedMaFiles();
}

async function decryptPendingMaFile() {
  const password = els.importDecryptPassword.value;
  if (!password) throw new Error("Введите пароль maFile.");
  const item = state.pendingMaFiles.find((entry) => !entry.auth);
  if (!item) return;
  const decrypted = await decryptMaFile(item.raw, password);
  item.auth = parseMaFileText(JSON.stringify(decrypted));
  item.emailOverride = item.auth.email || "";
  item.gameOverride = item.auth.game || "";
  els.importDecryptPassword.value = "";
  renderSelectedMaFiles();
}

async function addPendingMaFile() {
  const prepared = prepareMaFileBatch(state.pendingMaFiles, state.vault.authenticators, makeId);
  prepared.forEach((auth) => state.vault.authenticators.push(addAccountNumber(state.vault, auth)));
  await saveVault();
  renderAll();
  for (const auth of prepared) notify(t("added"), auth);
}

function setupShowStep(name) {
  $$(`[data-setup-step]`).forEach((node) =>
    node.classList.toggle("hidden", node.dataset.setupStep !== name),
  );
}

function currentSetupDraft() {
  return {
    login: els.setupSteamLogin.value,
    password: els.setupSteamPassword.value,
    email: els.setupSteamEmail.value,
    game: els.setupSteamGame.value,
  };
}

function saveSetupDraft() {
  const draft = currentSetupDraft();
  if (Object.values(draft).some(Boolean)) {
    state.previousSetupDraft = rememberSetupDraft(draft);
  }
}

function fillPreviousSetupDraft() {
  if (!state.previousSetupDraft) return;
  const draft = restoreSetupDraft(state.previousSetupDraft, currentSetupDraft());
  els.setupSteamLogin.value = draft.login;
  els.setupSteamPassword.value = draft.password;
  els.setupSteamEmail.value = draft.email;
  els.setupSteamGame.value = draft.game;
}

function openSetupDialog() {
  state.setup = null;
  els.setupLoginForm.reset();
  els.setupRestorePrevious.disabled = !state.previousSetupDraft;
  resetPasswordVisibility(els.setupDialog);
  els.setupGuardForm.reset();
  els.setupSmsForm.reset();
  els.setupLoginError.textContent = "";
  els.setupGuardError.textContent = "";
  els.setupSmsError.textContent = "";
  setupShowStep("login");
  els.setupDialog.showModal();
}

async function closeSetupDialog() {
  saveSetupDraft();
  await animateClose(els.setupDialog);
  state.setup = null;
}

async function handleSetupLogin(event) {
  event.preventDefault();
  saveSetupDraft();
  els.setupLoginError.textContent = "";
  setLoading(els.setupLoginSubmit, true, "Вход в Steam…");
  try {
    const accountName = els.setupSteamLogin.value.trim().toLowerCase();
    const password = els.setupSteamPassword.value;
    const email = els.setupSteamEmail.value.trim();
    const game = els.setupSteamGame.value.trim();
    if (!accountName || !password)
      throw new Error("Введите логин и пароль Steam.");
    const rsaKey = await getRsaKey(accountName);
    const encryptedPassword = rsaEncrypt(
      rsaKey.publickey_mod,
      rsaKey.publickey_exp,
      password,
      email,
    );
    const session = await beginAuthSession(
      accountName,
      encryptedPassword,
      rsaKey.timestamp,
    );
    const confirmations = session.allowed_confirmations || [];
    const emailConf = confirmations.find(
      (item) => item.confirmation_type === 2,
    );
    const totpConf = confirmations.find((item) => item.confirmation_type === 3);
    state.setup = {
      accountName: session.account_name || accountName,
      password,
      email,
      game,
      steamId: session.steamid,
      clientId: session.client_id,
      requestId: session.request_id,
      accessToken: null,
      deviceId: generateDeviceId(),
      addAuthResponse: null,
      encryptedPassword,
      rsaTimestamp: rsaKey.timestamp,
    };
    if (emailConf || totpConf) {
      const isEmail = Boolean(emailConf);
      const assocMessage = (emailConf || totpConf).associated_message || "";
      els.setupGuardTitle.textContent = isEmail
        ? "Код из письма Steam"
        : "Код мобильного аутентификатора";
      els.setupGuardLabel.textContent = isEmail
        ? "Код из письма"
        : "Код Steam Guard (5 символов)";
      els.setupGuardNote.textContent = isEmail
        ? `Steam отправил код на ${assocMessage || "ваш email"}. Введите его для завершения входа.`
        : "Введите текущий код вашего мобильного аутентификатора (5 символов).";
      state.setup.guardType = isEmail ? 2 : 3;
      setupShowStep("guard");
    } else {
      await setupPollAndAddAuth();
    }
  } catch (error) {
    els.setupLoginError.textContent = error.message;
  } finally {
    setLoading(els.setupLoginSubmit, false);
  }
}

async function handleSetupResend() {
  if (
    !state.setup?.encryptedPassword ||
    !state.setup?.rsaTimestamp ||
    !state.setup?.accountName
  )
    return;
  setLoading(els.setupResendBtn, true, "Отправка…");
  try {
    const session = await resendEmailCode(
      state.setup.accountName,
      state.setup.encryptedPassword,
      state.setup.rsaTimestamp,
    );
    state.setup.clientId = session.client_id;
    state.setup.requestId = session.request_id;
    els.setupResendNote.textContent =
      "Код отправлен повторно. Проверьте почту и папку Спам.";
    els.setupGuardCode.value = "";
    els.setupGuardError.textContent = "";
    showToast("Код отправлен повторно.");
  } catch (error) {
    els.setupGuardError.textContent = error.message;
  } finally {
    setLoading(els.setupResendBtn, false);
  }
}

async function handleSetupGuard(event) {
  event.preventDefault();
  els.setupGuardError.textContent = "";
  setLoading(els.setupGuardSubmit, true, "Проверка…");
  try {
    const code = els.setupGuardCode.value.trim();
    if (!code) throw new Error("Введите код подтверждения.");
    await steamSubmitGuardCode(
      state.setup.clientId,
      state.setup.steamId,
      code,
      state.setup.guardType,
    );
    await setupPollAndAddAuth();
  } catch (error) {
    els.setupGuardError.textContent = error.message;
  } finally {
    setLoading(els.setupGuardSubmit, false);
  }
}

async function setupPollAndAddAuth() {
  setLoading(els.setupGuardSubmit, true, "Ожидание ответа Steam…");
  setLoading(els.setupLoginSubmit, true, "Ожидание ответа Steam…");
  try {
    const tokenResult = await pollForToken(
      state.setup.clientId,
      state.setup.requestId,
    );
    state.setup.accessToken = tokenResult.access_token;
    state.setup.refreshToken = tokenResult.refresh_token || "";
    if (tokenResult.account_name)
      state.setup.accountName = tokenResult.account_name;
    const addResp = await steamAddAuthenticator(
      state.setup.accessToken,
      state.setup.steamId,
      state.setup.deviceId,
    );
    state.setup.addAuthResponse = addResp;
    els.setupSmsAccountBadge.innerHTML = `<div class="setup-account-avatar">${escapeHtml(state.setup.accountName.slice(0, 1).toUpperCase())}</div><div><strong>${escapeHtml(state.setup.accountName)}</strong><span>SteamID: ${escapeHtml(state.setup.steamId || "-")}</span></div>`;
    setupShowStep("sms");
  } catch (error) {
    els.setupGuardError.textContent = error.message;
    els.setupLoginError.textContent = error.message;
    throw error;
  } finally {
    setLoading(els.setupGuardSubmit, false);
    setLoading(els.setupLoginSubmit, false);
  }
}

async function handleSetupSms(event) {
  event.preventDefault();
  els.setupSmsError.textContent = "";
  setLoading(els.setupSmsSubmit, true, "Активация…");
  try {
    const smsCode = els.setupSmsCode.value.trim();
    if (!smsCode) throw new Error("Введите SMS-код.");
    const addResp = state.setup.addAuthResponse;
    await steamFinalizeAuthenticator(
      state.setup.accessToken,
      state.setup.steamId,
      addResp.shared_secret,
      smsCode,
    );
    const authenticator = createAuthenticatorFromSteamResponse(
      state.setup,
      addResp,
      makeId(),
    );
    if (isDuplicateAuthenticator(state.vault.authenticators, authenticator)) {
      throw new Error(
        `Аккаунт ${authenticator.accountName} уже добавлен в расширение.`,
      );
    }
    state.vault.authenticators.push(addAccountNumber(state.vault, authenticator));
    await saveVault();
    renderAll();
    notify(t("added"), authenticator);
    state.setup.finalAuthenticator = authenticator;
    els.setupDoneInfo.innerHTML = `<strong>${escapeHtml(authenticator.accountName)}</strong><div class="setup-done-row"><span>SteamID</span><span>${escapeHtml(authenticator.steamId || "-")}</span></div><div class="setup-done-row"><span>Код восстановления</span></div><div class="setup-recovery-code">${escapeHtml(authenticator.revocationCode)}</div><div class="setup-warning">Сохраните код восстановления в надёжном месте. Он нужен для удаления аутентификатора, если вы потеряете доступ к расширению.</div>`;
    setupShowStep("done");
  } catch (error) {
    els.setupSmsError.textContent = error.message;
  } finally {
    setLoading(els.setupSmsSubmit, false);
  }
}

async function handleSetupDownloadMaFile() {
  const authenticator = state.setup?.finalAuthenticator;
  if (!authenticator) return;
  await confirmDownloadMaFile(authenticator);
}

async function confirmDownloadMaFile(auth) {
  await askConfirm({
    title: t("downloadConfirmTitle"),
    text: t("downloadConfirmText"),
    acceptText: t("downloadAction"),
    auth,
    onAccept: () => startMaFileSaveOnClick(() => downloadMaFile(auth)),
  });
}

async function downloadMaFile(auth) {
  const filename = `${auth.accountName.replace(/[^a-zA-Z0-9_.-]/g, "_")}.maFile`;
  const blob = new Blob([JSON.stringify(buildMaFile(auth), null, 2)], {
    type: "application/json",
  });
  if (typeof window.showSaveFilePicker === "function") {
    try {
      const handle = await window.showSaveFilePicker(
        maFileSavePickerOptions(filename, state.lastMaFileSaveHandle),
      );
      const writer = await handle.createWritable();
      try {
        await writer.write(blob);
        await writer.close();
        state.lastMaFileSaveHandle = handle;
        await rememberMaFileSaveHandle(indexedDB, handle).catch(() => {});
      } catch (error) {
        await writer.abort().catch(() => {});
        throw error;
      }
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
      if (error.name !== "NotSupportedError") throw error;
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    await chrome.downloads.download({
      url,
      filename,
      saveAs: true,
      conflictAction: "uniquify",
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}

function askConfirm({ title, text, acceptText, auth, onAccept = null }) {
  els.confirmTitle.textContent = title;
  els.confirmText.textContent = text;
  els.confirmAccount.hidden = !auth;
  if (auth) showDialogAccount(els.confirmAccount, auth);
  else els.confirmAccount.replaceChildren();
  els.confirmAcceptButton.textContent = acceptText;
  els.confirmAcceptButton.dataset.kind =
    acceptText === t("deleteConfirm") ? "delete" :
    acceptText === t("downloadAction") ? "download" :
    acceptText === t("recoveryAction") ? "recovery" :
    acceptText === t("actionsReject") ? "reject" : "confirm";
  state.confirmAcceptAction = onAccept;
  els.confirmDialog.showModal();
  return new Promise((resolve) => {
    state.confirmResolver = resolve;
  });
}

async function finishConfirm(value) {
  const resolver = state.confirmResolver;
  state.confirmResolver = null;
  state.confirmAcceptAction = null;
  await animateClose(els.confirmDialog);
  if (typeof resolver === "function") resolver(value);
}

const closingDialogs = new WeakMap();
function animateClose(dialog) {
  if (!dialog.open) return Promise.resolve();
  if (closingDialogs.has(dialog)) return closingDialogs.get(dialog);
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280;
  const closing = new Promise((resolve) => {
    dialog.classList.add("closing");
    setTimeout(() => {
      dialog.close();
      dialog.classList.remove("closing");
      closingDialogs.delete(dialog);
      resolve();
    }, duration);
  });
  closingDialogs.set(dialog, closing);
  return closing;
}

function closeDialog(selector, dialog) {
  $$(selector).forEach((button) =>
    button.addEventListener("click", () => animateClose(dialog)),
  );
}

function renderSteamActions(items) {
  els.actionsList.innerHTML = items.map((item, index) => {
    const title = String(item.headline || item.type_name || t("actionsUnknown"));
    const category = String(item.type_name || t("actionsUnknown"));
    const details = Array.isArray(item.summary) ? item.summary : (item.summary ? [item.summary] : []);
    const time = Number(item.creation_time);
    const date = Number.isFinite(time) && time > 0
      ? new Date(time * 1000).toLocaleString(state.language === "ru" ? "ru-RU" : "en-US")
      : "";
    return `<article class="steam-action-item"><div class="steam-action-heading"><span>${escapeHtml(category)}</span><small>${escapeHtml(date)}</small></div><strong>${escapeHtml(title)}</strong>${details.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}<div class="steam-action-buttons"><button class="secondary" data-action-index="${index}" data-action-operation="cancel" type="button">${t("actionsReject")}</button><button class="primary" data-action-index="${index}" data-action-operation="allow" type="button">${t("actionsApprove")}</button></div></article>`;
  }).join("");
}

async function loadSteamActions(notify = false) {
  const current = state.actions;
  if (!current) return;
  const auth = state.vault.authenticators.find((item) => item.id === current.authId);
  if (!auth) return;
  if (!notify) {
    els.actionsRefresh.disabled = true;
    els.actionsStatus.textContent = t("actionsLoading");
    els.actionsList.replaceChildren();
  }
  try {
    current.accessToken = await resolveMobileAccessToken(auth, {}, saveVault);
    let items;
    try {
      items = await getConfirmations(auth, current.accessToken);
    } catch (error) {
      if (error.code !== "STEAM_SESSION_EXPIRED") throw error;
      auth.maFileData.Session.AccessToken = "";
      await saveVault();
      current.accessToken = await resolveMobileAccessToken(auth, {}, saveVault);
      items = await getConfirmations(auth, current.accessToken);
    }
    if (state.actions !== current || !els.actionsDialog.open) return;
    current.items = items;
    els.actionsStatus.textContent = items.length ? "" : t("actionsEmpty");
    renderSteamActions(items);
  } catch (error) {
    if (state.actions !== current || !els.actionsDialog.open) return;
    current.items = [];
    els.actionsStatus.textContent = error.message;
    if (notify) showToast(error.message);
  } finally {
    if (state.actions === current) els.actionsRefresh.disabled = false;
  }
}

function showDialogAccount(element, auth) {
  const number = document.createElement("span");
  number.className = "account-number";
  number.textContent = `${t("accountNumber")}${auth.accountNumber}`;
  const login = document.createElement("strong");
  login.className = "account-login";
  login.textContent = auth.accountName;
  element.replaceChildren(number, login);
  element.dataset.copyAccount = `${number.textContent} ${auth.accountName}`;
  element.tabIndex = 0;
  element.setAttribute("role", "button");
  element.setAttribute("aria-label", `${element.dataset.copyAccount}. ${t("accountCopyHint")}`);
  element.title = t("accountCopyHint");
}

function openSteamActions(auth) {
  state.actions = { authId: auth.id, items: [], busy: false };
  showDialogAccount(els.actionsAccount, auth);
  els.actionsStatus.textContent = t("actionsLoading");
  els.actionsList.replaceChildren();
  els.actionsDialog.showModal();
  loadSteamActions();
}

function openEditChoiceDialog(auth) {
  state.editAuthId = auth.id;
  showDialogAccount(els.editChoiceAccount, auth);
  els.editChoiceDialog.showModal();
}

function openPasswordDialog(auth) {
  state.passwordAuthId = auth.id;
  els.passwordForm.reset();
  resetPasswordVisibility(els.passwordDialog);
  els.passwordError.textContent = "";
  showDialogAccount(els.passwordAccount, auth);
  els.passwordDialog.showModal();
}

async function saveMaFilePassword(event) {
  event.preventDefault();
  els.passwordError.textContent = "";
  const index = state.vault.authenticators.findIndex((item) => item.id === state.passwordAuthId);
  if (index < 0) return;
  const original = state.vault.authenticators[index];
  setLoading(els.passwordSubmit, true, t("saveMaFilePassword"));
  try {
    const updated = withUpdatedMaFilePassword(original, els.newMaFilePassword.value);
    state.vault.authenticators[index] = updated;
    try {
      await saveVault();
    } catch (error) {
      state.vault.authenticators[index] = original;
      throw error;
    }
    await animateClose(els.passwordDialog);
    notify(t("maFilePasswordSaved"), updated);
  } catch (error) {
    els.passwordError.textContent = error.message;
  } finally {
    setLoading(els.passwordSubmit, false);
  }
}

function openEmailDialog(auth) {
  state.emailAuthId = auth.id;
  els.emailError.textContent = "";
  showDialogAccount(els.emailAccount, auth);
  els.newMaFileEmail.value = auth.email || "";
  els.emailDialog.showModal();
}

async function saveMaFileEmail(event) {
  event.preventDefault();
  els.emailError.textContent = "";
  const index = state.vault.authenticators.findIndex((item) => item.id === state.emailAuthId);
  if (index < 0) return;
  const original = state.vault.authenticators[index];
  setLoading(els.emailSubmit, true, t("saveMaFilePassword"));
  try {
    state.vault.authenticators[index] = withUpdatedMaFileEmail(original, els.newMaFileEmail.value);
    try {
      await saveVault();
    } catch (error) {
      state.vault.authenticators[index] = original;
      throw error;
    }
    await animateClose(els.emailDialog);
    notify(t("maFileEmailSaved"), state.vault.authenticators[index]);
  } catch (error) {
    els.emailError.textContent = error.message;
  } finally {
    setLoading(els.emailSubmit, false);
  }
}

function openGameDialog(auth) {
  state.gameAuthId = auth.id;
  els.gameError.textContent = "";
  showDialogAccount(els.gameAccount, auth);
  els.newMaFileGame.value = auth.game || "";
  els.gameDialog.showModal();
}

async function saveMaFileGame(event) {
  event.preventDefault();
  els.gameError.textContent = "";
  const index = state.vault.authenticators.findIndex((item) => item.id === state.gameAuthId);
  if (index < 0) return;
  const original = state.vault.authenticators[index];
  setLoading(els.gameSubmit, true, t("saveMaFilePassword"));
  try {
    state.vault.authenticators[index] = withUpdatedMaFileGame(original, els.newMaFileGame.value);
    try {
      await saveVault();
    } catch (error) {
      state.vault.authenticators[index] = original;
      throw error;
    }
    renderAll();
    await animateClose(els.gameDialog);
    notify(t("maFileGameSaved"), state.vault.authenticators[index]);
  } catch (error) {
    els.gameError.textContent = error.message;
  } finally {
    setLoading(els.gameSubmit, false);
  }
}

async function decideSteamAction(index, operation) {
  const current = state.actions;
  if (!current || current.busy || !["allow", "cancel"].includes(operation)) return;
  const item = current.items[index];
  const auth = state.vault.authenticators.find((entry) => entry.id === current.authId);
  if (!item || !auth || !item.id || !item.nonce) return;
  current.busy = true;
  const verb = t(operation === "allow" ? "actionsApprove" : "actionsReject");
  let confirmed;
  try {
    confirmed = await askConfirm({
      title: t(operation === "allow" ? "actionsApproveTitle" : "actionsRejectTitle"),
      text: t("actionsConfirmText").replace("{action}", item.headline || item.type_name || t("actionsUnknown")),
      acceptText: verb,
      auth,
    });
  } catch (error) {
    current.busy = false;
    throw error;
  }
  if (!confirmed || state.actions !== current) {
    current.busy = false;
    return;
  }
  els.actionsStatus.textContent = t("actionsLoading");
  els.actionsRefresh.disabled = true;
  els.actionsList.querySelectorAll("button").forEach((button) => { button.disabled = true; });
  try {
    current.accessToken = await resolveMobileAccessToken(auth, {}, saveVault);
    await sendConfirmationAction(auth, current.accessToken, item.id, item.nonce, operation);
    notify(t(operation === "allow" ? "actionsApproved" : "actionsRejected"), auth);
    await loadSteamActions();
  } catch (error) {
    els.actionsStatus.textContent = error.message;
    els.actionsList.querySelectorAll("button").forEach((button) => { button.disabled = false; });
  } finally {
    current.busy = false;
    els.actionsRefresh.disabled = false;
  }
}

const removalServices = { resolveMobileAccessToken, removeAuthenticator: steamRemoveAuthenticator };

function openUnlinkDialog(auth) {
  state.removal = { authId: auth.id, busy: false };
  showDialogAccount(els.unlinkAccount, auth);
  els.unlinkError.textContent = "";
  els.unlinkDialog.showModal();
}

async function completeUnlink() {
  const authId = state.removal?.authId;
  const auth = state.vault.authenticators.find((item) => item.id === authId);
  if (!auth) throw new Error("Аккаунт не найден.");
  await removeSavedAuthenticator(auth, removalServices, saveVault);
  state.vault.authenticators = state.vault.authenticators.filter((item) => item.id !== authId);
  await saveVault();
  renderAll();
  await animateClose(els.unlinkDialog);
  state.removal = null;
  notify(t("unlinkDone"), auth);
}

function resetPasswordVisibility(container) {
  container.querySelectorAll("[data-password]").forEach((button) => {
    const input = document.getElementById(button.dataset.password);
    if (input) input.type = "password";
    button.setAttribute("aria-label", t("showPassword"));
    button.setAttribute("aria-pressed", "false");
  });
}

function bindEvents() {
  $$(".nav-item").forEach((button) =>
    button.addEventListener("click", () => switchView(button.dataset.view)),
  );
  addEventListener("resize", moveSlider);
  document.fonts.ready.then(moveSlider);
  document.addEventListener("settingsclosed", () => requestAnimationFrame(moveSlider));
  $("#addAuthenticatorButton").addEventListener("click", openImportDialog);
  $$("[data-open-add]").forEach((button) =>
    button.addEventListener("click", openImportDialog),
  );
  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value;
    renderAll();
  });
  closeDialog("[data-close-import]", els.importDialog);
  els.importModeButton.addEventListener("click", () => {
    els.importModeButton.classList.add("active");
    els.manualModeButton.classList.remove("active");
  });
  els.manualModeButton.addEventListener("click", async () => {
    await animateClose(els.importDialog);
    openSetupDialog();
  });
  els.maFileInput.addEventListener("change", () => {
    const files = [...els.maFileInput.files];
    els.maFileInput.value = "";
    previewMaFiles(files).catch(
      (error) => (els.importError.textContent = error.message),
    );
  });
  els.selectedFilesList.addEventListener("input", (event) => {
    const id = event.target.dataset.importPassword || event.target.dataset.importEmail || event.target.dataset.importGame;
    const item = state.pendingMaFiles.find((entry) => entry.id === id);
    if (!item) return;
    if (event.target.dataset.importPassword) item.passwordOverride = event.target.value;
    if (event.target.dataset.importEmail) item.emailOverride = event.target.value;
    if (event.target.dataset.importGame) item.gameOverride = event.target.value;
  });
  els.selectedFilesList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-file]");
    if (!button) return;
    state.pendingMaFiles = state.pendingMaFiles.filter((item) => item.id !== button.dataset.removeFile);
    renderSelectedMaFiles();
  });
  els.importDecryptConfirm.addEventListener("click", () =>
    decryptPendingMaFile().catch(
      (error) => (els.importDecryptError.textContent = error.message),
    ),
  );
  els.importForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await addPendingMaFile();
      await animateClose(els.importDialog);
    } catch (error) {
      els.importError.textContent = error.message;
    }
  });
  els.authenticatorsGrid.addEventListener("click", async (event) => {
    const card = event.target.closest("[data-id]");
    if (!card) return;
    const auth = state.vault.authenticators.find(
      (item) => item.id === card.dataset.id,
    );
    if (!auth) return;
    if (event.target.closest("[data-actions]")) {
      openSteamActions(auth);
      return;
    }
    if (event.target.closest("[data-copy-login]")) {
      await navigator.clipboard.writeText(auth.accountName);
      showToast(t("codeCopied"));
      return;
    }
    if (event.target.closest("[data-copy-password]")) {
      if (!auth.password) return;
      await navigator.clipboard.writeText(auth.password);
      showToast(t("codeCopied"));
      return;
    }
    if (!event.target.closest("[data-copy-code]")) return;
    await navigator.clipboard.writeText(
      await generateSteamCode(auth.sharedSecret),
    );
    showToast(t("codeCopied"));
  });
  els.actionsRefresh.addEventListener("click", () => {
    if (!state.actions?.busy && !els.actionsRefresh.classList.contains("is-refreshing")) {
      els.actionsRefresh.classList.add("is-refreshing");
      loadSteamActions(true).finally(() => els.actionsRefresh.classList.remove("is-refreshing"));
    }
  });
  els.actionsList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action-operation]");
    if (!button) return;
    decideSteamAction(Number(button.dataset.actionIndex), button.dataset.actionOperation);
  });
  closeDialog("[data-close-actions]", els.actionsDialog);
  els.actionsDialog.addEventListener("close", () => { state.actions = null; });
  closeDialog("[data-close-edit-choice]", els.editChoiceDialog);
  els.editChoiceDialog.addEventListener("close", () => { state.editAuthId = null; });
  els.editChoiceDialog.addEventListener("click", async (event) => {
    const field = event.target.closest("[data-edit-field]")?.dataset.editField;
    if (!field) return;
    const auth = state.vault.authenticators.find((item) => item.id === state.editAuthId);
    if (!auth) return;
    await animateClose(els.editChoiceDialog);
    if (field === "password") openPasswordDialog(auth);
    if (field === "email") openEmailDialog(auth);
    if (field === "game") openGameDialog(auth);
  });
  closeDialog("[data-close-password]", els.passwordDialog);
  els.passwordDialog.addEventListener("close", () => {
    state.passwordAuthId = null;
    els.passwordForm.reset();
    resetPasswordVisibility(els.passwordDialog);
    els.passwordError.textContent = "";
  });
  els.passwordForm.addEventListener("submit", saveMaFilePassword);
  closeDialog("[data-close-email]", els.emailDialog);
  els.emailDialog.addEventListener("close", () => {
    state.emailAuthId = null;
    els.emailForm.reset();
    els.emailError.textContent = "";
  });
  els.emailForm.addEventListener("submit", saveMaFileEmail);
  closeDialog("[data-close-game]", els.gameDialog);
  els.gameDialog.addEventListener("close", () => {
    state.gameAuthId = null;
    els.gameForm.reset();
    els.gameError.textContent = "";
  });
  els.gameForm.addEventListener("submit", saveMaFileGame);
  els.dataGrid.addEventListener("click", async (event) => {
    const card = event.target.closest("[data-id]");
    if (!card) return;
    const auth = state.vault.authenticators.find(
      (item) => item.id === card.dataset.id,
    );
    if (!auth) return;
    if (event.target.closest("[data-edit-mafile]")) {
      openEditChoiceDialog(auth);
      return;
    }
    if (event.target.closest("[data-recovery]")) {
      const confirmed = await askConfirm({
        title: t("recoveryConfirmTitle"),
        text: t("recoveryConfirmText"),
        acceptText: t("recoveryAction"),
        auth,
      });
      if (!confirmed) return;
      els.recoveryCodeDisplay.dataset.code = auth.revocationCode || "-";
      els.recoveryCodeDisplay.textContent = els.recoveryCodeDisplay.dataset.code;
      els.recoveryVisibilityButton.setAttribute("aria-label", t("hidePassword"));
      els.recoveryVisibilityButton.setAttribute("aria-pressed", "true");
      els.recoveryDialog.showModal();
    }
    if (event.target.closest("[data-download]")) await confirmDownloadMaFile(auth);
    if (event.target.closest("[data-unlink]")) openUnlinkDialog(auth);
    if (event.target.closest("[data-delete]")) {
      const ok = await askConfirm({
        title: t("deleteTitle"),
        text: t("deleteText"),
        acceptText: t("deleteConfirm"),
        auth,
      });
      if (!ok) return;
      state.vault.authenticators = state.vault.authenticators.filter(
        (item) => item.id !== auth.id,
      );
      await saveVault();
      renderAll();
      notify(t("deleted"), auth);
    }
  });
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-password]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const input = document.getElementById(button.dataset.password);
    if (!input) return;
    const shown = input.type === "password";
    input.type = shown ? "text" : "password";
    button.setAttribute("aria-label", t(shown ? "hidePassword" : "showPassword"));
    button.setAttribute("aria-pressed", String(shown));
  }, true);
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-copy-field]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const input = document.getElementById(button.dataset.copyField);
    if (!input) return;
    if (!input.value) { showToast(t("emptyFieldCopy")); return; }
    try {
      await navigator.clipboard.writeText(input.value);
      showToast(t("codeCopied"));
    } catch (error) {
      showToast(error.message);
    }
  });
  $$(`[data-close-setup]`).forEach((button) =>
    button.addEventListener("click", closeSetupDialog),
  );
  $$(`[data-setup-back]`).forEach((button) =>
    button.addEventListener("click", () => setupShowStep("login")),
  );
  els.setupLoginForm.addEventListener("submit", handleSetupLogin);
  els.setupRestorePrevious.addEventListener("click", fillPreviousSetupDraft);
  els.setupResendBtn.addEventListener("click", () =>
    handleSetupResend().catch((error) => showToast(error.message)),
  );
  els.setupGuardForm.addEventListener("submit", handleSetupGuard);
  els.setupSmsForm.addEventListener("submit", handleSetupSms);
  els.setupDownloadMaFile.addEventListener("click", () =>
    handleSetupDownloadMaFile().catch((error) => showToast(error.message)),
  );
  els.setupDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeSetupDialog();
  });

  els.languageButton.addEventListener("click", () => {
    els.languageSearch.value = "";
    renderLanguageList();
  });
  els.languageSearch.addEventListener("input", renderLanguageList);
  els.languageList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-lang]");
    if (!button) return;
    setLanguage(button.dataset.lang);
    $('#languageMenu [data-menu-close]').click();
  });
  closeDialog("[data-close-recovery]", els.recoveryDialog);
  els.recoveryVisibilityButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const shown = els.recoveryVisibilityButton.getAttribute("aria-pressed") === "true";
    els.recoveryCodeDisplay.textContent = shown ? "••••••" : els.recoveryCodeDisplay.dataset.code;
    els.recoveryVisibilityButton.setAttribute("aria-label", t(shown ? "showPassword" : "hidePassword"));
    els.recoveryVisibilityButton.setAttribute("aria-pressed", String(!shown));
  });
  els.recoveryDialog.addEventListener("close", () => {
    els.recoveryCodeDisplay.textContent = "";
    delete els.recoveryCodeDisplay.dataset.code;
  });
  els.recoveryCopyBtn.addEventListener("click", async () => {
    await navigator.clipboard.writeText(
      els.recoveryCodeDisplay.dataset.code || "",
    );
    showToast(t("codeCopied"));
  });
  const copyAccountBadge = async (badge) => {
    try {
      await navigator.clipboard.writeText(badge.dataset.copyAccount);
      showToast(t("codeCopied"));
    } catch (error) {
      showToast(error.message);
    }
  };
  document.addEventListener("click", (event) => {
    const badge = event.target.closest(".actions-account[data-copy-account]");
    if (badge && (window.getSelection()?.isCollapsed ?? true)) copyAccountBadge(badge);
  });
  document.addEventListener("keydown", (event) => {
    const badge = event.target.closest(".actions-account[data-copy-account]");
    if (!badge || !["Enter", " "].includes(event.key)) return;
    event.preventDefault();
    copyAccountBadge(badge);
  });
  document.addEventListener("copy", (event) => {
    const editable = event.target instanceof Element
      ? event.target.closest("input, textarea, [contenteditable='true']") : null;
    if (editable) {
      if (["languageSearch", "searchInput"].includes(editable.id)) event.preventDefault();
      return;
    }
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) { event.preventDefault(); return; }
    const allowed = ".selectable, #recoveryCodeDisplay, .setup-recovery-code, #setupSmsAccountBadge strong, #setupSmsAccountBadge span, #setupDoneInfo strong, #setupDoneInfo .setup-done-row span:nth-child(2)";
    const elementOf = (node) => node instanceof Element ? node : node?.parentElement;
    const anchor = elementOf(selection.anchorNode)?.closest(allowed);
    const focus = elementOf(selection.focusNode)?.closest(allowed);
    if (!anchor || anchor !== focus) event.preventDefault();
  });
  els.confirmCancelButton.addEventListener("click", () => finishConfirm(false));
  els.confirmAcceptButton.addEventListener("click", () => {
    if (els.confirmAcceptButton.dataset.kind === "download") {
      const resolver = state.confirmResolver;
      const action = state.confirmAcceptAction;
      state.confirmResolver = null;
      state.confirmAcceptAction = null;
      els.confirmDialog.close();
      // Open the native picker during this click, before resolving the modal.
      let save;
      try { save = action(); }
      catch (error) { save = Promise.reject(error); }
      Promise.resolve(save).then(
        () => resolver?.(true),
        (error) => { showToast(error.message); resolver?.(false); },
      );
      return;
    }
    finishConfirm(true);
  });
  els.confirmDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    finishConfirm(false);
  });
  els.unlinkConfirmForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.removal || state.removal.busy) return;
    state.removal.busy = true;
    els.unlinkError.textContent = "";
    setLoading(els.unlinkConfirmSubmit, true, t("unlinkProgress"));
    try {
      await completeUnlink();
    } catch (error) {
      els.unlinkError.textContent = error.message;
    } finally {
      if (state.removal) state.removal.busy = false;
      setLoading(els.unlinkConfirmSubmit, false);
    }
  });
  closeDialog("[data-close-unlink]", els.unlinkDialog);
  els.unlinkDialog.addEventListener("close", () => { state.removal = null; });
  $$("dialog.dialog").forEach((dialog) => {
    if (dialog === els.setupDialog || dialog === els.confirmDialog) return;
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      animateClose(dialog);
    });
  });
}

// Каждое предложение описания показывается отдельной строкой с • (сам знак рисует CSS).
function splitSentences(node) {
  if (node.querySelector(".bullet")) return;
  const text = node.textContent.trim();
  if (!text) return;
  node.replaceChildren(...text.split(/(?<=[.!?…])\s+(?=[\p{Lu}\p{Lo}\d«"])/u).flatMap((sentence) => {
    const line = document.createElement("span");
    line.className = "bullet";
    line.textContent = sentence;
    return [line, " "];
  }));
}
for (const node of $$(".dialog-note")) {
  new MutationObserver(() => splitSentences(node)).observe(node, { childList: true, characterData: true, subtree: true });
  splitSentences(node);
}

bindEvents();
enterView($("#authenticatorsView"));
setLanguage(state.language);
loadVault()
  .then(() => {
    renderAll();
    startTicker();
  })
  .catch((error) => showToast(error.message));

