// ─── RSA PKCS#1 v1.5 encryption (BigInt, no external deps) ───────────────────

function hexToBigInt(hex) {
  return BigInt("0x" + hex);
}

function bigIntToBytes(n, length) {
  const bytes = new Uint8Array(length);
  let temp = n;
  for (let i = length - 1; i >= 0; i--) {
    bytes[i] = Number(temp & 0xffn);
    temp >>= 8n;
  }
  return bytes;
}

function modPow(base, exp, mod) {
  let result = 1n;
  base = base % mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    exp >>= 1n;
    base = (base * base) % mod;
  }
  return result;
}

function pkcs1v15Pad(message, keyLength) {
  const paddingLength = keyLength - message.length - 3;
  if (paddingLength < 8)
    throw new Error("Пароль слишком длинный для RSA-ключа Steam.");
  const padding = new Uint8Array(paddingLength);
  let filled = 0;
  while (filled < paddingLength) {
    const rand = new Uint8Array(paddingLength - filled);
    crypto.getRandomValues(rand);
    for (const byte of rand) {
      if (byte !== 0 && filled < paddingLength) padding[filled++] = byte;
    }
  }
  const result = new Uint8Array(keyLength);
  result[0] = 0x00;
  result[1] = 0x02;
  result.set(padding, 2);
  result[2 + paddingLength] = 0x00;
  result.set(message, 3 + paddingLength);
  return result;
}

export function rsaEncrypt(modHex, expHex, message) {
  const n = hexToBigInt(modHex);
  const e = hexToBigInt(expHex);
  const keyLength = Math.ceil(modHex.length / 2);
  const messageBytes = new TextEncoder().encode(message);
  const padded = pkcs1v15Pad(messageBytes, keyLength);
  const m = padded.reduce((acc, byte) => (acc << 8n) | BigInt(byte), 0n);
  const c = modPow(m, e, n);
  const encrypted = bigIntToBytes(c, keyLength);
  return btoa(String.fromCharCode(...encrypted));
}

// ─── Steam API helpers ────────────────────────────────────────────────────────

const API = "https://api.steampowered.com";

async function post(url, params) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent":
        "Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
      Origin: "https://steamcommunity.com",
      Referer: "https://steamcommunity.com/",
    },
    body: new URLSearchParams(params).toString(),
  });
  if (!response.ok) {
    let body = "";
    try {
      body = await response.text();
    } catch (_) {}
    throw new Error(
      `Steam вернул ошибку ${response.status}${body ? ": " + body.slice(0, 120) : ""}`,
    );
  }
  return response.json();
}

async function get(url, params) {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, {
    headers: { "User-Agent": "Valve/Steam HTTP Client 1.0" },
  });
  if (!response.ok) throw new Error(`Steam вернул ошибку ${response.status}`);
  return response.json();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Public API functions ─────────────────────────────────────────────────────

export async function getRsaKey(accountName) {
  const data = await get(
    `${API}/IAuthenticationService/GetPasswordRSAPublicKey/v1/`,
    { account_name: accountName },
  );
  const r = data?.response;
  if (!r?.publickey_mod)
    throw new Error("Не удалось получить RSA-ключ. Проверьте логин Steam.");
  return r;
}

export async function beginAuthSession(
  accountName,
  encryptedPassword,
  encryptionTimestamp,
) {
  const data = await post(
    `${API}/IAuthenticationService/BeginAuthSessionViaCredentials/v1/`,
    {
      account_name: accountName,
      encrypted_password: encryptedPassword,
      encryption_timestamp: encryptionTimestamp,
      remember_login: "1",
      platform_type: "3",
      persistence: "1",
      website_id: "Mobile",
      device_friendly_name: "Steam Mobile Authenticator",
      language: "0",
      qos_level: "2",
    },
  );
  const r = data?.response;
  if (!r?.client_id) {
    throw new Error(r?.extended_error_message || "Неверный логин или пароль.");
  }
  return r;
}

// resend: re-initiate auth session with stored credentials to trigger new email code
export async function resendEmailCode(
  accountName,
  encryptedPassword,
  encryptionTimestamp,
) {
  return beginAuthSession(accountName, encryptedPassword, encryptionTimestamp);
}

// codeType: 2=email, 3=totp
export async function submitGuardCode(clientId, steamId, code, codeType) {
  await post(
    `${API}/IAuthenticationService/UpdateAuthSessionWithSteamGuardCode/v1/`,
    {
      client_id: clientId,
      steamid: steamId,
      code: code.trim().toUpperCase(),
      code_type: String(codeType),
    },
  );
}

