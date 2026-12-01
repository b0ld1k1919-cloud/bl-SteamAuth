const STEAM_CHARS = "23456789BCDFGHJKMNPQRTVWXY";

function normalizeBase64(value) {
  const compact = String(value ?? "")
    .trim()
    .replace(/\s+/g, "");
  const normalized = compact.replace(/-/g, "+").replace(/_/g, "/");
  return normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
}

export function base64ToBytes(value) {
  const normalized = normalizeBase64(value);
  let binary;
  try {
    binary = atob(normalized);
  } catch (_) {
    throw new Error("Некорректный shared_secret: ожидается Base64-строка.");
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  if (bytes.length < 10)
    throw new Error("shared_secret выглядит слишком коротким.");
  return bytes;
}

function writeUint64BE(value) {
  const out = new Uint8Array(8);
  let current = BigInt(value);
  for (let i = 7; i >= 0; i -= 1) {
    out[i] = Number(current & 0xffn);
    current >>= 8n;
  }
  return out;
}

export async function generateSteamCode(
  sharedSecret,
  timestampMs = Date.now(),
) {
  const keyData = base64ToBytes(sharedSecret);
  const timeSlice = Math.floor(timestampMs / 1000 / 30);
  const message = writeUint64BE(timeSlice);
  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  const offset = digest[digest.length - 1] & 0x0f;
  let fullCode =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  let code = "";
  for (let i = 0; i < 5; i += 1) {
    code += STEAM_CHARS[fullCode % STEAM_CHARS.length];
    fullCode = Math.floor(fullCode / STEAM_CHARS.length);
  }
  return code;
}

export function getRemainingSeconds(timestampMs = Date.now()) {
  return 30 - (Math.floor(timestampMs / 1000) % 30);
}
