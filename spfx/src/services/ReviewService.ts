import { Logger, LogLevel } from '@pnp/logging';
import type { IList } from '@pnp/sp/lists';
import { EDIT_LIST_ITEMS, getWeb } from './sp';
import { getStatus, ServiceError, toServiceError, ValidationError } from './ServiceError';
import {
  buildApprovePayload,
  buildRejectPayload,
  displayTitle,
  parseRequiredActions,
  safeSourceUrl,
  statusFilterForTab,
  validateApprove,
  validateReject
} from '../logic/cbeReview';
import {
  ICircular,
  IPageResult,
  IReviewService,
  REVIEW_STATUSES,
  StatusTab,
  TabCounts,
  Team
} from '../models/ICircular';

/**
 * Raw library item, using the internal names from docs/business-cycles/cbe-circular-review.md.
 * SharePoint returns null for empty columns.
 */
export interface ICircularListItem {
  Id: number;
  FileLeafRef?: string;
  FileRef?: string;
  DocumentId?: string;
  RegTitle?: string;
  SummaryEn?: string;
  EffectiveDate?: string;
  RequiredActionsEn?: string;
  SuggestedTeams?: string[];
  FinalTeams?: string[];
  Reason?: string;
  Confidence?: string;
  ReviewStatus?: string;
  ReviewNote?: string;
  ReviewedBy?: { Title?: string };
  ReviewedAt?: string;
  SourceUrl?: string;
  ProcessedAt?: string;
  FieldValuesAsText?: { EffectiveDate?: string; ProcessedAt?: string; ReviewedAt?: string };
  'odata.etag'?: string;
  __metadata?: { etag?: string };
}

/** Shape of a PnPjs v4 async page iterator (items collection). */
interface IPageIterator<T> {
  next(): Promise<{ done?: boolean; value?: T[] }>;
}

/** Largest page SharePoint returns for list items. */
const MAX_PAGE = 5000;
const SERVICE = 'ReviewService';

const asyncIteratorKey = (): symbol =>
  (window as unknown as { Symbol: { asyncIterator: symbol } }).Symbol.asyncIterator;

/**
 * PnPjs v4 pages items with an async iterator that follows odata.nextLink.
 * The ES5 build has no for-await, so the iterator is read by hand.
 */
const pagesOf = <T>(collection: unknown): IPageIterator<T> =>
  (collection as Record<symbol, () => IPageIterator<T>>)[asyncIteratorKey()]();

/** SharePoint answers 500 with SPQueryThrottledException when a query passes the list view threshold. */
const isThrottled = (error: unknown): boolean =>
  getStatus(error) === 500 &&
  /SPQueryThrottledException|list view threshold/i.test(String((error as { message?: unknown } | undefined)?.message ?? ''));

const text = (value: string | undefined): string => value ?? '';

/** Reads and writes circulars in the worker-owned CBE library. One instance per library. */
export class ReviewService implements IReviewService {
  /** Columns for the list view. */
  public static readonly listFields: string[] = [
    'Id',
    'FileLeafRef',
    'FileRef',
    'RegTitle',
    'SummaryEn',
    'EffectiveDate',
    'SuggestedTeams',
    'FinalTeams',
    'Confidence',
    'ReviewStatus',
    'ProcessedAt',
    'FieldValuesAsText/EffectiveDate',
    'FieldValuesAsText/ProcessedAt'
  ];

  /** Columns for the details panel (fresh read before a decision). */
  public static readonly detailFields: string[] = [
    ...ReviewService.listFields,
    'DocumentId',
    'RequiredActionsEn',
    'Reason',
    'ReviewNote',
    'ReviewedAt',
    'ReviewedBy/Title',
    'SourceUrl',
    'FieldValuesAsText/ReviewedAt'
  ];

  private readonly _libraryTitle: string;
  private readonly _siteUrl?: string;
  private _currentUserId: Promise<number> | undefined;

