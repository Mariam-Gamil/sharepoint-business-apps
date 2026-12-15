import {
  buildAwardKey,
  buildPlay,
  buildPracticeKey,
  buildRow,
  eligibilityMessage,
  isDuplicateKeyError,
  keyDate,
  localDateKey,
  MINI_GAMES_AWARD_TYPE,
  MINI_GAMES_SOURCE,
  odataEscape,
  pointsForGame,
  selectTowerStackLeader,
  summarize,
  userKey
} from './pointsLedger';
import type { IGameResult, IPlayToRecord, ITowerStackScoreRow } from '../models/IPointsLedger';

const USER = 'user@contoso.com';
/** SharePoint returns null for empty columns; the model types them as optional. */
const SP_NULL = null as unknown as undefined;
const TODAY = '2026-03-14';

describe('localDateKey (FR-010)', () => {
  it('pads month and day', () => {
    expect(localDateKey(new Date(2026, 0, 5, 12, 0, 0))).toBe('2026-01-05');
  });

  it('uses the local date just before midnight', () => {
    expect(localDateKey(new Date(2026, 2, 14, 23, 59, 59))).toBe('2026-03-14');
  });

  it('uses the local date just after midnight', () => {
    expect(localDateKey(new Date(2026, 2, 15, 0, 0, 1))).toBe('2026-03-15');
  });
});

describe('userKey (research R1)', () => {
  it('lowercases and trims the email', () => {
    expect(userKey('  User@Contoso.COM ', 'i:0#.f|membership|user@contoso.com')).toBe(USER);
  });

  it('falls back to the login name without pipes when the email is empty', () => {
    expect(userKey('', 'i:0#.f|membership|User@Contoso.com')).toBe('i:0#.f_membership_user@contoso.com');
  });

  it('throws when both are empty', () => {
    expect(() => userKey(' ', '')).toThrow();
  });
});

describe('buildAwardKey and buildPracticeKey (FR-011, FR-012)', () => {
  it('builds the award key', () => {
    expect(buildAwardKey(USER, 'minigames', TODAY)).toBe('user@contoso.com|minigames|2026-03-14');
  });

  it('rejects an award type with other characters', () => {
    expect(() => buildAwardKey(USER, 'Mini Games', TODAY)).toThrow();
    expect(() => buildAwardKey(USER, 'a|b', TODAY)).toThrow();
    expect(() => buildAwardKey(USER, '', TODAY)).toThrow();
  });

  it('rejects a malformed date', () => {
    expect(() => buildAwardKey(USER, 'minigames', '2026-3-14')).toThrow();
  });

  it('builds a practice key with the -practice suffix and the play id', () => {
    expect(buildPracticeKey(USER, 'minigames', TODAY, 'abc123')).toBe('user@contoso.com|minigames-practice|2026-03-14|abc123');
  });

  it('never equals the award key', () => {
    expect(buildPracticeKey(USER, 'minigames', TODAY, 'x')).not.toBe(buildAwardKey(USER, 'minigames', TODAY));
  });

  it('rejects an empty play id', () => {
    expect(() => buildPracticeKey(USER, 'minigames', TODAY, '')).toThrow();
  });
});

describe('keyDate', () => {
  it('returns the third segment', () => {
    expect(keyDate('user@contoso.com|minigames|2026-03-14')).toBe(TODAY);
    expect(keyDate('user@contoso.com|minigames-practice|2026-03-14|abc')).toBe(TODAY);
  });

  it('returns undefined for a malformed key', () => {
    expect(keyDate('user@contoso.com|minigames')).toBeUndefined();
    expect(keyDate('user@contoso.com|minigames|14/03/2026')).toBeUndefined();
    expect(keyDate('')).toBeUndefined();
    expect(keyDate(undefined)).toBeUndefined();
    expect(keyDate(SP_NULL)).toBeUndefined();
  });
});

