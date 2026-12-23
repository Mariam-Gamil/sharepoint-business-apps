/**
 * Points Ledger models (specs/003-points-ledger-games/data-model.md "TypeScript models").
 * The ledger types do not depend on any game, so other point sources (Daily Check-in) reuse them.
 */

export type GameId = 'WordScramble' | 'TowerStack' | 'AcronymMatch';
export type Difficulty = 'Easy' | 'Normal' | 'Hard';

export const GAME_IDS: GameId[] = ['WordScramble', 'TowerStack', 'AcronymMatch'];
export const DIFFICULTIES: Difficulty[] = ['Easy', 'Normal', 'Hard'];

/** The current user's points, derived from their ledger rows. */
export interface IPointsSummary {
  /** Sum of Points over all of the user's rows (all sources). */
  total: number;
  /** Sum of Points over the user's rows whose key date is today (local date). */
  today: number;
  /** A row with today's Mini Games award key exists. */
  awardedToday: boolean;
}

/** Produced by a game component when the game reaches its end state. */
export interface IGameResult {
  game: GameId;
  rawScore: number;
  durationMs: number;
  /** Game-specific Details keys: wordsInRound, difficulty or pairs. */
  details: Record<string, string | number>;
}

/** A finished activity ready to be written to the ledger. */
export interface IPlayToRecord {
  /** Source choice value, for example 'Mini Games'. */
  source: string;
  /** Activity text, for example 'Tower Stack'. */
  activity: string;
  /** Middle segment of the ActivityKey, for example 'minigames'. */
  awardType: string;
  /** Points if the once-a-day award is granted (0 to 10 for Mini Games). */
  points: number;
  /** The user's local date, YYYY-MM-DD. */
  localDate: string;
  /** Details JSON object (data-model.md "Details JSON"). */
  details: Record<string, string | number>;
}

export type PracticeReason = 'alreadyAwarded' | 'raceLost';

export type RecordOutcome =
  | { outcome: 'awarded'; points: number }
  | { outcome: 'practice'; reason: PracticeReason };

/** One ledger row as read for the summary. SharePoint returns null for empty columns; the logic handles that. */
export interface ILedgerRow {
  Points?: number;
  ActivityKey?: string;
}

/** Fields needed to display the highest Tower Stack result without exposing the full ledger row. */
export interface ITowerStackScoreRow {
  Title?: string;
  Activity?: string;
  Details?: string;
}

export interface ITowerStackLeaderboard {
  score: number;
  playerName?: string;
}

/** The current user, from pageContext.user (never hardcoded). */
export interface ILedgerUser {
  email: string;
  loginName: string;
  displayName: string;
}

export interface IPointsLedgerService {
  getSummary(localDate: string): Promise<IPointsSummary>;
  getTowerStackLeaderboard(): Promise<ITowerStackLeaderboard | undefined>;
  recordPlay(play: IPlayToRecord, knownAwarded: boolean): Promise<RecordOutcome>;
}