  public constructor(libraryTitle: string, siteUrl?: string) {
    this._libraryTitle = libraryTitle;
    this._siteUrl = siteUrl && siteUrl.trim() ? siteUrl.trim() : undefined;
  }

  public static mapItem(item: ICircularListItem): ICircular {
    const fileName = text(item.FileLeafRef);
    const asText = item.FieldValuesAsText ?? {};
    return {
      id: item.Id,
      etag: item['odata.etag'] ?? item.__metadata?.etag,
      fileName,
      fileUrl: text(item.FileRef),
      documentId: text(item.DocumentId),
      title: displayTitle(item.RegTitle, fileName),
      summary: text(item.SummaryEn),
      effectiveDate: item.EffectiveDate ?? undefined,
      effectiveDateText: text(asText.EffectiveDate),
      requiredActions: parseRequiredActions(item.RequiredActionsEn),
      suggestedTeams: item.SuggestedTeams ?? [],
      finalTeams: item.FinalTeams ?? [],
      reason: text(item.Reason),
      confidence: text(item.Confidence),
      status: text(item.ReviewStatus),
      reviewNote: text(item.ReviewNote),
      reviewedBy: item.ReviewedBy?.Title ?? undefined,
      reviewedAtText: text(asText.ReviewedAt),
      sourceUrl: safeSourceUrl(item.SourceUrl),
      processedAt: item.ProcessedAt ?? undefined,
      processedAtText: text(asText.ProcessedAt)
    };
  }

  /**
   * First page of a tab, newest ProcessedAt first. ReviewStatus and ProcessedAt are indexed (DEC-03).
   * If SharePoint still throttles the sort, retry once ordered by ID (always indexed).
   */
  public async getPage(tab: StatusTab, pageSize: number): Promise<IPageResult> {
    try {
      return await this._firstPage(tab, pageSize, false);
    } catch (error) {
      if (!isThrottled(error)) {
        throw toServiceError(error, SERVICE, 'getPage', this._libraryTitle);
      }
      Logger.write(`${SERVICE}.getPage throttled on "${this._libraryTitle}", retrying ordered by ID`, LogLevel.Warning);
      try {
        return await this._firstPage(tab, pageSize, true);
      } catch (retryError) {
        throw toServiceError(retryError, SERVICE, 'getPage', this._libraryTitle);
      }
    }
  }

  /** Count per tab. Statuses are counted with Id-only pages; All uses the library's ItemCount. */
  public async getCounts(): Promise<TabCounts> {
    try {
      const [statusCounts, total] = await Promise.all([
        Promise.all(REVIEW_STATUSES.map((status) => this._countStatus(status))),
        this._list().select('ItemCount')() as Promise<{ ItemCount?: number }>
      ]);
      const counts = { All: total?.ItemCount ?? 0 } as TabCounts;
      REVIEW_STATUSES.forEach((status, index) => {
        counts[status] = statusCounts[index];
      });
      return counts;
    } catch (error) {
      throw toServiceError(error, SERVICE, 'getCounts', this._libraryTitle);
    }
  }

  public async getCircular(id: number): Promise<ICircular> {
    try {
      const item: ICircularListItem = await this._list()
        .items.getById(id)
        .select(...ReviewService.detailFields)
        .expand('ReviewedBy', 'FieldValuesAsText')();
      return ReviewService.mapItem(item);
    } catch (error) {
      throw toServiceError(error, SERVICE, 'getCircular', this._libraryTitle);
    }
  }

  /** Hides decision controls for Read users. SharePoint still enforces the real permission on save. */
  public async canEditItems(): Promise<boolean> {
    try {
      return await this._list().currentUserHasPermissions(EDIT_LIST_ITEMS);
    } catch {
      Logger.write(`${SERVICE}.canEditItems failed on list "${this._libraryTitle}"; treating the user as read-only`, LogLevel.Warning);
      return false;
    }
  }

  public async approve(id: number, etag: string, finalTeams: Team[], note: string): Promise<void> {
    const check = validateApprove(finalTeams);
    if (!check.ok) {
      throw new ValidationError(check.reason);
    }
    await this._write(id, etag, 'approve', async () => buildApprovePayload(finalTeams, note, await this._userId(), new Date()));
  }