describe('summarize (FR-005, FR-006)', () => {
  it('returns zeros for no rows', () => {
    expect(summarize([], USER, TODAY)).toEqual({ total: 0, today: 0, awardedToday: false });
  });

  it('sums all rows for the total and only today for today', () => {
    const rows = [
      { Points: 6, ActivityKey: `${USER}|minigames|2026-03-13` },
      { Points: 0, ActivityKey: `${USER}|minigames-practice|2026-03-13|a` },
      { Points: 4, ActivityKey: `${USER}|minigames|${TODAY}` },
      { Points: 0, ActivityKey: `${USER}|minigames-practice|${TODAY}|b` }
    ];
    expect(summarize(rows, USER, TODAY)).toEqual({ total: 10, today: 4, awardedToday: true });
  });

  it('is not awarded today when only yesterday has an award', () => {
    const rows = [{ Points: 6, ActivityKey: `${USER}|minigames|2026-03-13` }];
    expect(summarize(rows, USER, TODAY).awardedToday).toBe(false);
  });

  it('is awarded today even when today’s award was 0 points', () => {
    const rows = [{ Points: 0, ActivityKey: `${USER}|minigames|${TODAY}` }];
    expect(summarize(rows, USER, TODAY)).toEqual({ total: 0, today: 0, awardedToday: true });
  });

  it('compares the award key without regard to case', () => {
    const rows = [{ Points: 3, ActivityKey: `USER@contoso.com|minigames|${TODAY}` }];
    expect(summarize(rows, USER, TODAY).awardedToday).toBe(true);
  });

  it('counts null, missing, negative and non-number points as 0', () => {
    const rows = [
      { Points: SP_NULL, ActivityKey: `${USER}|minigames|${TODAY}` },
      { ActivityKey: `${USER}|x|${TODAY}` },
      { Points: -5, ActivityKey: `${USER}|x|${TODAY}` },
      { Points: Number.NaN, ActivityKey: `${USER}|x|${TODAY}` },
      { Points: 2, ActivityKey: `${USER}|x|${TODAY}` }
    ];
    expect(summarize(rows, USER, TODAY)).toEqual({ total: 2, today: 2, awardedToday: true });
  });

  // US4: other sources share the totals but not the Mini Games award.
  it('includes rows from other sources in total and today', () => {
    const rows = [
      { Points: 3, ActivityKey: `${USER}|daily-checkin|${TODAY}` },
      { Points: 2, ActivityKey: `${USER}|quiz|2026-03-01` }
    ];
    expect(summarize(rows, USER, TODAY)).toEqual({ total: 5, today: 3, awardedToday: false });
  });

  it('does not treat another source’s award as the Mini Games award', () => {
    const rows = [{ Points: 3, ActivityKey: `${USER}|daily-checkin|${TODAY}` }];
    expect(summarize(rows, USER, TODAY, MINI_GAMES_AWARD_TYPE).awardedToday).toBe(false);
    expect(summarize(rows, USER, TODAY, 'daily-checkin').awardedToday).toBe(true);
  });

  it('counts a row with a malformed key in total but not in today', () => {
    const rows = [
      { Points: 5, ActivityKey: 'broken' },
      { Points: 1, ActivityKey: SP_NULL }
    ];
    expect(summarize(rows, USER, TODAY)).toEqual({ total: 6, today: 0, awardedToday: false });
  });
});

