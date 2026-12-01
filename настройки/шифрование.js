import { tr } from "./переводы.js";
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const ITERATIONS = 310000;

function bytesToBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: ITERATIONS,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptVault(vault, password, existingSaltBase64 = null) {
  const salt = existingSaltBase64
    ? base64ToBytes(existingSaltBase64)
    : crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const plaintext = encoder.encode(JSON.stringify(vault));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext),
  );

  return {
    version: 2,
    kdf: "PBKDF2-SHA256",
    iterations: ITERATIONS,
    cipher: "AES-256-GCM",
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    payload: bytesToBase64(encrypted),
    updatedAt: new Date().toISOString(),
  };
}

export async function decryptVault(record, password) {
  try {
    const salt = base64ToBytes(record.salt);
    const iv = base64ToBytes(record.iv);
    const payload = base64ToBytes(record.payload);
    const key = await deriveKey(password, salt);
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      payload,
    );
    const parsed = JSON.parse(decoder.decode(decrypted));

    if (
      Array.isArray(parsed?.accounts) &&
      !Array.isArray(parsed?.authenticators)
    ) {
      parsed.authenticators = parsed.accounts;
      delete parsed.accounts;
    }

    if (!parsed || !Array.isArray(parsed.authenticators)) {
      throw new Error(tr("errVaultShape"));
    }
    return parsed;
  } catch (_) {
    throw new Error(tr("errVault"));
  }
}
