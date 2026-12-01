const DATABASE = "bl-SteamAuth-save-location";
const STORE = "handles";
const LAST_MAFILE = "last-mafile";

// Call this from the button's click handler, before any animation or awaited task.
export function startMaFileSaveOnClick(save) {
  return save();
}

export function maFileSavePickerOptions(filename, previousHandle) {
  return {
    id: "bl-SteamAuth-mafile",
    suggestedName: filename,
    ...(previousHandle ? { startIn: previousHandle } : {}),
  };
}

function openDatabase(indexedDB) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadMaFileSaveHandle(indexedDB) {
  const db = await openDatabase(indexedDB);
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(LAST_MAFILE);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function rememberMaFileSaveHandle(indexedDB, handle) {
  const db = await openDatabase(indexedDB);
  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore(STORE).put(handle, LAST_MAFILE);
    });
  } finally {
    db.close();
  }
}