describe('selectTowerStackLeader', () => {
  const row = (rawScore: number, title: string = 'Player One'): ITowerStackScoreRow => ({
    Activity: 'Tower Stack',
    Title: title,
    Details: JSON.stringify({ game: 'TowerStack', rawScore })
  });

  it('returns no leader when the ledger has no Tower Stack rows', () => {
    expect(selectTowerStackLeader([{ Activity: 'Word Scramble' }])).toBeUndefined();
  });

  it('selects the highest score and its recorded display name', () => {
    expect(selectTowerStackLeader([row(4), row(12, 'Player Two'), row(9)])).toEqual({
      score: 12,
      playerName: 'Player Two'
    });
  });

  it('keeps the first name for tied scores and replaces an unavailable name with a recorded name', () => {
    expect(selectTowerStackLeader([row(8, ''), row(8, 'Player Two'), row(8, 'Player Three')])).toEqual({
      score: 8,
      playerName: 'Player Two'
    });
  });

  it('keeps a valid score when the ledger only has the placeholder name', () => {
    expect(selectTowerStackLeader([row(3, ' Player ')])).toEqual({ score: 3, playerName: undefined });
  });

  it.each([
    { Activity: 'Tower Stack' },
    { Activity: 'Tower Stack', Details: '{' },
    { Activity: 'Tower Stack', Details: JSON.stringify({ game: 'WordScramble', rawScore: 4 }) },
    { Activity: 'Tower Stack', Details: JSON.stringify({ game: 'TowerStack', rawScore: -1 }) }
  ])('rejects invalid Tower Stack ledger data', (badRow) => {
    expect(() => selectTowerStackLeader([badRow])).toThrow(/invalid|no score/i);
  });

  it('combines leaders across pages without changing the existing winner on a tie', () => {
    const pageOne = selectTowerStackLeader([row(9, 'First')]);
    expect(selectTowerStackLeader([row(9, 'Second')], pageOne)).toEqual({ score: 9, playerName: 'First' });
  });
});

describe('isDuplicateKeyError (research R4)', () => {
  const err = (status: number, message: string): Error => Object.assign(new Error(message), { status });
  const DUP = 'The list item could not be added or updated because duplicate values were found in the following field(s) in the list: [ActivityKey].';

  it.each([400, 409, 500])('matches the duplicate-value message at status %i', (status) => {
    expect(isDuplicateKeyError(err(status, DUP))).toBe(true);
  });

  it('matches the exception type name', () => {
    expect(isDuplicateKeyError(err(500, 'Microsoft.SharePoint.SPDuplicateValuesFoundException'))).toBe(true);
  });

  it('is false for access denied, not found and other server errors', () => {
    expect(isDuplicateKeyError(err(403, 'Access denied'))).toBe(false);
    expect(isDuplicateKeyError(err(404, 'List does not exist'))).toBe(false);
    expect(isDuplicateKeyError(err(500, 'Something else went wrong'))).toBe(false);
    expect(isDuplicateKeyError(err(403, DUP))).toBe(false);
  });

  it('is false for a network error and for non-errors', () => {
    expect(isDuplicateKeyError(new TypeError('Failed to fetch'))).toBe(false);
    expect(isDuplicateKeyError(undefined)).toBe(false);
    expect(isDuplicateKeyError('duplicate values')).toBe(false);
  });
});

describe('odataEscape', () => {
  it('doubles single quotes', () => {
    expect(odataEscape("o'brien@contoso.com|minigames|2026-03-14")).toBe("o''brien@contoso.com|minigames|2026-03-14");
  });

  it('leaves other text unchanged', () => {
    expect(odataEscape('abc')).toBe('abc');
  });
});

describe('pointsForGame (FR-027)', () => {
  it.each([
    [0, 5, 0],
    [3, 5, 6],
    [5, 5, 10],
    [1, 3, 3],
    [2, 3, 7]
  ])('Word Scramble: %i of %i correct = %i points', (correct, wordsInRound, expected) => {
    expect(pointsForGame('WordScramble', correct, { wordsInRound })).toBe(expected);
  });

  it('Word Scramble: no words in the round = 0 points', () => {
    expect(pointsForGame('WordScramble', 3, { wordsInRound: 0 })).toBe(0);
    expect(pointsForGame('WordScramble', 3, {})).toBe(0);
  });

  it.each([
    ['Easy', 13, 4],
    ['Normal', 13, 6],
    ['Hard', 13, 10],
    ['Hard', 25, 10],
    ['Normal', 0, 0],
    ['Easy', 2, 0],
    ['Unknown', 13, 6]
  ])('Tower Stack %s: %i blocks = %i points', (difficulty, blocks, expected) => {
    expect(pointsForGame('TowerStack', blocks, { difficulty: difficulty as string })).toBe(expected);
  });

  it.each([
    [6, 6, 10],
    [9, 6, 7],
    [26, 6, 1],
    [4, 6, 10]
  ])('Acronym Match: %i moves with %i pairs = %i points', (moves, pairs, expected) => {
    expect(pointsForGame('AcronymMatch', moves, { pairs })).toBe(expected);
  });

  it('Acronym Match without a pair count = 0 points', () => {
    expect(pointsForGame('AcronymMatch', 6, {})).toBe(0);
  });

  it('is always a whole number from 0 to 10', () => {
    expect(pointsForGame('TowerStack', -4, { difficulty: 'Hard' })).toBe(0);
    expect(pointsForGame('WordScramble', 50, { wordsInRound: 5 })).toBe(10);
    expect(pointsForGame('WordScramble', Number.NaN, { wordsInRound: 5 })).toBe(0);
  });
});

