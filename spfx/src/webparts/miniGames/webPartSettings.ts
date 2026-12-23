/**
 * Property pane rules for the Mini Games web part (data-model.md "Settings"). Pure functions.
 * Validators return an error code (shown as a warning) or undefined; they never block the editor.
 * The effective* functions apply the defaults, so the game always works (FR-021).
 */
import { DIFFICULTIES, Difficulty, GAME_IDS, GameId } from '../../models/IPointsLedger';
import { effectiveRoundSize, effectiveWords, MIN_ROUND_SIZE, MAX_ROUND_SIZE, MIN_VALID_WORDS, parseWords } from '../../logic/wordScramble';
import {
  effectivePairCount,
  effectivePairs,
  IPair,
  MAX_PAIR_COUNT,
  MIN_PAIR_COUNT,
  MIN_VALID_PAIRS,
  parsePairs
} from '../../logic/acronymMatch';
import { DEFAULT_PAIRS_TEXT, DEFAULT_WORDS } from './components/defaults';

export const DEFAULT_LIST_TITLE = 'Points Ledger';
export const DEFAULT_GAME: GameId = 'WordScramble';
export const DEFAULT_DIFFICULTY: Difficulty = 'Normal';

/** Effective settings passed to the games: validated, with defaults applied. */
export interface IGameSettings {
  words: string[];
  wordsPerRound: number;
  difficulty: Difficulty;
  pairs: IPair[];
  pairCount: number;
}

/** Raw web part properties for the game settings. */
export interface IRawGameSettings {
  words?: string;
  wordsPerRound?: number | string;
  difficulty?: string;
  pairs?: string;
  pairCount?: number | string;
}

export const effectiveGame = (value: string | undefined): GameId =>
  GAME_IDS.indexOf(value as GameId) >= 0 ? (value as GameId) : DEFAULT_GAME;

export const effectiveListTitle = (value: string | undefined): string => (value ?? '').trim() || DEFAULT_LIST_TITLE;

export const effectiveDifficulty = (value: string | undefined): Difficulty =>
  DIFFICULTIES.indexOf(value as Difficulty) >= 0 ? (value as Difficulty) : DEFAULT_DIFFICULTY;

const inRange = (value: number | string | undefined, min: number, max: number): boolean => {
  const text = String(value ?? '').trim();
  return /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;
};

/** Empty is fine (built-in words). Otherwise at least 3 valid words. */
export const validateWords = (text: string | undefined): 'Invalid' | undefined =>
  !(text ?? '').trim() || parseWords(text).length >= MIN_VALID_WORDS ? undefined : 'Invalid';

/** Empty is fine (built-in pairs). Otherwise at least 2 valid pairs. */
export const validatePairs = (text: string | undefined): 'Invalid' | undefined =>
  !(text ?? '').trim() || parsePairs(text).length >= MIN_VALID_PAIRS ? undefined : 'Invalid';

export const validateWordsPerRound = (value: number | string | undefined): 'Invalid' | undefined =>
  inRange(value, MIN_ROUND_SIZE, MAX_ROUND_SIZE) ? undefined : 'Invalid';

export const validatePairCount = (value: number | string | undefined): 'Invalid' | undefined =>
  inRange(value, MIN_PAIR_COUNT, MAX_PAIR_COUNT) ? undefined : 'Invalid';

/** The property pane shows only the selected game's group. */
export const visibleGroups = (game: GameId): GameId[] => [game];

export const effectiveSettings = (raw: IRawGameSettings): IGameSettings => {
  const words = effectiveWords(raw.words, DEFAULT_WORDS);
  const pairs = effectivePairs(raw.pairs, DEFAULT_PAIRS_TEXT);
  return {
    words,
    wordsPerRound: effectiveRoundSize(raw.wordsPerRound, words.length),
    difficulty: effectiveDifficulty(raw.difficulty),
    pairs,
    pairCount: effectivePairCount(raw.pairCount, pairs.length)
  };
};