export async function pollForToken(clientId, requestId, maxAttempts = 20) {
  for (let i = 0; i < maxAttempts; i++) {
    const data = await post(
      `${API}/IAuthenticationService/PollAuthSessionStatus/v1/`,
      {
        client_id: clientId,
        request_id: requestId,
      },
    );
    const r = data?.response;
    if (r?.access_token) return r;
    if (i < maxAttempts - 1) await sleep(2000);
  }
  throw new Error(
    "Превышено время ожидания ответа от Steam (40 сек). Попробуйте снова.",
  );
}

export function generateDeviceId() {
  const uuid = crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `android:${uuid}`;
}

export async function getServerTime() {
  try {
    const data = await post(`${API}/ITwoFactorService/QueryTime/v1/`, {});
    return data?.response?.server_time || String(Math.floor(Date.now() / 1000));
  } catch (_) {
    return String(Math.floor(Date.now() / 1000));
  }
}

export async function addAuthenticator(accessToken, steamId, deviceId) {
  const serverTime = await getServerTime();
  const data = await post(`${API}/ITwoFactorService/AddAuthenticator/v1/`, {
    access_token: accessToken,
    steamid: steamId,
    authenticator_time: serverTime,
    device_identifier: deviceId,
    sms_phone_id: "1",
    http_timeout: "50",
  });
  const r = data?.response;
  const status = r?.status;
  if (!r?.shared_secret) {
    if (status === 2)
      throw new Error(
        "На этом аккаунте уже настроен мобильный аутентификатор.",
      );
    if (status === 84)
      throw new Error(
        "К аккаунту не привязан номер телефона. Добавьте телефон в настройках Steam (Account Security → Add a Phone Number).",
      );
    if (status === 29)
      throw new Error(
        "Слишком много попыток. Подождите несколько минут и попробуйте снова.",
      );
    throw new Error(
      `Ошибка AddAuthenticator (status=${status ?? "?"}). Возможно, аккаунт не имеет привязанного телефона.`,
    );
  }
  return r;
}

export async function removeAuthenticator(
  accessToken,
  steamId,
  revocationCode,
) {
  const data = await post(`${API}/ITwoFactorService/RemoveAuthenticator/v1/`, {
    access_token: accessToken,
    steamid: steamId,
    revocation_code: revocationCode,
    revocation_reason: "1",
    steamguard_scheme: "2",
  });
  const r = data?.response;
  if (!r?.success) {
    throw new Error(
      `Не удалось отвязать аутентификатор (status=${r?.success ?? "?"}). Проверьте код восстановления.`,
    );
  }
  return r;
}

export async function finalizeAuthenticator(
  accessToken,
  steamId,
  sharedSecret,
  smsCode,
) {
  const { generateSteamCode } = await import("./steam-коды.js");
  let lastError = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const serverTime = await getServerTime();
    const offsetMs = attempt * 30000;
    const totpCode = await generateSteamCode(
      sharedSecret,
      parseInt(serverTime) * 1000 + offsetMs,
    );

    const data = await post(
      `${API}/ITwoFactorService/FinalizeAddAuthenticator/v1/`,
      {
        access_token: accessToken,
        steamid: steamId,
        authenticator_code: totpCode,
        authenticator_time: serverTime,
        activation_code: smsCode.trim(),
      },
    );
    const r = data?.response;
    const status = r?.status;

    if (r?.success) return r;
    if (status === 89) {
      throw new Error("Неверный SMS-код. Проверьте код и попробуйте снова.");
    }
    if (status === 88) {
      throw new Error(
        "Время действия SMS-кода истекло. Запросите новый код и попробуйте снова.",
      );
    }
    // status 85 = "want more" — wrong TOTP code but SMS is ok, retry with next time slot
    if (status !== 85) {
      lastError = new Error(`Ошибка финализации (status=${status ?? "?"}).`);
      break;
    }
    lastError = new Error(
      "Не удалось синхронизировать время с серверами Steam. Попробуйте ещё раз.",
    );
  }
  throw lastError || new Error("Финализация не удалась.");
}

// ─── Steam Guard Confirmations ────────────────────────────────────────────────

async function hmacSha1Bytes(keyBytes, dataBuffer) {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, dataBuffer);
  return new Uint8Array(sig);
}

