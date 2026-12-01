const APP_URL = chrome.runtime.getURL("расширение/страницы/главная.html");
let appWindowId = null;
let openingApp = null;

async function openAppWindow() {
  if (openingApp) return openingApp;
  openingApp = (async () => {
    if (appWindowId !== null) {
      try {
        await chrome.windows.update(appWindowId, { focused: true });
        return appWindowId;
      } catch (_) {
        appWindowId = null;
      }
    }

    const created = await chrome.windows.create({
      url: APP_URL,
      type: "popup",
      width: 1180,
      height: 790,
      focused: true,
    });
    appWindowId = created.id ?? null;
    return appWindowId;
  })();
  try {
    return await openingApp;
  } finally {
    openingApp = null;
  }
}

chrome.action.onClicked.addListener(() =>
  openAppWindow().catch((error) => console.error("Не удалось открыть bl-SteamAuth:", error)),
);
chrome.windows.onRemoved.addListener((windowId) => {
  if (windowId === appWindowId) appWindowId = null;
});
