import assert from 'node:assert/strict';
import test from 'node:test';
import { generateGrid } from '../js/grid-engine.js';
import { createCode, normalizeCode } from '../js/session-code.js';
import { deserializeSession, loadSession, saveSession, serializeSession } from '../js/storage.js';

const vectors = [
  ['1-K7M4PX', 'blue', 'bbrrrrrbbnnbbnrnbdnrrnbnb'],
  ['1-222222', 'red', 'nrnnnrbrrbbrbbrndrnrbnbrb'],
  ['1-ZZZZZZ', 'red', 'dbnnbbbrrnnbrnbrnrbbnrrrr']
];

for (const [code, startingSide, layout] of vectors) {
  test(`version 1 reference grid for ${code}`, () => {
    const grid = generateGrid(code);
    assert.equal(grid.startingSide, startingSide);
    assert.equal(grid.cells.map(cell => cell[0]).join(''), layout);
  });
}

test('normalized codes yield the same result after unrelated sessions', () => {
  const first = generateGrid('1-K7M4PX');
  generateGrid('1-222222');
  assert.deepEqual(generateGrid(' 1 - k7m 4px '), first);
});

test('default dimensions and quantities follow the starting side', () => {
  for (const [code] of vectors) {
    const grid = generateGrid(code);
    assert.deepEqual([grid.rows, grid.columns, grid.cells.length], [5, 5, 25]);
    for (const [category, expected] of [
      ['red', grid.startingSide === 'red' ? 9 : 8],
      ['blue', grid.startingSide === 'blue' ? 9 : 8],
      ['neutral', 7],
      ['danger', 1]
    ]) {
      assert.equal(grid.cells.filter(cell => cell === category).length, expected);
    }
  }
});

test('custom dimensions and quantities are supported', () => {
  const config = { rows: 2, columns: 3, starting: 2, opposing: 1, neutral: 3, danger: 0 };
  const grid = generateGrid('1-K7M4PX', config);
  assert.deepEqual([grid.rows, grid.columns, grid.cells.length], [2, 3, 6]);
  assert.equal(grid.cells.filter(cell => cell === 'blue').length, 2);
  assert.equal(grid.cells.filter(cell => cell === 'red').length, 1);
  assert.equal(grid.cells.filter(cell => cell === 'neutral').length, 3);
});

test('invalid count totals, dimensions and quantities fail validation', () => {
  const config = { rows: 2, columns: 3, starting: 2, opposing: 1, neutral: 2, danger: 1 };
  for (const invalid of [{ columns: 4 }, { rows: 0 }, { rows: 1.5 },
    { neutral: -1, danger: 4 }, { neutral: 1.5, danger: 1.5 }]) {
    assert.throws(() => generateGrid('1-K7M4PX', { ...config, ...invalid }), RangeError);
  }
});

test('codes accept lowercase and optional separators', () => {
  for (const input of ['1-k7m4px', '1K7M4PX', ' 1 - K7M\n4PX ']) {
    assert.equal(normalizeCode(input), '1-K7M4PX');
  }
});

test('malformed codes and ambiguous lookalikes fail validation', () => {
  for (const input of ['', 'K7M4PX', 'X-K7M4PX', '1-K7M4PXX', '1-K7M4P!',
    '1-K7M4P0', '1-K7M4PO', '1-K7M4PI', '1-K7M4P1', '1-K7M4Pſ']) {
    assert.throws(() => normalizeCode(input), /Enter a version|leaving out/);
  }
});

test('unsupported versions are distinguishable from malformed codes', () => {
  for (const version of ['0', '2', '10']) {
    assert.throws(() => generateGrid(`${version}-K7M4PX`), /unsupported/);
  }
});

test('generated codes use the versioned alphabet and secure random source', t => {
  t.mock.method(globalThis.crypto, 'getRandomValues', bytes => {
    bytes.set([0, 1, 2, 31, 32, 255]);
    return bytes;
  });
  const code = createCode();
  assert.equal(code, '1-234Z2Z');
  assert.equal(normalizeCode(code), code);
});

test('session serialization round-trips and corrupt records are ignored', () => {
  assert.equal(deserializeSession(serializeSession('1 k7m4px')), '1-K7M4PX');
  for (const data of [null, '{', '{}', '{"schema":2,"code":"1-K7M4PX"}',
    '{"schema":1,"code":"2-K7M4PX"}', '{"schema":1,"code":17}']) {
    assert.equal(deserializeSession(data), null);
  }
});

test('session storage restores the latest code and handles unavailable storage', t => {
  const record = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => record.get(key) ?? null,
      setItem: (key, value) => record.set(key, value)
    }
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  assert.equal(loadSession(), null);
  assert.equal(saveSession('1-222222'), true);
  assert.equal(saveSession('1-K7M4PX'), true);
  assert.equal(loadSession(), '1-K7M4PX');
  t.mock.method(globalThis.localStorage, 'setItem', () => { throw new Error('Unavailable'); });
  assert.equal(saveSession('1-ZZZZZZ'), false);
  assert.equal(loadSession(), '1-K7M4PX');
});