function base64ToBytes(b64) {
  const bin = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function bytesToBase64url(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

async function generateConfKey(identitySecret, time, tag) {
  const keyBytes = base64ToBytes(identitySecret);
  const tagBytes = new TextEncoder().encode(tag);
  const buf = new ArrayBuffer(8 + tagBytes.length);
  const view = new DataView(buf);
  view.setUint32(0, 0, false);
  view.setUint32(4, time, false);
  tagBytes.forEach((b, i) => view.setUint8(8 + i, b));
  const sig = await hmacSha1Bytes(keyBytes, buf);
  return bytesToBase64url(sig);
}

async function getSteamTimeForConf() {
  try {
    return await getServerTime();
  } catch {
    return Math.floor(Date.now() / 1000);
  }
}

function tokenClaims(token) {
  try {
    const part = String(token).split(".")[1];
    if (!part) return null;
    return JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
  } catch (_) {
    return null;
  }
}

function isUsableMobileToken(token, steamId) {
  const claims = tokenClaims(token);
  const audience = claims?.aud;
  return claims?.sub === String(steamId)
    && (Array.isArray(audience) ? audience.includes("mobile") : audience === "mobile")
    && Number(claims.exp) > Math.floor(Date.now() / 1000) + 60;
}

function requireMobileToken(token, steamId) {
  const claims = tokenClaims(token);
  if (claims?.sub !== String(steamId)) throw new Error("Токен принадлежит другому Steam-аккаунту.");
  if (!isUsableMobileToken(token, steamId)) throw new Error("Мобильная сессия Steam истекла. Нужен вход по сохранённому паролю.");
}

function confirmationResponseError(data, fallback) {
  const error = new Error(data.needauth
    ? "Сессия Steam истекла. Обновите действия для повторного входа."
    : data.message || fallback);
  if (data.needauth) error.code = "STEAM_SESSION_EXPIRED";
  return error;
}

export async function generateAccessTokenForApp(refreshToken, steamId) {
  const data = await post(`${API}/IAuthenticationService/GenerateAccessTokenForApp/v1/`, {
    refresh_token: refreshToken,
    steamid: steamId,
    renewal_type: "0",
  });
  if (!data?.response?.access_token) throw new Error("Steam не выдал мобильный токен.");
  return data.response.access_token;
}

export async function resolveMobileAccessToken(account, services = {}, onUpdate = async () => {}) {
  const deps = {
    getRsaKey, rsaEncrypt, beginAuthSession, submitGuardCode, getServerTime,
    pollForToken, generateAccessTokenForApp,
    ...services,
  };
  const steamId = String(account.steamId || "");
  if (!steamId) throw new Error("У аккаунта не указан SteamID. Добавьте maFile с идентификатором Steam.");
  const originalSession = account.maFileData?.Session || {};
  const access = originalSession.AccessToken || originalSession.access_token;
  if (isUsableMobileToken(access, steamId)) return access;

  let refresh = originalSession.RefreshToken || originalSession.refresh_token;
  const refreshClaims = tokenClaims(refresh);
  if (refreshClaims?.sub === steamId &&
      (Array.isArray(refreshClaims.aud) ? refreshClaims.aud.includes("mobile") : refreshClaims.aud === "mobile") &&
      Number(refreshClaims.exp) > Math.floor(Date.now() / 1000) + 60) {
    try {
      const refreshed = await deps.generateAccessTokenForApp(refresh, steamId);
      requireMobileToken(refreshed, steamId);
      account.maFileData ||= {};
      account.maFileData.Session = { ...originalSession, AccessToken: refreshed, RefreshToken: refresh };
      await onUpdate();
      return refreshed;
    } catch (_) {
      // A revoked refresh token can be replaced by a fresh password login below.
    }
  }

  if (!account.password)
    throw new Error("Для этого аккаунта нет действующей сессии Steam и сохранённого пароля. Добавьте пароль в maFile и импортируйте его снова.");
  if (!account.sharedSecret)
    throw new Error("У аккаунта нет shared_secret для автоматического входа.");
  const rsa = await deps.getRsaKey(account.accountName);
  const encrypted = deps.rsaEncrypt(rsa.publickey_mod, rsa.publickey_exp, account.password);
  const login = await deps.beginAuthSession(account.accountName, encrypted, rsa.timestamp);
  if (String(login.steamid) !== steamId)
    throw new Error("Steam ответил от имени другого Steam-аккаунта. Действие остановлено.");
  const guards = login.allowed_confirmations || [];
  if (guards.some((item) => Number(item.confirmation_type) === 3)) {
    const { generateSteamCode } = await import("./steam-коды.js");
    const serverTime = await deps.getServerTime();
    const code = await (deps.generateSteamCode || generateSteamCode)(account.sharedSecret, Number(serverTime) * 1000);
    await deps.submitGuardCode(login.client_id, steamId, code, 3);
  } else if (guards.some((item) => Number(item.confirmation_type) === 2)) {
    throw new Error("Steam запросил код из письма. Автоматический вход сейчас невозможен.");
  } else if (guards.length) {
    throw new Error("Steam запросил подтверждение входа на другом устройстве. Автоматический вход сейчас невозможен.");
  }
  const result = await deps.pollForToken(login.client_id, login.request_id);
  refresh = result.refresh_token || refresh;
  let freshAccess = result.access_token;
  if (!isUsableMobileToken(freshAccess, steamId) && refresh)
    freshAccess = await deps.generateAccessTokenForApp(refresh, steamId);
  requireMobileToken(freshAccess, steamId);
  account.maFileData ||= {};
  account.maFileData.Session = { ...originalSession, AccessToken: freshAccess, RefreshToken: refresh || "" };
  await onUpdate();
  return freshAccess;
}

async function fetchWithAccountSession(url, steamId, accessToken) {
  requireMobileToken(accessToken, steamId);
  const dnr = globalThis.chrome?.declarativeNetRequest;
  if (!dnr?.updateSessionRules || !globalThis.chrome?.runtime?.id)
    throw new Error("Нет доступа к отдельной сессии Steam. Перезагрузите расширение.");
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const ruleId = (crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff) || 1;
  const requestUrl = new URL(url);
  requestUrl.searchParams.set("bl-SteamAuth_request", nonce);
  const rule = {
    id: ruleId,
    priority: 1,
    action: {
      type: "modifyHeaders",
      requestHeaders: [{
        header: "cookie",
        operation: "set",
        value: `steamLoginSecure=${encodeURIComponent(`${steamId}||${accessToken}`)}`,
      }],
    },
    condition: {
      urlFilter: `bl-SteamAuth_request=${nonce}`,
      requestDomains: ["steamcommunity.com"],
      initiatorDomains: [chrome.runtime.id],
      resourceTypes: ["xmlhttprequest"],
    },
  };
  await dnr.updateSessionRules({ addRules: [rule] });
  try {
    return await fetch(requestUrl.toString(), { credentials: "omit", cache: "no-store" });
  } finally {
    await dnr.updateSessionRules({ removeRuleIds: [ruleId] });
  }
}

async function confirmationDeviceId(account) {
  if (account.deviceId) return account.deviceId;
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(String(account.steamId)));
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 32);
  return `android:${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function getConfirmations(account, accessToken) {
  const { steamId, identitySecret } = account;
  requireMobileToken(accessToken, steamId);
  if (!identitySecret) throw new Error("У аккаунта нет identity_secret для подтверждений.");
  const time = await getSteamTimeForConf();
  const confKey = await generateConfKey(identitySecret, time, "conf");
  const response = await fetchWithAccountSession(
    `https://steamcommunity.com/mobileconf/getlist?` +
      new URLSearchParams({
        p: await confirmationDeviceId(account),
        a: steamId,
        k: confKey,
        t: time,
        m: "react",
        tag: "conf",
      }),
    steamId,
    accessToken,
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (!data.success)
    throw confirmationResponseError(data, "Не удалось получить подтверждения.");
  return Array.isArray(data.conf) ? data.conf : [];
}

export async function sendConfirmationAction(account, accessToken, confId, confNonce, action) {
  const { steamId, identitySecret } = account;
  requireMobileToken(accessToken, steamId);
  if (!identitySecret) throw new Error("У аккаунта нет identity_secret для подтверждений.");
  if (!confId || !confNonce || !["allow", "cancel"].includes(action))
    throw new Error("Некорректное действие подтверждения.");
  const time = await getSteamTimeForConf();
  const confKey = await generateConfKey(identitySecret, time, action);
  const response = await fetchWithAccountSession(
    `https://steamcommunity.com/mobileconf/ajaxop?` + new URLSearchParams({
      op: action,
      p: await confirmationDeviceId(account),
      a: steamId,
      k: confKey,
      t: time,
      m: "react",
      tag: action,
      cid: confId,
      ck: confNonce,
    }),
    steamId,
    accessToken,
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (!data.success) throw confirmationResponseError(data, "Ошибка действия.");
}
