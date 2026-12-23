import {
  buildDeck,
  effectivePairCount,
  effectivePairs,
  IMatchState,
  matchReducer,
  newMatch,
  parsePairs
} from './acronymMatch';

const seq = (...values: number[]): (() => number) => {
  let i = 0;
  return () => values[i++ % values.length];
};

const FALLBACK_TEXT = 'HR | Human Resources\nIT | Information Technology\nAPI | Application Programming Interface';

describe('parsePairs (Settings.pairs)', () => {
  it('reads valid "ACRONYM | Meaning" lines', () => {
    expect(parsePairs(' hr | Human Resources \nKPI|Key Performance Indicator')).toEqual([
      { acronym: 'hr', meaning: 'Human Resources' },
      { acronym: 'KPI', meaning: 'Key Performance Indicator' }
    ]);
  });

  it('ignores lines without a separator, with empty sides or that are too long', () => {
    expect(
      parsePairs(
        [
          'HR Human Resources',
          '| Missing acronym',
          'ABC |',
          'ABCDEFGHIJK | Acronym too long',
          `LONG | ${'x'.repeat(61)}`,
          'OK | Fine'
        ].join('\n')
      )
    ).toEqual([{ acronym: 'OK', meaning: 'Fine' }]);
  });

  it('keeps the first of duplicate acronyms (case-insensitive)', () => {
    expect(parsePairs('HR | Human Resources\nhr | Something else')).toEqual([{ acronym: 'HR', meaning: 'Human Resources' }]);
  });

  it('keeps everything after the first separator in the meaning', () => {
    expect(parsePairs('A|B | C')).toEqual([{ acronym: 'A', meaning: 'B | C' }]);
  });

  it('handles empty text', () => {
    expect(parsePairs(undefined)).toEqual([]);
  });
});

describe('effectivePairs', () => {
  it('uses the configured pairs when at least 2 are valid', () => {
    expect(effectivePairs('A | Alpha\nB | Bravo', FALLBACK_TEXT)).toHaveLength(2);
  });

  it('falls back when fewer than 2 are valid', () => {
    expect(effectivePairs('A | Alpha\nbad line', FALLBACK_TEXT)).toHaveLength(3);
    expect(effectivePairs('', FALLBACK_TEXT)[0]).toEqual({ acronym: 'HR', meaning: 'Human Resources' });
  });
});

describe('effectivePairCount (Settings.pairCount)', () => {
  it.each([
    [undefined, 12, 6],
    ['x', 12, 6],
    [1, 12, 6],
    [13, 20, 6],
    [2, 12, 2],
    [12, 12, 12],
    ['8', 12, 8],
    [10, 4, 4]
  ])('%p with %i pairs available = %i', (value, available, expected) => {
    expect(effectivePairCount(value as number | string | undefined, available)).toBe(expected);
  });
});

describe('buildDeck', () => {
  const pairs = parsePairs('A | Alpha\nB | Bravo\nC | Charlie\nD | Delta');

  it('has one acronym card and one meaning card per chosen pair', () => {
    const deck = buildDeck(pairs, 3, seq(0.3, 0.9, 0.1, 0.6));
    expect(deck).toHaveLength(6);
    const byPair: Record<number, string[]> = {};
    deck.forEach((card) => {
      byPair[card.pairId] = (byPair[card.pairId] ?? []).concat(card.face);
      expect(card.state).toBe('down');
    });
    Object.keys(byPair).forEach((key) => expect(byPair[Number(key)].sort()).toEqual(['acronym', 'meaning']));
    expect(new Set(deck.map((card) => card.id)).size).toBe(6);
  });
});

describe('matchReducer', () => {
  // Fixed deck: index 0 = A, 1 = Bravo, 2 = Alpha, 3 = B.
  const deck = (): IMatchState =>
    newMatch([
      { id: 0, pairId: 0, face: 'acronym', text: 'A', state: 'down' },
      { id: 1, pairId: 1, face: 'meaning', text: 'Bravo', state: 'down' },
      { id: 2, pairId: 0, face: 'meaning', text: 'Alpha', state: 'down' },
      { id: 3, pairId: 1, face: 'acronym', text: 'B', state: 'down' }
    ]);

  it('flips the first card', () => {
    const next = matchReducer(deck(), { type: 'flip', index: 0 });
    expect(next.status).toBe('oneUp');
    expect(next.cards[0].state).toBe('up');
    expect(next.moves).toBe(0);
  });

  it('ignores flipping the same card again', () => {
    const one = matchReducer(deck(), { type: 'flip', index: 0 });
    expect(matchReducer(one, { type: 'flip', index: 0 })).toBe(one);
  });

  it('matches an acronym with its meaning', () => {
    let state = matchReducer(deck(), { type: 'flip', index: 0 });
    state = matchReducer(state, { type: 'flip', index: 2 });
    expect(state).toMatchObject({ status: 'idle', moves: 1, last: 'match', up: [] });
    expect(state.cards[0].state).toBe('matched');
    expect(state.cards[2].state).toBe('matched');
  });

  it('leaves a mismatch face up until hideMismatch', () => {
    let state = matchReducer(deck(), { type: 'flip', index: 0 });
    state = matchReducer(state, { type: 'flip', index: 1 });
    expect(state).toMatchObject({ status: 'twoUp', moves: 1, last: 'noMatch', up: [0, 1] });

    const ignored = matchReducer(state, { type: 'flip', index: 3 });
    expect(ignored).toBe(state);

    state = matchReducer(state, { type: 'hideMismatch' });
    expect(state).toMatchObject({ status: 'idle', up: [] });
    expect(state.cards[0].state).toBe('down');
    expect(state.cards[1].state).toBe('down');
  });

  it('ignores hideMismatch when nothing is waiting', () => {
    const state = deck();
    expect(matchReducer(state, { type: 'hideMismatch' })).toBe(state);
  });

  it('ignores flipping a matched card and an index out of range', () => {
    let state = matchReducer(deck(), { type: 'flip', index: 0 });
    state = matchReducer(state, { type: 'flip', index: 2 });
    expect(matchReducer(state, { type: 'flip', index: 0 })).toBe(state);
    expect(matchReducer(state, { type: 'flip', index: 9 })).toBe(state);
  });

  it('finishes when every pair is matched, with the move count', () => {
    let state = deck();
    [0, 1].forEach((i) => (state = matchReducer(state, { type: 'flip', index: i })));
    state = matchReducer(state, { type: 'hideMismatch' });
    [0, 2, 1, 3].forEach((i) => (state = matchReducer(state, { type: 'flip', index: i })));
    expect(state).toMatchObject({ status: 'finished', moves: 3 });
    expect(matchReducer(state, { type: 'flip', index: 0 })).toBe(state);
  });
});
