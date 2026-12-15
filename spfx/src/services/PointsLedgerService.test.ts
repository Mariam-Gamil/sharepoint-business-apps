jest.mock('./sp');

import { Logger } from '@pnp/logging';
import { PointsLedgerService } from './PointsLedgerService';
import { ServiceError } from './ServiceError';
import type { IPlayToRecord, ITowerStackScoreRow } from '../models/IPointsLedger';

// Take the helpers from the mocked module itself, so they control the same getSP the service uses.
const { mockSPResult, mockSPError, mockPages } = jest.requireMock<typeof import('./__mocks__/sp')>('./sp');

const LIST = 'Points Ledger';
const TODAY = '2026-03-14';
const USER = { email: "O'Brien@Contoso.com", loginName: 'i:0#.f|membership|obrien@contoso.com', displayName: 'Pat O’Brien' };
const KEY = "o'brien@contoso.com|minigames|2026-03-14";

const httpError = (status: number, message = 'boom'): Error => Object.assign(new Error(message), { status });
const DUPLICATE = httpError(
  500,
  'Error making HttpClient request in queryable [500] ::> {"odata.error":{"code":"-2130575169, Microsoft.SharePoint.SPDuplicateValuesFoundException","message":{"value":"The list item could not be added or updated because duplicate values were found in the following field(s) in the list: [ActivityKey]."}}}'
);

const play: IPlayToRecord = {
  source: 'Mini Games',
  activity: 'Word Scramble',
  awardType: 'minigames',
  points: 6,
  localDate: TODAY,
  details: { v: 1, game: 'WordScramble', rawScore: 3, durationMs: 1000, wordsInRound: 5 }
};

const loggedText = (): string => (Logger.write as jest.Mock).mock.calls.map((call) => String(call[0])).join('\n');

describe('PointsLedgerService.getSummary', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads the user’s rows with select, filter, orderBy and top, then summarizes them', async () => {
    const chain = mockSPResult({ Id: 7 });
    mockPages(chain, [
      [
        { Points: 6, ActivityKey: KEY },
        { Points: 0, ActivityKey: "o'brien@contoso.com|minigames-practice|2026-03-14|a" },
        { Points: 3, ActivityKey: "o'brien@contoso.com|minigames|2026-03-13" }
      ]
    ]);

    const summary = await new PointsLedgerService(LIST, USER).getSummary(TODAY);

    expect(chain.getByTitle).toHaveBeenCalledWith(LIST);
    expect(chain.select).toHaveBeenCalledWith('Id');
    expect(chain.select).toHaveBeenCalledWith('Points', 'ActivityKey');
    expect(chain.filter).toHaveBeenCalledWith('PlayerId eq 7');
    expect(chain.orderBy).toHaveBeenCalledWith('ID', true);
    expect(chain.top).toHaveBeenCalledWith(5000);
    expect(summary).toEqual({ total: 9, today: 6, awardedToday: true });
  });

  it('reads every page when a page is full', async () => {
    const chain = mockSPResult({ Id: 7 });
    const fullPage = Array.from({ length: 5000 }, () => ({ Points: 1, ActivityKey: "o'brien@contoso.com|x|2026-01-01" }));
    mockPages(chain, [fullPage, [{ Points: 2, ActivityKey: KEY }]]);

    const summary = await new PointsLedgerService(LIST, USER).getSummary(TODAY);

    expect(summary).toEqual({ total: 5002, today: 2, awardedToday: true });
  });

  it('returns zeros when the user has no rows', async () => {
    const chain = mockSPResult({ Id: 7 });
    mockPages(chain, [[]]);

    expect(await new PointsLedgerService(LIST, USER).getSummary(TODAY)).toEqual({ total: 0, today: 0, awardedToday: false });
  });

  it('reads the current user id once per service', async () => {
    const chain = mockSPResult({ Id: 7 });
    mockPages(chain, [[]]);
    const service = new PointsLedgerService(LIST, USER);

    await service.getSummary(TODAY);
    await service.getSummary(TODAY);

    expect(chain.select.mock.calls.filter((call: unknown[]) => call[0] === 'Id' && call.length === 1)).toHaveLength(1);
  });

  it('throws ListNotFound for a missing list', async () => {
    const chain = mockSPResult({ Id: 7 });
    mockPages(chain, [httpError(404)]);

    await expect(new PointsLedgerService(LIST, USER).getSummary(TODAY)).rejects.toMatchObject({
      kind: 'ListNotFound',
      message: 'List Points Ledger not found. Run the provisioning script.'
    });
  });

  it('throws AccessDenied for 403', async () => {
    mockSPError(httpError(403));

    const error = await new PointsLedgerService(LIST, USER).getSummary(TODAY).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceError);
    expect((error as ServiceError).kind).toBe('AccessDenied');
  });

  it('reads the user id again after a failure', async () => {
    const chain = mockSPError(httpError(500));
    const service = new PointsLedgerService(LIST, USER);
    await expect(service.getSummary(TODAY)).rejects.toBeInstanceOf(ServiceError);

    chain.mockImplementation(() => Promise.resolve({ Id: 7 }));
    mockPages(chain, [[]]);

    expect(await service.getSummary(TODAY)).toEqual({ total: 0, today: 0, awardedToday: false });
  });
});

