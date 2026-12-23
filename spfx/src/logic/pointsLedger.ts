/**
 * Points Ledger rules (specs/003-points-ledger-games, docs/business-cycles/points-ledger.md). Pure functions:
 * no SharePoint, no PnPjs, no React, no global state.
 *
 * Column contract: data-model.md "List: Points Ledger" (Points Ledger.Source, .Activity, .Points, .ActivityKey, .Details).
 * ActivityKey format (data-model.md Points Ledger.ActivityKey): <user>|<awardType>|<YYYY-MM-DD>[|<playId>].
 */
import type {
  GameId,
  IGameResult,
  ILedgerRow,
  IPlayToRecord,
  IPointsSummary,
  ITowerStackLeaderboard,
  ITowerStackScoreRow,
  PracticeReason
} from '../models/IPointsLedger';

export const MINI_GAMES_SOURCE = 'Mini Games';
export const MINI_GAMES_AWARD_TYPE = 'minigames';
export const MAX_GAME_POINTS = 10;
export const DETAILS_VERSION = 1;

/** Activity text written for each game (data-model.md Points Ledger.Activity). */
export const GAME_ACTIVITY: Record<GameId, string> = {
  WordScramble: 'Word Scramble',
  TowerStack: 'Tower Stack',
  AcronymMatch: 'Acronym Match'
};

const AWARD_TYPE = /^[a-z0-9-]+$/;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const pad2 = (n: number): string => (n < 10 ? `0${n}` : String(n));

