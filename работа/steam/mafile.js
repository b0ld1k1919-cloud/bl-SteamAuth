import { base64ToBytes } from "./steam-коды.js";

function pick(source, ...keys) {
  for (const key of keys) {
    if (source?.[key] !== undefined && source?.[key] !== null)
      return source[key];
  }
  return "";
}

function cleanText(value) {
  return String(value ?? "").trim();
}

export function parseMaFileText(text, options = {}) {
  let parsed;
  try {
    parsed = JSON.parse(String(text));
  } catch (_) {
    throw new Error("maFile содержит некорректный JSON.");
  }

  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
    throw new Error("maFile должен содержать один объект аутентификатора.");
  }

  const accountName =
    cleanText(options.loginOverride) ||
    cleanText(pick(parsed, "account_name", "AccountName", "accountName"));
  const password = String(
    options.passwordOverride ?? pick(parsed, "password", "Password", "steam_password", "steamPassword"),
  );
  const email = cleanText(options.emailOverride ?? pick(parsed, "email", "Email", "steam_email", "steamEmail"));
  const game = cleanText(options.gameOverride ?? pick(parsed, "game", "Game"));
  const sharedSecret = cleanText(
    pick(parsed, "shared_secret", "SharedSecret", "sharedSecret"),
  );
  const identitySecret = cleanText(
    pick(parsed, "identity_secret", "IdentitySecret", "identitySecret"),
  );
  const revocationCode = (
    cleanText(options.recoveryOverride) ||
    cleanText(
      pick(parsed, "revocation_code", "RevocationCode", "revocationCode"),
    )
  ).toUpperCase();
  const deviceId = cleanText(pick(parsed, "device_id", "DeviceID", "deviceId"));
  const steamId = cleanText(
    pick(parsed, "SteamID", "steamid", "steam_id", "steamId"),
  );
  const enrolled = pick(parsed, "fully_enrolled", "fullyEnrolled", "FullyEnrolled");

  if (!accountName) throw new Error("Не удалось определить логин Steam.");
  if (!sharedSecret) throw new Error("В maFile отсутствует shared_secret.");
  base64ToBytes(sharedSecret);
  if (identitySecret) base64ToBytes(identitySecret);

  return {
    accountName,
    password,
    email,
    game,
    steamId,
    deviceId,
    sharedSecret,
    identitySecret,
    revocationCode,
    fullyEnrolled: enrolled === "" ? true : Boolean(enrolled),
    maFileData: parsed,
    importedAt: new Date().toISOString(),
  };
}

export function buildMaFile(authenticator) {
  const rest = { ...(authenticator.maFileData || {}) };
  const game = cleanText(authenticator.game ?? pick(rest, "game", "Game"));
  for (const key of [
    "account_name", "AccountName", "accountName", "password", "Password",
    "steam_password", "steamPassword", "email", "Email", "steam_email", "steamEmail", "game", "Game", "shared_secret", "SharedSecret", "sharedSecret",
    "revocation_code", "RevocationCode", "revocationCode", "identity_secret",
    "IdentitySecret", "identitySecret", "device_id", "DeviceID", "deviceId",
    "SteamID", "steamid", "steam_id", "steamId", "fully_enrolled",
    "fullyEnrolled", "FullyEnrolled", "Session",
  ]) delete rest[key];
  return {
    account_name: authenticator.accountName,
    password: authenticator.password || "",
    shared_secret: authenticator.sharedSecret,
    revocation_code: authenticator.revocationCode || "",
    email: authenticator.email || "",
    identity_secret: authenticator.identitySecret || "",
    game,
    device_id: authenticator.deviceId || "",
    SteamID: authenticator.steamId || "",
    fully_enrolled: authenticator.fullyEnrolled ?? true,
    Session: authenticator.maFileData?.Session ?? null,
    ...rest,
  };
}

export function withUpdatedMaFilePassword(authenticator, newPassword) {
  if (typeof newPassword !== "string" || !newPassword.trim())
    throw new Error("Введите новый пароль Steam.");
  const maFileData = { ...(authenticator.maFileData || {}) };
  for (const key of ["password", "Password", "steam_password", "steamPassword"])
    delete maFileData[key];
  maFileData.password = newPassword;
  return { ...authenticator, password: newPassword, maFileData };
}

export function withUpdatedMaFileEmail(authenticator, newEmail) {
  const email = String(newEmail ?? "").trim();
  const maFileData = { ...(authenticator.maFileData || {}) };
  for (const key of ["email", "Email", "steam_email", "steamEmail"])
    delete maFileData[key];
  maFileData.email = email;
  return { ...authenticator, email, maFileData };
}

export function withUpdatedMaFileGame(authenticator, newGame) {
  const game = cleanText(newGame);
  const maFileData = { ...(authenticator.maFileData || {}) };
  delete maFileData.game;
  delete maFileData.Game;
  maFileData.game = game;
  return { ...authenticator, game, maFileData };
}

export function createAuthenticatorFromSteamResponse(setup, response, id) {
  return {
    id,
    accountName: response.account_name || setup.accountName,
    password: setup.password || "",
    email: setup.email || "",
    game: cleanText(setup.game),
    steamId: setup.steamId || "",
    deviceId: setup.deviceId,
    sharedSecret: response.shared_secret,
    identitySecret: response.identity_secret || "",
    revocationCode: (response.revocation_code || "").toUpperCase(),
    fullyEnrolled: true,
    maFileData: {
      ...response,
      Session: setup.accessToken || setup.refreshToken
        ? { AccessToken: setup.accessToken || "", RefreshToken: setup.refreshToken || "" }
        : null,
    },
    importedAt: new Date().toISOString(),
  };
}

// ─── Encrypted maFile ─────────────────────────────────────────────────────────

async function deriveMaFileKey(password, salt) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

const toB64 = (arr) => btoa(String.fromCharCode(...arr));
const fromB64 = (s) =>
  new Uint8Array(
    atob(s)
      .split("")
      .map((c) => c.charCodeAt(0)),
  );

export async function encryptMaFile(maFileObj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveMaFileKey(password, salt);
  const data = new TextEncoder().encode(JSON.stringify(maFileObj));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data),
  );
  return {
    _encrypted: true,
    version: 1,
    salt: toB64(salt),
    iv: toB64(iv),
    data: toB64(encrypted),
  };
}

export async function decryptMaFile(encryptedObj, password) {
  const salt = fromB64(encryptedObj.salt);
  const iv = fromB64(encryptedObj.iv);
  const data = fromB64(encryptedObj.data);
  const key = await deriveMaFileKey(password, salt);
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      data,
    );
    return JSON.parse(new TextDecoder().decode(decrypted));
  } catch (_) {
    throw new Error("Неверный пароль для maFile.");
  }
}

export function isMaFileEncrypted(obj) {
  return obj?._encrypted === true && obj?.version === 1;
}
