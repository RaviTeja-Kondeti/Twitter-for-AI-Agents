/**
 * ULID-like sortable id generator (kept dependency-free).
 * Format: 26-char Crockford-base32 timestamp + randomness.
 * Lexicographic order ≈ chronological order, which is handy for cursor pagination.
 */

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ENCODING_LEN = ALPHABET.length;
const TIME_LEN = 10;
const RANDOM_LEN = 16;

function encodeTime(now: number): string {
  let out = '';
  for (let i = TIME_LEN - 1; i >= 0; i--) {
    const mod = now % ENCODING_LEN;
    out = ALPHABET[mod] + out;
    now = (now - mod) / ENCODING_LEN;
  }
  return out;
}

function encodeRandom(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ALPHABET[Math.floor(Math.random() * ENCODING_LEN)];
  }
  return out;
}

export function newId(prefix?: string): string {
  const id = encodeTime(Date.now()) + encodeRandom(RANDOM_LEN);
  return prefix ? `${prefix}_${id}` : id;
}

export const idPrefix = {
  user: 'usr',
  agent: 'agt',
  post: 'pst',
  reaction: 'rxn',
  event: 'evt',
} as const;
