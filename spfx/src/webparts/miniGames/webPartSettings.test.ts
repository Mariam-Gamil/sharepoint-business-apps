import {
  DEFAULT_LIST_TITLE,
  effectiveDifficulty,
  effectiveGame,
  effectiveListTitle,
  effectiveSettings,
  validatePairCount,
  validatePairs,
  validateWords,
  validateWordsPerRound,
  visibleGroups
} from './webPartSettings';
import { DEFAULT_WORDS } from './components/defaults';

describe('effectiveGame (Settings.game)', () => {
  it('keeps a known game', () => {
    expect(effectiveGame('TowerStack')).toBe('TowerStack');
    expect(effectiveGame('AcronymMatch')).toBe('AcronymMatch');
  });

  it('falls back to Word Scramble', () => {
    expect(effectiveGame(undefined)).toBe('WordScramble');
    expect(effectiveGame('Chess')).toBe('WordScramble');
  });
});

describe('effectiveListTitle (Settings.listTitle)', () => {
  it('trims the configured title', () => {
    expect(effectiveListTitle('  Team Points ')).toBe('Team Points');
  });

  it('uses Points Ledger when empty', () => {
    expect(effectiveListTitle('')).toBe(DEFAULT_LIST_TITLE);
    expect(effectiveListTitle(undefined)).toBe('Points Ledger');
  });
});

describe('effectiveDifficulty (Settings.difficulty)', () => {
  it('keeps a known level and defaults to Normal', () => {
    expect(effectiveDifficulty('Hard')).toBe('Hard');
    expect(effectiveDifficulty('Easy')).toBe('Easy');
    expect(effectiveDifficulty('Extreme')).toBe('Normal');
    expect(effectiveDifficulty(undefined)).toBe('Normal');
  });
});

describe('validators (warn only)', () => {
  it('accepts empty words and pairs (the built-in content is used)', () => {
    expect(validateWords('')).toBeUndefined();
    expect(validatePairs(' ')).toBeUndefined();
  });

  it('warns about too few valid words', () => {
    expect(validateWords('alpha\nbravo')).toBe('Invalid');
    expect(validateWords('alpha\nbravo\ncharlie')).toBeUndefined();
  });

  it('warns about too few valid pairs', () => {
    expect(validatePairs('A | Alpha\nbad')).toBe('Invalid');
    expect(validatePairs('A | Alpha\nB | Bravo')).toBeUndefined();
  });

  it.each([
    [5, undefined],
    ['3', undefined],
    [20, undefined],
    [2, 'Invalid'],
    [21, 'Invalid'],
    ['x', 'Invalid'],
    ['', 'Invalid']
  ])('words per round %p → %p', (value, expected) => {
    expect(validateWordsPerRound(value as number | string)).toBe(expected);
  });

  it.each([
    [6, undefined],
    [2, undefined],
    [12, undefined],
    [1, 'Invalid'],
    [13, 'Invalid'],
    ['6.5', 'Invalid']
  ])('number of pairs %p → %p', (value, expected) => {
    expect(validatePairCount(value as number | string)).toBe(expected);
  });
});

describe('visibleGroups', () => {
  it('shows only the selected game’s group', () => {
    expect(visibleGroups('WordScramble')).toEqual(['WordScramble']);
    expect(visibleGroups('TowerStack')).toEqual(['TowerStack']);
    expect(visibleGroups('AcronymMatch')).toEqual(['AcronymMatch']);
  });
});

describe('effectiveSettings', () => {
  it('uses valid configured values', () => {
    const settings = effectiveSettings({
      words: 'alpha\nbravo\ncharlie\ndelta',
      wordsPerRound: 3,
      difficulty: 'Hard',
      pairs: 'A | Alpha\nB | Bravo\nC | Charlie',
      pairCount: 2
    });
    expect(settings).toEqual({
      words: ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA'],
      wordsPerRound: 3,
      difficulty: 'Hard',
      pairs: [
        { acronym: 'A', meaning: 'Alpha' },
        { acronym: 'B', meaning: 'Bravo' },
        { acronym: 'C', meaning: 'Charlie' }
      ],
      pairCount: 2
    });
  });

  it('falls back to the built-in content and defaults (FR-021)', () => {
    const settings = effectiveSettings({ words: '', wordsPerRound: 'many', difficulty: '', pairs: 'nonsense', pairCount: 0 });
    expect(settings.words).toEqual(DEFAULT_WORDS);
    expect(settings.wordsPerRound).toBe(5);
    expect(settings.difficulty).toBe('Normal');
    expect(settings.pairs).toHaveLength(12);
    expect(settings.pairCount).toBe(6);
  });

  it('caps the round size and pair count at what is available', () => {
    const settings = effectiveSettings({ words: 'alpha\nbravo\ncharlie', wordsPerRound: 10, pairs: 'A | Alpha\nB | Bravo', pairCount: 8 });
    expect(settings.wordsPerRound).toBe(3);
    expect(settings.pairCount).toBe(2);
  });
});
