import {
  effectiveRoundSize,
  effectiveWords,
  isCorrect,
  newRound,
  parseWords,
  pickWords,
  roundReducer,
  scramble,
  shuffle
} from './wordScramble';

/** Deterministic rng: cycles through the given values. */
const seq = (...values: number[]): (() => number) => {
  let i = 0;
  return () => values[i++ % values.length];
};

const FALLBACK = ['MEETING', 'PROJECT', 'NETWORK', 'BUDGET'];

describe('shuffle', () => {
  it('returns a permutation without changing the input', () => {
    const input = ['A', 'B', 'C', 'D'];
    const out = shuffle(input, seq(0.1, 0.7, 0.3));
    expect([...out].sort()).toEqual(['A', 'B', 'C', 'D']);
    expect(input).toEqual(['A', 'B', 'C', 'D']);
  });
});

describe('effectiveRoundSize', () => {
  it.each([
    [undefined, 10, 5],
    ['', 10, 5],
    ['abc', 10, 5],
    ['4.5', 10, 5],
    [2, 10, 5],
    [21, 30, 5],
    [3, 10, 3],
    [20, 30, 20],
    ['7', 10, 7],
    [8, 4, 4]
  ])('%p with %i words available = %i', (value, available, expected) => {
    expect(effectiveRoundSize(value as number | string | undefined, available)).toBe(expected);
  });
});

describe('pickWords', () => {
  it('picks n distinct words', () => {
    const words = pickWords(['A1', 'B2', 'C3', 'D4', 'E5'], 3, seq(0.9, 0.1, 0.5, 0.3));
    expect(words).toHaveLength(3);
    expect(new Set(words).size).toBe(3);
  });

  it('returns all words when n is larger than the list', () => {
    expect(pickWords(['ONE', 'TWO'], 5, seq(0.5))).toHaveLength(2);
  });
});

describe('scramble', () => {
  it('returns a permutation of the letters', () => {
    const out = scramble('MEETING', seq(0.2, 0.8, 0.5, 0.1));
    expect(out.split('').sort().join('')).toBe('EEGIMNT');
  });

  it('never returns the word itself', () => {
    // An rng of 0.999… keeps every letter in place with Fisher-Yates, so the fallback must kick in.
    expect(scramble('CAT', () => 0.9999)).not.toBe('CAT');
    for (let i = 0; i < 50; i++) {
      expect(scramble('AB', Math.random)).toBe('BA');
    }
  });
});

describe('isCorrect', () => {
  it('ignores case and spaces at the ends', () => {
    expect(isCorrect('  meeting ', 'MEETING')).toBe(true);
  });

  it('is false for a wrong or empty answer', () => {
    expect(isCorrect('MEETINGS', 'MEETING')).toBe(false);
    expect(isCorrect('', 'MEETING')).toBe(false);
  });
});

describe('parseWords (Settings.words)', () => {
  it('trims, upper-cases, keeps letters-only words of 3 to 15 letters and removes duplicates', () => {
    expect(parseWords(' meeting \nProject\n\nab\nTOOLONGWORDABCDEF\nhello world\ndata1\nMEETING\nzzz\n')).toEqual([
      'MEETING',
      'PROJECT'
    ]);
  });

  it('drops words whose letters are all the same', () => {
    expect(parseWords('AAA\nBBBB\nCAT')).toEqual(['CAT']);
  });

  it('handles empty and missing text', () => {
    expect(parseWords('')).toEqual([]);
    expect(parseWords(undefined)).toEqual([]);
  });
});

describe('effectiveWords', () => {
  it('uses the configured words when there are at least 3 valid ones', () => {
    expect(effectiveWords('alpha\nbravo\ncharlie', FALLBACK)).toEqual(['ALPHA', 'BRAVO', 'CHARLIE']);
  });

  it('falls back when fewer than 3 are valid', () => {
    expect(effectiveWords('alpha\nbravo\nx1', FALLBACK)).toEqual(FALLBACK);
    expect(effectiveWords('', FALLBACK)).toEqual(FALLBACK);
  });
});

describe('roundReducer', () => {
  const start = (): ReturnType<typeof newRound> => newRound(['CAT', 'DOG'], 2, seq(0.1, 0.6, 0.3, 0.9));

  it('starts with the first word scrambled', () => {
    const state = start();
    expect(state.status).toBe('playing');
    expect(state.index).toBe(0);
    expect(state.words).toHaveLength(2);
    expect(state.scrambled[0]).not.toBe(state.words[0]);
    expect(state.scrambled[1]).not.toBe(state.words[1]);
  });

  it('counts a correct answer and moves on', () => {
    const state = start();
    const next = roundReducer(state, { type: 'answer', value: state.words[0].toLowerCase() });
    expect(next).toMatchObject({ index: 1, correct: 1, skipped: 0, last: 'correct', status: 'playing' });
  });

  it('keeps the word after a wrong answer', () => {
    const state = start();
    const next = roundReducer(state, { type: 'answer', value: 'nope' });
    expect(next).toMatchObject({ index: 0, correct: 0, last: 'incorrect', status: 'playing' });
  });

  it('skips and remembers the skipped word', () => {
    const state = start();
    const next = roundReducer(state, { type: 'skip' });
    expect(next).toMatchObject({ index: 1, skipped: 1, last: 'skipped', lastWord: state.words[0] });
  });

  it('finishes after the last word', () => {
    let state = start();
    state = roundReducer(state, { type: 'answer', value: state.words[0] });
    state = roundReducer(state, { type: 'skip' });
    expect(state).toMatchObject({ status: 'finished', correct: 1, skipped: 1, index: 2 });
  });

  it('ignores actions after the round is finished', () => {
    let state = start();
    state = roundReducer(state, { type: 'skip' });
    state = roundReducer(state, { type: 'skip' });
    expect(roundReducer(state, { type: 'answer', value: 'CAT' })).toBe(state);
    expect(roundReducer(state, { type: 'skip' })).toBe(state);
  });
});
