/**
 * Kriptografi memakai WebCrypto (tersedia di browser, WebView Tauri, dan Node 22).
 * Tidak ada kunci yang disimpan di file: PIN disimpan sebagai hash + salt,
 * backup dienkripsi dengan kunci turunan passphrase (PBKDF2-SHA256 → AES-GCM).
 * Alasan tidak memakai Argon2id ada di docs/DECISIONS.md (ADR-006).
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromB64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function randomBytes(n: number): Uint8Array {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return bytes;
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = enc.encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toB64(new Uint8Array(digest));
}

export async function deriveKey(passphrase: string, salt: Uint8Array, iterations = 310_000): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface EncryptedEnvelope {
  format: 'truefinace-backup';
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  data: string;
  createdAt: string;
}

export async function encryptText(plain: string, passphrase: string): Promise<EncryptedEnvelope> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(passphrase, salt);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as unknown as BufferSource }, key, enc.encode(plain));
  return {
    format: 'truefinace-backup',
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: 310_000,
    salt: toB64(salt),
    iv: toB64(iv),
    data: toB64(new Uint8Array(cipher)),
    createdAt: new Date().toISOString()
  };
}

export async function decryptText(envelope: EncryptedEnvelope, passphrase: string): Promise<string> {
  const salt = fromB64(envelope.salt);
  const iv = fromB64(envelope.iv);
  const key = await deriveKey(passphrase, salt, envelope.iterations ?? 310_000);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    fromB64(envelope.data) as unknown as BufferSource
  );
  return dec.decode(plain);
}
