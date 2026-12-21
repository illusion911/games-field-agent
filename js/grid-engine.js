import { normalizeCode } from './session-code.js';

export const VERSION_ONE_CONFIG = Object.freeze({
  rows: 5, columns: 5, starting: 9, opposing: 8, neutral: 7, danger: 1
});

// Version 1 hashes the canonical ASCII code with 32-bit FNV-1a.
function hashCode(code) {
  let hash = 2166136261;
  for (const character of code) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return hash >>> 0;
}

// Mulberry32 uses explicitly defined 32-bit integer arithmetic.
function randomWords(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return (value ^ (value >>> 14)) >>> 0;
  };
}

function boundedWord(nextWord, size) {
  const limit = 2 ** 32 - (2 ** 32 % size);
  let word;
  do {
    word = nextWord();
  } while (word >= limit);
  return word % size;
}

function validateConfig(config) {
  const { rows, columns, starting, opposing, neutral, danger } = config;
  const quantities = [starting, opposing, neutral, danger];
  const size = rows * columns;
  if (![rows, columns].every(value => Number.isSafeInteger(value) && value > 0) ||
      size > 0xffffffff ||
      !quantities.every(value => Number.isSafeInteger(value) && value >= 0) ||
      quantities.reduce((total, count) => total + count, 0) !== size) {
    throw new RangeError('Grid dimensions must be positive integers and category quantities must sum to the grid size.');
  }
}

export function generateGrid(input, config = VERSION_ONE_CONFIG) {
  const code = normalizeCode(input);
  validateConfig(config);

  const { rows, columns, starting, opposing, neutral, danger } = config;
  const nextWord = randomWords(hashCode(code));
  const startingSide = boundedWord(nextWord, 2) === 0 ? 'red' : 'blue';
  const opposingSide = startingSide === 'red' ? 'blue' : 'red';
  const cells = [
    ...Array(starting).fill(startingSide),
    ...Array(opposing).fill(opposingSide),
    ...Array(neutral).fill('neutral'),
    ...Array(danger).fill('danger')
  ];
  for (let index = cells.length - 1; index > 0; index--) {
    const swap = boundedWord(nextWord, index + 1);
    [cells[index], cells[swap]] = [cells[swap], cells[index]];
  }
  return { code, startingSide, rows, columns, cells };
}
