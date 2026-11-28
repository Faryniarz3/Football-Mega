/**
 * Encrypts platform logins (ESPN cookies, Yahoo refresh tokens, Kalshi keys) before they hit the DB.
 * AES-256-GCM via WebCrypto (built into Workers). Format: "v1.<iv b64>.<ciphertext b64>".
 * The version prefix lets us rotate keys/algorithms later without breaking stored rows.
 * `aad` binds a ciphertext to its row (pass the connection id) so blobs can't be swapped between rows.
 */

const VERSION = "v1";

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function importKey(base64Key: string): Promise<CryptoKey> {
  const raw = fromB64(base64Key);
  if (raw.length !== 32) throw new Error("CREDENTIALS_KEY must be 32 bytes (base64-encoded)");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptJson(key: CryptoKey, value: unknown, aad: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(value));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(aad) },
    key,
    data,
  );
  return `${VERSION}.${toB64(iv)}.${toB64(new Uint8Array(ct))}`;
}

export async function decryptJson<T>(key: CryptoKey, blob: string, aad: string): Promise<T> {
  const [version, ivB64, ctB64] = blob.split(".");
  if (version !== VERSION || !ivB64 || !ctB64) throw new Error("Unsupported credentials format");
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64(ivB64), additionalData: new TextEncoder().encode(aad) },
    key,
    fromB64(ctB64),
  );
  return JSON.parse(new TextDecoder().decode(pt)) as T;
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
