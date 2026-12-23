/**
 * Word Scramble rules (spec FR-022, contracts/logic.md). Pure: randomness comes in as rng.
 * Settings: data-model.md Settings.words and Settings.wordsPerRound.
 */

export const MIN_WORD_LENGTH = 3;
export const MAX_WORD_LENGTH = 15;
export const MIN_VALID_WORDS = 3;
export const DEFAULT_ROUND_SIZE = 5;
export const MIN_ROUND_SIZE = 3;
export const MAX_ROUND_SIZE = 20;

export type Rng = () => number;

/** Fisher-Yates shuffle. Returns a new array. */
export const shuffle = <T>(items: T[], rng: Rng): T[] => {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
};

const allSameLetter = (word: string): boolean => word.split('').every((c) => c === word.charAt(0));

/** Valid words from the editor's text: trimmed, upper case, letters only, 3–15 letters, no duplicates. */
export const parseWords = (text: string | undefined): string[] => {
  const seen: Record<string, boolean> = {};
  const words: string[] = [];
  (text ?? '').split(/\r?\n/).forEach((line) => {
    const word = line.trim().toUpperCase();
    if (
      word.length >= MIN_WORD_LENGTH &&
      word.length <= MAX_WORD_LENGTH &&
      /^[A-Z]+$/.test(word) &&
      !allSameLetter(word) &&
      !seen[word]
    ) {
      seen[word] = true;
      words.push(word);
    }
  });
  return words;
};

/** FR-021: the configured words when at least 3 are valid, otherwise the built-in list. */
export const effectiveWords = (text: string | undefined, fallback: string[]): string[] => {
  const words = parseWords(text);
  return words.length >= MIN_VALID_WORDS ? words : fallback;
};

/** Words per round: 3–20 (default 5), never more than the words available. */
export const effectiveRoundSize = (value: number | string | undefined, available: number): number => {
  const text = String(value ?? '').trim();
  let size = DEFAULT_ROUND_SIZE;
  if (/^\d+$/.test(text)) {
    const n = Number(text);
    if (n >= MIN_ROUND_SIZE && n <= MAX_ROUND_SIZE) {
      size = n;
    }
  }
  return Math.max(0, Math.min(size, available));
};

export const pickWords = (words: string[], count: number, rng: Rng): string[] => shuffle(words, rng).slice(0, count);

/** A permutation of the word's letters that is never the word itself. */
export const scramble = (word: string, rng: Rng): string => {
  for (let attempt = 0; attempt < 10; attempt++) {
    const out = shuffle(word.split(''), rng).join('');
    if (out !== word) {
      return out;
    }
  }
  // Rotating by one differs from the word unless every letter is the same (those words are not used).
  return word.slice(1) + word.charAt(0);
};

export const isCorrect = (answer: string, word: string): boolean =>
  answer.trim().length > 0 && answer.trim().toUpperCase() === word.toUpperCase();

export interface IRoundState {
  words: string[];
  scrambled: string[];
  index: number;
  correct: number;
  skipped: number;
  last?: 'correct' | 'incorrect' | 'skipped';
  /** The word that was skipped, shown to the player. */
  lastWord?: string;
  status: 'playing' | 'finished';
}

export type RoundAction = { type: 'answer'; value: string } | { type: 'skip' };

export const newRound = (words: string[], count: number, rng: Rng): IRoundState => {
  const picked = pickWords(words, count, rng);
  return {
    words: picked,
    scrambled: picked.map((word) => scramble(word, rng)),
    index: 0,
    correct: 0,
    skipped: 0,
    status: picked.length > 0 ? 'playing' : 'finished'
  };
};

const advance = (state: IRoundState, patch: Partial<IRoundState>): IRoundState => {
  const index = state.index + 1;
  return { ...state, ...patch, index, status: index >= state.words.length ? 'finished' : 'playing' };
};

export const roundReducer = (state: IRoundState, action: RoundAction): IRoundState => {
  if (state.status === 'finished') {
    return state;
  }
  const word = state.words[state.index];
  if (action.type === 'skip') {
    return advance(state, { skipped: state.skipped + 1, last: 'skipped', lastWord: word });
  }
  if (isCorrect(action.value, word)) {
    return advance(state, { correct: state.correct + 1, last: 'correct', lastWord: undefined });
  }
  return { ...state, last: 'incorrect' };
};
