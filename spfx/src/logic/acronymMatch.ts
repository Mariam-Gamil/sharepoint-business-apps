/**
 * Acronym Match rules (spec FR-024, contracts/logic.md, data-model.md Acronym Match, Settings.pairs and
 * Settings.pairCount). Pure: randomness comes in as rng.
 */
import { Rng, shuffle } from './wordScramble';

export const MAX_ACRONYM_LENGTH = 10;
export const MAX_MEANING_LENGTH = 60;
export const MIN_VALID_PAIRS = 2;
export const DEFAULT_PAIR_COUNT = 6;
export const MIN_PAIR_COUNT = 2;
export const MAX_PAIR_COUNT = 12;

export interface IPair {
  acronym: string;
  meaning: string;
}

export interface ICard {
  id: number;
  pairId: number;
  face: 'acronym' | 'meaning';
  text: string;
  state: 'down' | 'up' | 'matched';
}

export interface IMatchState {
  cards: ICard[];
  moves: number;
  /** Indices of the face-up, unmatched cards (0, 1 or 2). */
  up: number[];
  status: 'idle' | 'oneUp' | 'twoUp' | 'finished';
  last?: 'match' | 'noMatch';
}

export type MatchAction = { type: 'flip'; index: number } | { type: 'hideMismatch' };

/** Valid pairs from the editor's text ("ACRONYM | Meaning" per line). Duplicate acronyms keep the first. */
export const parsePairs = (text: string | undefined): IPair[] => {
  const seen: Record<string, boolean> = {};
  const pairs: IPair[] = [];
  (text ?? '').split(/\r?\n/).forEach((line) => {
    const sep = line.indexOf('|');
    if (sep < 0) {
      return;
    }
    const acronym = line.slice(0, sep).trim();
    const meaning = line.slice(sep + 1).trim();
    const key = acronym.toUpperCase();
    if (
      acronym.length > 0 &&
      acronym.length <= MAX_ACRONYM_LENGTH &&
      meaning.length > 0 &&
      meaning.length <= MAX_MEANING_LENGTH &&
      !seen[key]
    ) {
      seen[key] = true;
      pairs.push({ acronym, meaning });
    }
  });
  return pairs;
};

/** FR-021: the configured pairs when at least 2 are valid, otherwise the built-in pairs. */
export const effectivePairs = (text: string | undefined, fallbackText: string): IPair[] => {
  const pairs = parsePairs(text);
  return pairs.length >= MIN_VALID_PAIRS ? pairs : parsePairs(fallbackText);
};

/** Pairs per game: 2–12 (default 6), never more than the pairs available. */
export const effectivePairCount = (value: number | string | undefined, available: number): number => {
  const text = String(value ?? '').trim();
  let count = DEFAULT_PAIR_COUNT;
  if (/^\d+$/.test(text)) {
    const n = Number(text);
    if (n >= MIN_PAIR_COUNT && n <= MAX_PAIR_COUNT) {
      count = n;
    }
  }
  return Math.max(0, Math.min(count, available));
};

/** Picks `count` pairs at random and returns their 2 × count cards, shuffled and face down. */
export const buildDeck = (pairs: IPair[], count: number, rng: Rng): ICard[] => {
  const cards: ICard[] = [];
  shuffle(pairs, rng)
    .slice(0, count)
    .forEach((pair, pairId) => {
      cards.push({ id: pairId * 2, pairId, face: 'acronym', text: pair.acronym, state: 'down' });
      cards.push({ id: pairId * 2 + 1, pairId, face: 'meaning', text: pair.meaning, state: 'down' });
    });
  return shuffle(cards, rng);
};

export const newMatch = (cards: ICard[]): IMatchState => ({ cards, moves: 0, up: [], status: 'idle' });

const withStates = (cards: ICard[], indices: number[], state: ICard['state']): ICard[] =>
  cards.map((card, i) => (indices.indexOf(i) >= 0 ? { ...card, state } : card));

export const matchReducer = (state: IMatchState, action: MatchAction): IMatchState => {
  if (action.type === 'hideMismatch') {
    if (state.status !== 'twoUp') {
      return state;
    }
    return { ...state, cards: withStates(state.cards, state.up, 'down'), up: [], status: 'idle' };
  }

  const card = state.cards[action.index];
  if (!card || card.state !== 'down' || state.status === 'twoUp' || state.status === 'finished') {
    return state;
  }

  if (state.status === 'idle') {
    return { ...state, cards: withStates(state.cards, [action.index], 'up'), up: [action.index], status: 'oneUp' };
  }

  // Second card of a move.
  const first = state.up[0];
  const moves = state.moves + 1;
  if (state.cards[first].pairId === card.pairId) {
    const cards = withStates(state.cards, [first, action.index], 'matched');
    const finished = cards.every((c) => c.state === 'matched');
    return { ...state, cards, moves, up: [], status: finished ? 'finished' : 'idle', last: 'match' };
  }
  return {
    ...state,
    cards: withStates(state.cards, [action.index], 'up'),
    moves,
    up: [first, action.index],
    status: 'twoUp',
    last: 'noMatch'
  };
};
