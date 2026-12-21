import { createCode, normalizeCode } from './session-code.js';
import { generateGrid } from './grid-engine.js';
import { loadSession, saveSession } from './storage.js';

const byId = id => document.getElementById(id);
const screens = ['home', 'join', 'active'];
const form = byId('join-form');
const input = byId('session-input');
const codeError = byId('code-error');
const appError = byId('app-error');
const sessionStatus = byId('session-status');
const replaceDialog = byId('replace-dialog');
const names = { red: 'Red', blue: 'Blue', neutral: 'Neutral', danger: 'Danger' };
let savedCode = loadSession();
let activeCode;

function updateResume() {
  byId('resume-session').hidden = !savedCode;
  byId('resume-code').textContent = savedCode ?? '';
}

function showScreen(screen) {
  for (const name of screens) byId(name).hidden = name !== screen;
  appError.textContent = '';
  byId(`${screen}-title`).focus();
}

function clearCodeError() {
  codeError.textContent = '';
  input.removeAttribute('aria-invalid');
}

function renderSession(session) {
  const { code, startingSide, rows, columns, cells } = session;
  activeCode = code;
  const grid = byId('grid');
  grid.style.setProperty('--columns', columns);
  const fragment = document.createDocumentFragment();
  for (let rowIndex = 0; rowIndex < rows; rowIndex++) {
    const row = document.createElement('div');
    row.className = 'grid-row';
    row.setAttribute('role', 'row');
    for (let column = 0; column < columns; column++) {
      const category = cells[rowIndex * columns + column];
      const cell = document.createElement('div');
      cell.className = `cell ${category}`;
      cell.setAttribute('role', 'cell');
      cell.setAttribute('aria-label', names[category]);
      row.append(cell);
    }
    fragment.append(row);
  }
  grid.replaceChildren(fragment);
  byId('active-code').textContent = code;
  byId('starting-side').textContent = `${names[startingSide]} starts`;
  byId('starting-swatch').className = `swatch ${startingSide}`;
  sessionStatus.textContent = '';
  showScreen('active');
}

function confirmReplacement() {
  byId('replace-code').textContent = savedCode;
  replaceDialog.returnValue = 'cancel';
  replaceDialog.showModal();
  return new Promise(resolve => {
    replaceDialog.addEventListener('close', () => {
      resolve(replaceDialog.returnValue === 'replace');
    }, { once: true });
  });
}

async function startSession(code) {
  if (savedCode && savedCode !== code && !await confirmReplacement()) return;

  const session = generateGrid(code);
  const persisted = saveSession(code);
  savedCode = code;
  updateResume();
  renderSession(session);
  if (!persisted) {
    sessionStatus.textContent = 'This device could not save the session. Keep the code to rejoin later.';
  }
}

byId('new-session').addEventListener('click', async () => {
  try {
    let code;
    do {
      code = createCode();
    } while (code === savedCode);
    await startSession(code);
  } catch {
    appError.textContent = 'A session could not be created here. Open Field Agent over HTTPS or localhost.';
  }
});

byId('enter-code').addEventListener('click', () => {
  form.reset();
  clearCodeError();
  showScreen('join');
});

input.addEventListener('input', clearCodeError);
form.addEventListener('submit', event => {
  event.preventDefault();
  clearCodeError();
  let code;
  try {
    code = normalizeCode(input.value);
  } catch (error) {
    codeError.textContent = error.message;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  input.value = code;
  void startSession(code);
});

byId('resume-session').addEventListener('click', () => {
  if (savedCode) renderSession(generateGrid(savedCode));
});

for (const button of document.querySelectorAll('[data-home]')) {
  button.addEventListener('click', () => showScreen('home'));
}

byId('copy-code').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(activeCode);
    sessionStatus.textContent = 'Session code copied.';
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(byId('active-code'));
    selection.removeAllRanges();
    selection.addRange(range);
    sessionStatus.textContent = 'Code selected. Use your device’s Copy command.';
  }
});

updateResume();

const offline = byId('offline');

async function checkOfflineStatus() {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return;
  const channel = new MessageChannel();
  const ready = await new Promise(resolve => {
    const timer = setTimeout(() => resolve(false), 3000);
    channel.port1.onmessage = event => {
      clearTimeout(timer);
      resolve(event.data === true);
    };
    worker.postMessage('offline-status', [channel.port2]);
  });
  channel.port1.close();
  offline.dataset.ready = String(ready);
  offline.textContent = ready ? 'Ready for offline use' : 'Offline access unavailable';
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', checkOfflineStatus);
  navigator.serviceWorker.register('./service-worker.js').then(registration => {
    if (navigator.serviceWorker.controller) {
      void checkOfflineStatus();
      return;
    }
    const installing = registration.installing;
    if (!installing) return;
    const checkInstallation = () => {
      if (installing.state === 'redundant' && !navigator.serviceWorker.controller) {
        offline.textContent = 'Offline access unavailable';
      }
    };
    installing.addEventListener('statechange', checkInstallation);
    checkInstallation();
  }).catch(() => {
    offline.textContent = 'Offline access unavailable';
  });
} else {
  offline.textContent = 'Offline access unavailable';
}
