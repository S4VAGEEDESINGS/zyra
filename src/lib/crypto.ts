const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const PBKDF2_ITERATIONS = 210_000;
export const PIN_ITERATIONS = PBKDF2_ITERATIONS;

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function bufToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function base64ToUint8Array(b64: string): Uint8Array {
  return base64ToBytes(b64);
}

export function randomBytes(length: number): Uint8Array {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return arr;
}

export function randomSalt(): string {
  return toHex(randomBytes(16).buffer as ArrayBuffer);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function pbkdf2Hash(
  secret: string,
  salt: string,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<string> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt) as unknown as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    256,
  );
  return bufToBase64(bits);
}

/** Legacy single-round SHA-256 PIN hash (kept only to migrate old installs). */
async function legacyHashPin(pin: string, salt: string): Promise<string> {
  const data = encoder.encode(`zyra:${salt}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(digest);
}

/** PBKDF2-SHA256 PIN hash (210k iterations) for new PINs. */
export async function hashPin(
  pin: string,
  salt: string,
  iterations: number = PIN_ITERATIONS,
): Promise<string> {
  return pbkdf2Hash(`zyra:pin:${salt}:${pin}`, salt, iterations);
}

export function isLegacyPinHash(hash: string, iterations?: number): boolean {
  if (typeof iterations === "number" && iterations > 0) return false;
  return /^[0-9a-f]{64}$/i.test(hash);
}

export async function verifyPin(
  pin: string,
  salt: string,
  expectedHash: string,
  iterations?: number,
): Promise<boolean> {
  if (!expectedHash || !salt) return false;
  if (isLegacyPinHash(expectedHash, iterations)) {
    const legacy = await legacyHashPin(pin, salt);
    return timingSafeEqual(legacy, expectedHash.toLowerCase());
  }
  const rounds = typeof iterations === "number" && iterations > 0 ? iterations : PIN_ITERATIONS;
  const current = await hashPin(pin, salt, rounds);
  return timingSafeEqual(current, expectedHash);
}

export async function hashPassword(
  password: string,
  salt: string,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<string> {
  return pbkdf2Hash(`zyra:password:${salt}:${password}`, salt, iterations);
}

export async function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string,
  iterations: number = PBKDF2_ITERATIONS,
): Promise<boolean> {
  if (!expectedHash || !salt) return false;
  const current = await hashPassword(password, salt, iterations);
  return timingSafeEqual(current, expectedHash);
}

export interface EncryptedBackup {
  app: "zyra";
  version: 2;
  encrypted: true;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  data: string;
}

async function deriveKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as unknown as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptJson(payload: unknown, password: string): Promise<EncryptedBackup> {
  const iterations = PBKDF2_ITERATIONS;
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(password, salt, iterations);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    encoder.encode(JSON.stringify(payload)),
  );
  return {
    app: "zyra",
    version: 2,
    encrypted: true,
    kdf: "PBKDF2-SHA256",
    iterations,
    salt: bufToBase64(salt.buffer as ArrayBuffer),
    iv: bufToBase64(iv.buffer as ArrayBuffer),
    data: bufToBase64(cipher),
  };
}

export async function decryptJson(backup: EncryptedBackup, password: string): Promise<unknown> {
  const salt = base64ToBytes(backup.salt);
  const iv = base64ToBytes(backup.iv);
  const key = await deriveKey(password, salt, backup.iterations || 150000);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    base64ToBytes(backup.data) as unknown as BufferSource,
  );
  return JSON.parse(decoder.decode(plain));
}

/* -------------------------- Local data encryption ------------------------- */

export const ENCRYPTED_PREFIX = "zenc:v1:";

export function isEncryptedPayload(value: string): boolean {
  return value.startsWith(ENCRYPTED_PREFIX);
}

export async function generateDataKey(): Promise<string> {
  return bufToBase64(randomBytes(32).buffer as ArrayBuffer);
}

export async function importDataKey(base64Key: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    base64ToBytes(base64Key) as unknown as BufferSource,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptWithKey(plain: string, key: CryptoKey): Promise<string> {
  const iv = randomBytes(12);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    encoder.encode(plain),
  );
  return `${ENCRYPTED_PREFIX}${bufToBase64(iv.buffer as ArrayBuffer)}:${bufToBase64(cipher)}`;
}

export async function decryptWithKey(payload: string, key: CryptoKey): Promise<string> {
  if (!isEncryptedPayload(payload)) return payload;
  const rest = payload.slice(ENCRYPTED_PREFIX.length);
  const sep = rest.indexOf(":");
  if (sep < 0) throw new Error("Invalid encrypted payload");
  const iv = base64ToBytes(rest.slice(0, sep));
  const cipher = base64ToBytes(rest.slice(sep + 1));
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    cipher as unknown as BufferSource,
  );
  return decoder.decode(plain);
}