describe('PointsLedgerService.getTowerStackLeaderboard', () => {
  beforeEach(() => jest.clearAllMocks());

  const scoreRow = (rawScore: number, title: string): ITowerStackScoreRow => ({
    Activity: 'Tower Stack',
    Title: title,
    Details: JSON.stringify({ game: 'TowerStack', rawScore })
  });

  it('reads Tower Stack score details only and returns the highest recorded player', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [[scoreRow(4, 'Pat'), scoreRow(12, 'Alex'), scoreRow(9, 'Sam')]]);

    const leader = await new PointsLedgerService(LIST, USER).getTowerStackLeaderboard();

    expect(chain.getByTitle).toHaveBeenCalledWith(LIST);
    expect(chain.select).toHaveBeenCalledWith('Title', 'Activity', 'Details');
    expect(chain.filter).toHaveBeenCalledWith("Activity eq 'Tower Stack'");
    expect(chain.orderBy).toHaveBeenCalledWith('ID', true);
    expect(chain.top).toHaveBeenCalledWith(5000);
    expect(leader).toEqual({ score: 12, playerName: 'Alex' });
  });

  it('pages through a full result set and keeps the earliest row for tied scores', async () => {
    const chain = mockSPResult(undefined);
    const fullPage = Array.from({ length: 5000 }, () => scoreRow(10, 'First'));
    mockPages(chain, [fullPage, [scoreRow(20, 'Highest'), scoreRow(20, 'Later tie')]]);

    expect(await new PointsLedgerService(LIST, USER).getTowerStackLeaderboard()).toEqual({
      score: 20,
      playerName: 'Highest'
    });
  });

  it('returns undefined when there are no Tower Stack scores', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [[]]);

    expect(await new PointsLedgerService(LIST, USER).getTowerStackLeaderboard()).toBeUndefined();
  });

  it('surfaces list and permission errors', async () => {
    const missing = mockSPResult(undefined);
    mockPages(missing, [httpError(404)]);
    await expect(new PointsLedgerService(LIST, USER).getTowerStackLeaderboard()).rejects.toMatchObject({
      kind: 'ListNotFound'
    });

    const denied = mockSPResult(undefined);
    mockPages(denied, [httpError(403)]);
    await expect(new PointsLedgerService(LIST, USER).getTowerStackLeaderboard()).rejects.toMatchObject({
      kind: 'AccessDenied'
    });
  });

  it('surfaces malformed score data rather than reporting an empty leaderboard', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [[{ Activity: 'Tower Stack', Title: 'Pat', Details: '{' }]]);

    await expect(new PointsLedgerService(LIST, USER).getTowerStackLeaderboard()).rejects.toMatchObject({
      kind: 'Unknown'
    });
  });
});