  public async reject(id: number, etag: string, note: string): Promise<void> {
    const check = validateReject(note);
    if (!check.ok) {
      throw new ValidationError(check.reason);
    }
    await this._write(id, etag, 'reject', async () => buildRejectPayload(note, await this._userId(), new Date()));
  }

  private _list(): IList {
    return getWeb(this._siteUrl).lists.getByTitle(this._libraryTitle);
  }

  private async _firstPage(tab: StatusTab, pageSize: number, orderById: boolean): Promise<IPageResult> {
    let query = this._list().items.select(...ReviewService.listFields).expand('FieldValuesAsText');
    const filter = statusFilterForTab(tab);
    if (filter) {
      query = query.filter(filter);
    }
    query = orderById ? query.orderBy('ID', false) : query.orderBy('ProcessedAt', false);
    query = query.top(pageSize);
    return this._readPage(pagesOf<ICircularListItem>(query), pageSize, orderById);
  }

  private async _readPage(pages: IPageIterator<ICircularListItem>, pageSize: number, orderById: boolean): Promise<IPageResult> {
    const result = await pages.next();
    const raw = result.done ? [] : result.value ?? [];
    // The iterator only knows there is no next page after asking for it, so a full page means "maybe more".
    const hasNext = raw.length >= pageSize;
    return {
      items: raw.map(ReviewService.mapItem),
      hasNext,
      next: hasNext
        ? async () => {
            try {
              return await this._readPage(pages, pageSize, orderById);
            } catch (error) {
              throw toServiceError(error, SERVICE, 'getPage', this._libraryTitle);
            }
          }
        : undefined,
      sortedByIdFallback: orderById
    };
  }

  private async _countStatus(status: string): Promise<number> {
    const query = this._list()
      .items.select('Id')
      .filter(statusFilterForTab(status as StatusTab) as string)
      .top(MAX_PAGE);
    const pages = pagesOf<{ Id: number }>(query);
    let count = 0;
    for (;;) {
      const page = await pages.next();
      if (page.done) {
        return count;
      }
      const size = (page.value ?? []).length;
      count += size;
      if (size < MAX_PAGE) {
        return count;
      }
    }
  }

  /** Current user's id on the library's site (person fields store a site-specific user id). Read once. */
  private _userId(): Promise<number> {
    if (!this._currentUserId) {
      this._currentUserId = (getWeb(this._siteUrl).currentUser.select('Id')() as Promise<{ Id: number }>).then((user) => user.Id);
      this._currentUserId.catch(() => {
        this._currentUserId = undefined;
      });
    }
    return this._currentUserId;
  }

  /** Writes with If-Match so a decision never overwrites a newer version of the item. */
  private async _write(id: number, etag: string, operation: string, payload: () => Promise<object>): Promise<void> {
    try {
      const body = await payload();
      await this._list().items.getById(id).update(body, etag);
    } catch (error) {
      if (error instanceof ServiceError) {
        throw error;
      }
      if (getStatus(error) === 412) {
        throw await this._conflict(id, operation);
      }
      throw toServiceError(error, SERVICE, operation, this._libraryTitle);
    }
  }

  private async _conflict(id: number, operation: string): Promise<ServiceError> {
    Logger.write(`${SERVICE}.${operation} refused on list "${this._libraryTitle}" (status 412, item changed)`, LogLevel.Warning);
    let current: ICircularListItem | undefined;
    try {
      current = await this._list().items.getById(id).select('Id', 'ReviewStatus', 'ReviewedBy/Title').expand('ReviewedBy')();
    } catch {
      current = undefined;
    }
    return new ServiceError('Conflict', this._libraryTitle, 'This circular changed since you opened it.', 412, {
      reviewedBy: current?.ReviewedBy?.Title ?? undefined,
      currentStatus: current?.ReviewStatus ?? undefined
    });
  }
}
