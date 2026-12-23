import { Logger, LogLevel } from '@pnp/logging';
import type { IList } from '@pnp/sp/lists';
import { getSP } from './sp';
import { toServiceError } from './ServiceError';
import { MAX_PAGE, pagesOf, readAllPages } from './paging';
import {
  buildAwardKey,
  buildPracticeKey,
  buildRow,
  GAME_ACTIVITY,
  isDuplicateKeyError,
  odataEscape,
  selectTowerStackLeader,
  summarize,
  userKey
} from '../logic/pointsLedger';
import type {
  ILedgerRow,
  ILedgerUser,
  IPlayToRecord,
  IPointsLedgerService,
  IPointsSummary,
  ITowerStackLeaderboard,
  ITowerStackScoreRow,
  PracticeReason,
  RecordOutcome
} from '../models/IPointsLedger';

const SERVICE = 'PointsLedgerService';

/** 12 hex characters, unique per play (research R1). Uses the browser's crypto when it has one. */
const newPlayId = (): string => {
  const bytes: number[] = [];
  const cryptoApi = (window as unknown as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (cryptoApi?.getRandomValues) {
    const buffer = new Uint8Array(6);
    cryptoApi.getRandomValues(buffer);
    for (let i = 0; i < buffer.length; i++) {
      bytes.push(buffer[i]);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      bytes.push(Math.floor(Math.random() * 256));
    }
  }
  return bytes.map((b) => (b < 16 ? '0' : '') + b.toString(16)).join('');
};

/**
 * Reads and appends rows in the shared Points Ledger list (contracts/ledger-service.md).
 * Rows are only added, never edited or deleted. Rules come from src/logic/pointsLedger.ts.
 * Log lines hold only the service, operation, list title and status: never the key (it holds the email).
 */
export class PointsLedgerService implements IPointsLedgerService {
  private readonly _listTitle: string;
  private readonly _user: ILedgerUser;
  private _currentUserId: Promise<number> | undefined;

  public constructor(listTitle: string, user: ILedgerUser) {
    this._listTitle = listTitle;
    this._user = user;
  }

  public async getSummary(localDate: string): Promise<IPointsSummary> {
    try {
      const playerId = await this._userId();
      const query = this._list()
        .items.select('Points', 'ActivityKey')
        .filter(`PlayerId eq ${playerId}`)
        .orderBy('ID', true)
        .top(MAX_PAGE);
      const rows = await readAllPages<ILedgerRow>(query, MAX_PAGE);
      return summarize(rows, this._userKey(), localDate);
    } catch (error) {
      throw toServiceError(error, SERVICE, 'getSummary', this._listTitle);
    }
  }

  public async getTowerStackLeaderboard(): Promise<ITowerStackLeaderboard | undefined> {
    try {
      const query = this._list()
        .items.select('Title', 'Activity', 'Details')
        .filter(`Activity eq '${GAME_ACTIVITY.TowerStack}'`)
        .orderBy('ID', true)
        .top(MAX_PAGE);
      const pages = pagesOf<ITowerStackScoreRow>(query);
      let leader: ITowerStackLeaderboard | undefined;
      for (;;) {
        const page = await pages.next();
        if (page.done) {
          return leader;
        }
        const rows = page.value ?? [];
        leader = selectTowerStackLeader(rows, leader);
        if (rows.length < MAX_PAGE) {
          return leader;
        }
      }
    } catch (error) {
      throw toServiceError(error, SERVICE, 'getTowerStackLeaderboard', this._listTitle);
    }
  }

  public async recordPlay(play: IPlayToRecord, knownAwarded: boolean): Promise<RecordOutcome> {
    try {
      const user = this._userKey();
      const playerId = await this._userId();
      const awardKey = buildAwardKey(user, play.awardType, play.localDate);
      let reason: PracticeReason | undefined = knownAwarded ? 'alreadyAwarded' : undefined;

      if (!reason) {
        const found = (await this._list()
          .items.select('Id')
          .filter(`ActivityKey eq '${odataEscape(awardKey)}'`)
          .top(1)()) as unknown[];
        if (found && found.length > 0) {
          reason = 'alreadyAwarded';
        }
      }

      // Date-only columns hold midnight in the site timezone (research R3).
      const activityDate = await getSP().web.regionalSettings.timeZone.localTimeToUTC(`${play.localDate}T00:00:00`);
      const base = { activityDate, playerId, title: this._user.displayName ?? '' };

      if (!reason) {
        try {
          await this._list().items.add(buildRow(play, { ...base, key: awardKey, points: play.points }));
          return { outcome: 'awarded', points: play.points };
        } catch (error) {
          if (!isDuplicateKeyError(error)) {
            throw error;
          }
          Logger.write(`${SERVICE}.recordPlay: award already saved on list "${this._listTitle}", saving as practice`, LogLevel.Warning);
          reason = 'raceLost';
        }
      }

      const practiceKey = buildPracticeKey(user, play.awardType, play.localDate, newPlayId());
      await this._list().items.add(buildRow(play, { ...base, key: practiceKey, points: 0, practiceReason: reason }));
      return { outcome: 'practice', reason };
    } catch (error) {
      throw toServiceError(error, SERVICE, 'recordPlay', this._listTitle);
    }
  }

  private _list(): IList {
    return getSP().web.lists.getByTitle(this._listTitle);
  }

  private _userKey(): string {
    return userKey(this._user.email, this._user.loginName);
  }

  /** Current user's id on this site (person fields store a site-specific id). Read once; a failure clears the cache. */
  private _userId(): Promise<number> {
    if (!this._currentUserId) {
      this._currentUserId = (getSP().web.currentUser.select('Id')() as Promise<{ Id: number }>).then((user) => user.Id);
      this._currentUserId.catch(() => {
        this._currentUserId = undefined;
      });
    }
    return this._currentUserId;
  }
}