/** FR-010: "today" is the user's device-local date, as YYYY-MM-DD. */
export const localDateKey = (now: Date): string =>
  `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

/** Research R1: the user part of the key. Email in lowercase; else the login name with '|' removed. */
export const userKey = (email: string | undefined, loginName: string | undefined): string => {
  const mail = (email ?? '').trim().toLowerCase();
  if (mail) {
    return mail;
  }
  const login = (loginName ?? '').trim().toLowerCase().replace(/\|/g, '_');
  if (!login) {
    throw new Error('The current user has no email or login name.');
  }
  return login;
};

const checkParts = (awardType: string, date: string): void => {
  if (!AWARD_TYPE.test(awardType)) {
    throw new Error(`Invalid award type "${awardType}".`);
  }
  if (!DATE_KEY.test(date)) {
    throw new Error(`Invalid date "${date}".`);
  }
};

/** FR-011: once-a-day award key. */
export const buildAwardKey = (user: string, awardType: string, date: string): string => {
  checkParts(awardType, date);
  return `${user}|${awardType}|${date}`;
};

/** FR-012: a key that is unique per play and never equal to the award key. */
export const buildPracticeKey = (user: string, awardType: string, date: string, playId: string): string => {
  checkParts(awardType, date);
  if (!playId) {
    throw new Error('A practice key needs a play id.');
  }
  return `${user}|${awardType}-practice|${date}|${playId}`;
};

/** The date segment of a key, or undefined when the key does not follow the contract (or is empty or null). */
export const keyDate = (key: string | undefined): string | undefined => {
  const date = (key ?? '').split('|')[2];
  return date && DATE_KEY.test(date) ? date : undefined;
};

const pointsOf = (row: ILedgerRow): number => {
  const points = row.Points;
  return typeof points === 'number' && isFinite(points) && points > 0 ? points : 0;
};

/**
 * FR-005 / FR-006: totals over all sources. Today is read from the key date, which is built from the
 * same local date as ActivityDate (research R3). `awardedToday` is true only for this source's award key.
 */
export const summarize = (
  rows: ILedgerRow[],
  user: string,
  date: string,
  awardType: string = MINI_GAMES_AWARD_TYPE
): IPointsSummary => {
  const awardKey = buildAwardKey(user, awardType, date).toLowerCase();
  let total = 0;
  let today = 0;
  let awardedToday = false;
  rows.forEach((row) => {
    const points = pointsOf(row);
    total += points;
    if (keyDate(row.ActivityKey) === date) {
      today += points;
    }
    if ((row.ActivityKey ?? '').toLowerCase() === awardKey) {
      awardedToday = true;
    }
  });
  return { total, today, awardedToday };
};

/** Selects the highest Tower Stack score, keeping the earliest ledger row for ties. */
export const selectTowerStackLeader = (
  rows: ITowerStackScoreRow[],
  current?: ITowerStackLeaderboard
): ITowerStackLeaderboard | undefined => {
  let leader = current;
  rows.forEach((row) => {
    if (row.Activity !== GAME_ACTIVITY.TowerStack) {
      return;
    }
    if (typeof row.Details !== 'string') {
      throw new Error('A Tower Stack ledger row has no score details.');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(row.Details);
    } catch {
      throw new Error('A Tower Stack ledger row has invalid score details.');
    }
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('A Tower Stack ledger row has invalid score details.');
    }

    const details = parsed as Record<string, unknown>;
    if (details.game !== 'TowerStack' || typeof details.rawScore !== 'number' ||
      !isFinite(details.rawScore) || details.rawScore % 1 !== 0 || details.rawScore < 0) {
      throw new Error('A Tower Stack ledger row has an invalid score.');
    }

    const title = typeof row.Title === 'string' ? row.Title.trim() : '';
    const playerName = title && title.toLowerCase() !== 'player' ? title : undefined;
    if (
      !leader ||
      details.rawScore > leader.score ||
      (details.rawScore === leader.score && !leader.playerName && playerName)
    ) {
      leader = { score: details.rawScore, playerName };
    }
  });
  return leader;
};

const DUPLICATE = /SPDuplicateValuesFoundException|duplicate values/i;

/** Research R4: SharePoint rejected the add because the unique ActivityKey already exists. */
export const isDuplicateKeyError = (error: unknown): boolean => {
  if (!(error instanceof Error)) {
    return false;
  }
  const status = (error as { status?: unknown }).status;
  return (status === 400 || status === 409 || status === 500) && DUPLICATE.test(error.message);
};

/** Escapes a value for a single-quoted OData string literal. */
export const odataEscape = (value: string): string => value.replace(/'/g, "''");

const TOWER_DIVISOR: Record<string, number> = { Easy: 3, Normal: 2, Hard: 1 };

const clampPoints = (value: number): number => {
  if (!isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.min(MAX_GAME_POINTS, Math.floor(value));
};

export interface IScoreContext {
  wordsInRound?: number;
  difficulty?: string;
  pairs?: number;
}

/** FR-027: the game's raw score as a whole number of points from 0 to 10. */
export const pointsForGame = (game: GameId, rawScore: number, ctx: IScoreContext): number => {
  const raw = isFinite(rawScore) ? rawScore : 0;
  switch (game) {
    case 'WordScramble': {
      const size = ctx.wordsInRound ?? 0;
      return size > 0 ? clampPoints(Math.round((MAX_GAME_POINTS * raw) / size)) : 0;
    }
    case 'TowerStack': {
      const divisor = TOWER_DIVISOR[ctx.difficulty ?? ''] ?? TOWER_DIVISOR.Normal;
      return clampPoints(raw / divisor);
    }
    case 'AcronymMatch': {
      const pairs = ctx.pairs ?? 0;
      return pairs > 0 ? clampPoints(Math.max(1, MAX_GAME_POINTS - (raw - pairs))) : 0;
    }
    default:
      return 0;
  }
};

const numberDetail = (value: string | number | undefined): number | undefined =>
  typeof value === 'number' ? value : undefined;

/** FR-025: the ledger play for a finished game (Source Mini Games, Details with schema version 1). */
export const buildPlay = (result: IGameResult, localDate: string): IPlayToRecord => {
  const points = pointsForGame(result.game, result.rawScore, {
    wordsInRound: numberDetail(result.details.wordsInRound),
    difficulty: typeof result.details.difficulty === 'string' ? result.details.difficulty : undefined,
    pairs: numberDetail(result.details.pairs)
  });
  return {
    source: MINI_GAMES_SOURCE,
    activity: GAME_ACTIVITY[result.game],
    awardType: MINI_GAMES_AWARD_TYPE,
    points,
    localDate,
    details: {
      v: DETAILS_VERSION,
      game: result.game,
      rawScore: result.rawScore,
      durationMs: Math.round(result.durationMs),
      ...result.details
    }
  };
};

export interface IRowOptions {
  key: string;
  points: number;
  activityDate: string;
  playerId: number;
  title: string;
  practiceReason?: PracticeReason;
}

/** The item body for a ledger add, using the internal names in data-model.md "List: Points Ledger". */
export interface ILedgerRowBody {
  Title: string;
  PlayerId: number;
  Source: string;
  Activity: string;
  Points: number;
  ActivityDate: string;
  ActivityKey: string;
  Details: string;
}

export const buildRow = (play: IPlayToRecord, options: IRowOptions): ILedgerRowBody => {
  const details = options.practiceReason ? { ...play.details, practiceReason: options.practiceReason } : play.details;
  return {
    Title: options.title.trim() || 'Player',
    PlayerId: options.playerId,
    Source: play.source,
    Activity: play.activity,
    Points: options.points,
    ActivityDate: options.activityDate,
    ActivityKey: options.key,
    Details: JSON.stringify(details)
  };
};

/** FR-028: which banner to show before and after a game. */
export const eligibilityMessage = (summary: IPointsSummary): 'canEarn' | 'practice' =>
  summary.awardedToday ? 'practice' : 'canEarn';