describe('PointsLedgerService.recordPlay', () => {
  beforeEach(() => jest.clearAllMocks());

  /** chain() resolves the user id first, then the result of the award-key check. */
  const setup = (existing: unknown[] = []): ReturnType<typeof mockSPResult> => {
    const chain = mockSPResult(undefined);
    chain.mockResolvedValueOnce({ Id: 7 }).mockResolvedValueOnce(existing);
    return chain;
  };

  it('checks the escaped award key, then adds the award row', async () => {
    const chain = setup([]);

    const outcome = await new PointsLedgerService(LIST, USER).recordPlay(play, false);

    expect(outcome).toEqual({ outcome: 'awarded', points: 6 });
    expect(chain.filter).toHaveBeenCalledWith("ActivityKey eq 'o''brien@contoso.com|minigames|2026-03-14'");
    expect(chain.top).toHaveBeenCalledWith(1);
    expect(chain.localTimeToUTC).toHaveBeenCalledWith('2026-03-14T00:00:00');
    expect(chain.add).toHaveBeenCalledTimes(1);
    expect(chain.add).toHaveBeenCalledWith({
      Title: 'Pat O’Brien',
      PlayerId: 7,
      Source: 'Mini Games',
      Activity: 'Word Scramble',
      Points: 6,
      ActivityDate: '2026-03-14T00:00:00Z',
      ActivityKey: KEY,
      Details: JSON.stringify(play.details)
    });
  });

  it('saves practice without a check when the award is already known', async () => {
    const chain = mockSPResult({ Id: 7 });

    const outcome = await new PointsLedgerService(LIST, USER).recordPlay(play, true);

    expect(outcome).toEqual({ outcome: 'practice', reason: 'alreadyAwarded' });
    expect(chain.filter).not.toHaveBeenCalled();
    expect(chain.add).toHaveBeenCalledTimes(1);
    const body = chain.add.mock.calls[0][0];
    expect(body.Points).toBe(0);
    expect(body.ActivityKey).toMatch(/^o'brien@contoso\.com\|minigames-practice\|2026-03-14\|[0-9a-f]{12}$/);
    expect(JSON.parse(body.Details).practiceReason).toBe('alreadyAwarded');
  });

  it('saves practice when the check finds today’s award', async () => {
    const chain = setup([{ Id: 99 }]);

    const outcome = await new PointsLedgerService(LIST, USER).recordPlay(play, false);

    expect(outcome).toEqual({ outcome: 'practice', reason: 'alreadyAwarded' });
    expect(chain.add).toHaveBeenCalledTimes(1);
    expect(chain.add.mock.calls[0][0].Points).toBe(0);
  });

  it('saves practice when the list rejects a duplicate key (two tabs)', async () => {
    const chain = setup([]);
    chain.add.mockRejectedValueOnce(DUPLICATE);

    const outcome = await new PointsLedgerService(LIST, USER).recordPlay(play, false);

    expect(outcome).toEqual({ outcome: 'practice', reason: 'raceLost' });
    expect(chain.add).toHaveBeenCalledTimes(2);
    expect(chain.add.mock.calls[0][0].ActivityKey).toBe(KEY);
    const practice = chain.add.mock.calls[1][0];
    expect(practice.Points).toBe(0);
    expect(practice.ActivityKey).toContain('|minigames-practice|');
    expect(JSON.parse(practice.Details).practiceReason).toBe('raceLost');
  });

  it('gives each practice play a different key', async () => {
    const chain = mockSPResult({ Id: 7 });
    const service = new PointsLedgerService(LIST, USER);

    await service.recordPlay(play, true);
    await service.recordPlay(play, true);

    expect(chain.add.mock.calls[0][0].ActivityKey).not.toBe(chain.add.mock.calls[1][0].ActivityKey);
  });

  it('throws on any other add error and does not add a second row', async () => {
    const chain = setup([]);
    chain.add.mockRejectedValueOnce(httpError(403));

    await expect(new PointsLedgerService(LIST, USER).recordPlay(play, false)).rejects.toMatchObject({ kind: 'AccessDenied' });
    expect(chain.add).toHaveBeenCalledTimes(1);
  });

  it('throws when the practice add fails', async () => {
    const chain = mockSPResult({ Id: 7 });
    chain.add.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(new PointsLedgerService(LIST, USER).recordPlay(play, true)).rejects.toMatchObject({ kind: 'Unknown' });
  });

  it('throws ListNotFound when the check finds no list', async () => {
    const chain = mockSPResult(undefined);
    chain.mockResolvedValueOnce({ Id: 7 }).mockRejectedValueOnce(httpError(404));

    await expect(new PointsLedgerService(LIST, USER).recordPlay(play, false)).rejects.toMatchObject({ kind: 'ListNotFound' });
    expect(chain.add).not.toHaveBeenCalled();
  });

  it('throws when the timezone conversion fails, before adding anything', async () => {
    const chain = setup([]);
    chain.localTimeToUTC.mockRejectedValueOnce(httpError(500));

    await expect(new PointsLedgerService(LIST, USER).recordPlay(play, false)).rejects.toBeInstanceOf(ServiceError);
    expect(chain.add).not.toHaveBeenCalled();
  });

  it('never logs the email, the key or the display name', async () => {
    const chain = setup([]);
    chain.add.mockRejectedValueOnce(DUPLICATE).mockRejectedValueOnce(httpError(500));

    await new PointsLedgerService(LIST, USER).recordPlay(play, false).catch(() => undefined);

    const text = loggedText();
    expect(text).not.toEqual('');
    expect(text.toLowerCase()).not.toContain('contoso');
    expect(text).not.toContain('Pat');
  });
});