describe('buildPlay (FR-025)', () => {
  const result: IGameResult = {
    game: 'TowerStack',
    rawScore: 13,
    durationMs: 48210,
    details: { difficulty: 'Normal' }
  };

  it('builds a Mini Games play with points and Details', () => {
    expect(buildPlay(result, TODAY)).toEqual({
      source: MINI_GAMES_SOURCE,
      activity: 'Tower Stack',
      awardType: 'minigames',
      points: 6,
      localDate: TODAY,
      details: { v: 1, game: 'TowerStack', rawScore: 13, durationMs: 48210, difficulty: 'Normal' }
    });
  });

  it('uses the display name of each game as the Activity', () => {
    expect(buildPlay({ ...result, game: 'WordScramble', details: { wordsInRound: 5 } }, TODAY).activity).toBe('Word Scramble');
    expect(buildPlay({ ...result, game: 'AcronymMatch', details: { pairs: 6 } }, TODAY).activity).toBe('Acronym Match');
  });

  it('rounds the duration to whole milliseconds', () => {
    expect(buildPlay({ ...result, durationMs: 12.7 }, TODAY).details.durationMs).toBe(13);
  });
});

describe('buildRow', () => {
  const play: IPlayToRecord = {
    source: 'Mini Games',
    activity: 'Word Scramble',
    awardType: 'minigames',
    points: 6,
    localDate: TODAY,
    details: { v: 1, game: 'WordScramble', rawScore: 3, durationMs: 1000, wordsInRound: 5 }
  };

  it('maps to the internal column names', () => {
    expect(
      buildRow(play, { key: `${USER}|minigames|${TODAY}`, points: 6, activityDate: '2026-03-13T22:00:00Z', playerId: 7, title: 'Pat' })
    ).toEqual({
      Title: 'Pat',
      PlayerId: 7,
      Source: 'Mini Games',
      Activity: 'Word Scramble',
      Points: 6,
      ActivityDate: '2026-03-13T22:00:00Z',
      ActivityKey: `${USER}|minigames|${TODAY}`,
      Details: JSON.stringify(play.details)
    });
  });

  it('adds the practice reason to Details for practice rows', () => {
    const row = buildRow(play, { key: 'k', points: 0, activityDate: 'd', playerId: 7, title: 'Pat', practiceReason: 'raceLost' });
    expect(JSON.parse(row.Details)).toEqual({ ...play.details, practiceReason: 'raceLost' });
    expect(row.Points).toBe(0);
  });

  it('uses a placeholder title when the display name is empty', () => {
    expect(buildRow(play, { key: 'k', points: 0, activityDate: 'd', playerId: 7, title: ' ' }).Title).toBe('Player');
  });
});

describe('eligibilityMessage (FR-028)', () => {
  it('says the user can earn when not awarded today', () => {
    expect(eligibilityMessage({ total: 0, today: 0, awardedToday: false })).toBe('canEarn');
  });

  it('says practice when already awarded', () => {
    expect(eligibilityMessage({ total: 6, today: 6, awardedToday: true })).toBe('practice');
  });
});
