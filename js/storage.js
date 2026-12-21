import { normalizeCode } from './session-code.js';

const SESSION_KEY = 'field-agent:session';

export function serializeSession(code) {
  return JSON.stringify({ schema: 1, code: normalizeCode(code) });
}

export function deserializeSession(value) {
  try {
    const record = JSON.parse(value);
    return record?.schema === 1 && typeof record.code === 'string'
      ? normalizeCode(record.code)
      : null;
  } catch {
    return null;
  }
}

export function loadSession() {
  try {
    return deserializeSession(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function saveSession(code) {
  try {
    localStorage.setItem(SESSION_KEY, serializeSession(code));
    return true;
  } catch {
    return false;
  }
}
