export const CODE_VERSION = 1;
export const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function normalizeCode(input) {
  const compact = String(input).replace(/[\s-]/g, '');
  if (!/^[0-9]+[a-zA-Z0-9]{6}$/.test(compact)) {
    throw new Error('Enter a version number and six characters, like 1-K7M4PX.');
  }
  const version = compact.slice(0, -6);
  if (version !== String(CODE_VERSION)) {
    throw new Error(`Session code version ${version} is unsupported.`);
  }
  const payload = compact.slice(-6).toUpperCase();
  if (![...payload].every(character => CODE_ALPHABET.includes(character))) {
    throw new Error('Use A–Z and 2–9, leaving out I and O.');
  }
  return `${version}-${payload}`;
}

export function createCode() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(6));
  // The alphabet has 32 characters, so each index is equally probable.
  const payload = Array.from(bytes, byte => CODE_ALPHABET[byte % 32]).join('');
  return `${CODE_VERSION}-${payload}`;
}
