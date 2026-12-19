/** ULID-like: terurut waktu, aman untuk digabung antar perangkat. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function uid(prefix = ''): string {
  const time = Date.now().toString(32).toUpperCase().padStart(9, '0');
  let rand = '';
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  for (const b of bytes) rand += ALPHABET[b % 32];
  return `${prefix}${prefix ? '_' : ''}${time}${rand}`;
}

/** PRNG deterministik untuk data demo (agar seed selalu sama). */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
