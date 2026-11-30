jest.mock('./sp');

import { ReviewService, ICircularListItem } from './ReviewService';
import { ServiceError, ValidationError } from './ServiceError';

const { mockSPResult, mockPages, getWeb } = jest.requireMock<typeof import('./__mocks__/sp')>('./sp');

/** SharePoint returns null for empty columns; the types say undefined (no-new-null lint rule). */
const SP_NULL = null as unknown as undefined;
const LIBRARY = 'CBE Regulations';

const rawItem = (overrides: Partial<ICircularListItem> = {}): ICircularListItem => ({
  Id: 41,
  FileLeafRef: 'circular-41.pdf',
  FileRef: '/sites/dev/CBE Regulations/circular-41.pdf',
  DocumentId: 'CBE-2026-041',
  RegTitle: 'تعميم بشأن كفاية رأس المال',
  SummaryEn: 'Banks must hold more capital.',
  EffectiveDate: '2026-12-01T00:00:00Z',
  RequiredActionsEn: 'Update policy\r\nTrain staff',
  SuggestedTeams: ['Finance', 'Compliance'],
  FinalTeams: ['Compliance'],
  Reason: 'Capital rules affect Finance and Compliance.',
  Confidence: 'High',
  ReviewStatus: 'Awaiting review',
  ReviewNote: SP_NULL,
  ReviewedBy: SP_NULL,
  ReviewedAt: SP_NULL,
  SourceUrl: 'https://www.cbe.org.eg/en/circulars/41',
  ProcessedAt: '2026-11-29T08:00:00Z',
  FieldValuesAsText: { EffectiveDate: '12/1/2026', ProcessedAt: '11/29/2026 10:00 AM', ReviewedAt: '' },
  'odata.etag': '"3"',
  ...overrides
});

const httpError = (status: number, message = `HTTP ${status}`): Error & { status: number } =>
  Object.assign(new Error(message), { status });

describe('ReviewService.mapItem', () => {
  it('maps a full item to the model', () => {
    expect(ReviewService.mapItem(rawItem({ ReviewedBy: { Title: 'Mona Adel' }, FieldValuesAsText: { ReviewedAt: '11/30/2026 9:00 AM' } }))).toEqual({
      id: 41,
      etag: '"3"',
      fileName: 'circular-41.pdf',
      fileUrl: '/sites/dev/CBE Regulations/circular-41.pdf',
      documentId: 'CBE-2026-041',
      title: 'تعميم بشأن كفاية رأس المال',
      summary: 'Banks must hold more capital.',
      effectiveDate: '2026-12-01T00:00:00Z',
      effectiveDateText: '',
      requiredActions: ['Update policy', 'Train staff'],
      suggestedTeams: ['Finance', 'Compliance'],
      finalTeams: ['Compliance'],
      reason: 'Capital rules affect Finance and Compliance.',
      confidence: 'High',
      status: 'Awaiting review',
      reviewNote: '',
      reviewedBy: 'Mona Adel',
      reviewedAtText: '11/30/2026 9:00 AM',
      sourceUrl: 'https://www.cbe.org.eg/en/circulars/41',
      processedAt: '2026-11-29T08:00:00Z',
      processedAtText: ''
    });
  });

  it('handles empty columns and unsafe links', () => {
    const mapped = ReviewService.mapItem({
      Id: 1,
      FileLeafRef: 'c1.pdf',
      RegTitle: SP_NULL,
      SourceUrl: ['javascript', 'alert(1)'].join(':'),
      FieldValuesAsText: SP_NULL,
      __metadata: { etag: '"7"' }
    });

    expect(mapped.title).toBe('c1.pdf');
    expect(mapped.sourceUrl).toBeUndefined();
    expect(mapped.etag).toBe('"7"');
    expect(mapped.requiredActions).toEqual([]);
    expect(mapped.suggestedTeams).toEqual([]);
    expect(mapped.finalTeams).toEqual([]);
    expect(mapped.effectiveDate).toBeUndefined();
    expect(mapped.effectiveDateText).toBe('');
    expect(mapped.fileUrl).toBe('');
    expect(mapped.reviewedBy).toBeUndefined();
  });
});

describe('ReviewService.getPage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('queries the tab with indexed filter and sort, only the needed fields, and the page size', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [[rawItem()]]);

    const page = await new ReviewService(LIBRARY).getPage('Awaiting review', 30);

    expect(getWeb).toHaveBeenCalledWith(undefined);
    expect(chain.getByTitle).toHaveBeenCalledWith(LIBRARY);
    expect(chain.select).toHaveBeenCalledWith(...ReviewService.listFields);
    expect(chain.expand).toHaveBeenCalledWith('FieldValuesAsText');
    expect(chain.filter).toHaveBeenCalledWith("ReviewStatus eq 'Awaiting review'");
    expect(chain.orderBy).toHaveBeenCalledWith('ProcessedAt', false);
    expect(chain.top).toHaveBeenCalledWith(30);
    expect(page.items).toHaveLength(1);
    expect(page.items[0].id).toBe(41);
    expect(page.hasNext).toBe(false);
    expect(page.next).toBeUndefined();
    expect(page.sortedByIdFallback).toBe(false);
  });

  it('sends no filter for All', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [[]]);

    await new ReviewService(LIBRARY).getPage('All', 30);

    expect(chain.filter).not.toHaveBeenCalled();
  });

  it('reads the library on another site when a site URL is configured', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [[]]);

    await new ReviewService(LIBRARY, ' https://contoso.sharepoint.com/sites/cbe ').getPage('All', 30);

    expect(getWeb).toHaveBeenCalledWith('https://contoso.sharepoint.com/sites/cbe');
  });

  it('returns an empty page', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, []);

    const page = await new ReviewService(LIBRARY).getPage('Failed', 30);

    expect(page.items).toEqual([]);
    expect(page.hasNext).toBe(false);
  });

  it('pages forward with the same iterator when a page is full', async () => {
    const chain = mockSPResult(undefined);
    const factory = mockPages(chain, [[rawItem({ Id: 1 }), rawItem({ Id: 2 })], [rawItem({ Id: 3 })]]);

    const first = await new ReviewService(LIBRARY).getPage('Approved', 2);
    expect(first.hasNext).toBe(true);
    const second = await first.next!();

    expect(second.items.map((c) => c.id)).toEqual([3]);
    expect(second.hasNext).toBe(false);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('returns an empty last page when the previous page was exactly full', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [[rawItem({ Id: 1 })]]);

    const first = await new ReviewService(LIBRARY).getPage('Approved', 1);
    const second = await first.next!();

    expect(second.items).toEqual([]);
    expect(second.hasNext).toBe(false);
  });

  it('maps an error on a later page', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [[rawItem({ Id: 1 })], httpError(503)]);

    const first = await new ReviewService(LIBRARY).getPage('Approved', 1);

    await expect(first.next!()).rejects.toMatchObject({ kind: 'Unknown', status: 503 });
  });

  it('retries once ordered by ID when SharePoint throttles the query', async () => {
    const chain = mockSPResult(undefined);
    let call = 0;
    (chain as unknown as Record<symbol, jest.Mock>)[Symbol.asyncIterator] = jest.fn(() => {
      call++;
      return {
        next: () =>
          call === 1
            ? Promise.reject(httpError(500, 'Microsoft.SharePoint.SPQueryThrottledException: The attempted operation is prohibited'))
            : Promise.resolve({ done: false, value: [rawItem()] })
      };
    });

    const page = await new ReviewService(LIBRARY).getPage('Emailed', 30);

    expect(chain.orderBy).toHaveBeenNthCalledWith(1, 'ProcessedAt', false);
    expect(chain.orderBy).toHaveBeenNthCalledWith(2, 'ID', false);
    expect(page.sortedByIdFallback).toBe(true);
    expect(page.items).toHaveLength(1);
  });

  it('maps an error on the throttling retry', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [httpError(500, 'SPQueryThrottledException')]);
    (chain as unknown as Record<symbol, jest.Mock>)[Symbol.asyncIterator] = jest.fn(() => ({
      next: () => Promise.reject(httpError(500, 'SPQueryThrottledException'))
    }));

    await expect(new ReviewService(LIBRARY).getPage('Emailed', 30)).rejects.toMatchObject({ kind: 'Unknown', status: 500 });
    expect(chain.orderBy).toHaveBeenCalledTimes(2);
  });

  it('turns a 404 into ListNotFound without retrying', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [httpError(404)]);

    const error = await new ReviewService(LIBRARY).getPage('All', 30).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceError);
    expect(error).toMatchObject({ kind: 'ListNotFound', message: 'List CBE Regulations not found. Run the provisioning script.' });
    expect(chain.orderBy).toHaveBeenCalledTimes(1);
  });
});

describe('ReviewService.getCounts', () => {
  beforeEach(() => jest.clearAllMocks());

  it('counts each status with Id-only queries and All from ItemCount', async () => {
    const chain = mockSPResult({ ItemCount: 12 });
    mockPages(chain, [[{ Id: 1 }, { Id: 2 }]]);

    const counts = await new ReviewService(LIBRARY).getCounts();

    expect(chain.select).toHaveBeenCalledWith('Id');
    expect(chain.select).toHaveBeenCalledWith('ItemCount');
    expect(chain.top).toHaveBeenCalledWith(5000);
    expect(chain.filter).toHaveBeenCalledWith("ReviewStatus eq 'Awaiting review'");
    expect(chain.filter).toHaveBeenCalledWith("ReviewStatus eq 'Needs manual review'");
    expect(chain.filter).toHaveBeenCalledTimes(6);
    expect(counts).toEqual({
      'Awaiting review': 2,
      Approved: 2,
      Rejected: 2,
      Emailed: 2,
      'Needs manual review': 2,
      Failed: 2,
      All: 12
    });
  });

  it('keeps paging a status that has more than 5,000 items', async () => {
    const chain = mockSPResult({ ItemCount: 6000 });
    const full = Array.from({ length: 5000 }, (_, i) => ({ Id: i }));
    mockPages(chain, [full, [{ Id: 5001 }]]);

    const counts = await new ReviewService(LIBRARY).getCounts();

    expect(counts.Emailed).toBe(5001);
  });

  it('counts zero for an empty status and an empty library', async () => {
    const chain = mockSPResult({});
    mockPages(chain, []);

    const counts = await new ReviewService(LIBRARY).getCounts();

    expect(counts.Failed).toBe(0);
    expect(counts.All).toBe(0);
  });

  it('maps errors', async () => {
    const chain = mockSPResult(undefined);
    mockPages(chain, [httpError(403)]);

    await expect(new ReviewService(LIBRARY).getCounts()).rejects.toMatchObject({ kind: 'AccessDenied' });
  });
});

describe('ReviewService.getCircular', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads one item fresh with its ETag, the detail fields and the reviewer', async () => {
    const chain = mockSPResult(rawItem());

    const circular = await new ReviewService(LIBRARY).getCircular(41);

    expect(chain.getById).toHaveBeenCalledWith(41);
    expect(chain.select).toHaveBeenCalledWith(...ReviewService.detailFields);
    expect(chain.expand).toHaveBeenCalledWith('ReviewedBy', 'FieldValuesAsText');
    expect(circular.etag).toBe('"3"');
    expect(circular.requiredActions).toEqual(['Update policy', 'Train staff']);
  });

  it('selects every column the details need', () => {
    expect(ReviewService.detailFields).toEqual(
      expect.arrayContaining(['DocumentId', 'RequiredActionsEn', 'Reason', 'ReviewNote', 'ReviewedAt', 'ReviewedBy/Title', 'SourceUrl'])
    );
  });

  it('maps errors', async () => {
    const chain = mockSPResult(undefined);
    chain.mockRejectedValueOnce(httpError(404));

    await expect(new ReviewService(LIBRARY).getCircular(41)).rejects.toMatchObject({ kind: 'ListNotFound' });
  });
});

describe('ReviewService.canEditItems', () => {
  beforeEach(() => jest.clearAllMocks());

  it('checks EditListItems on the library', async () => {
    const chain = mockSPResult(undefined);
    chain.currentUserHasPermissions.mockResolvedValueOnce(false);

    await expect(new ReviewService(LIBRARY).canEditItems()).resolves.toBe(false);
    expect(chain.getByTitle).toHaveBeenCalledWith(LIBRARY);
    expect(chain.currentUserHasPermissions).toHaveBeenCalledWith(3);
  });

  it('returns true for an editor', async () => {
    mockSPResult(undefined);

    await expect(new ReviewService(LIBRARY).canEditItems()).resolves.toBe(true);
  });

  it('treats an error as read-only', async () => {
    const chain = mockSPResult(undefined);
    chain.currentUserHasPermissions.mockRejectedValueOnce(httpError(500));

    await expect(new ReviewService(LIBRARY).canEditItems()).resolves.toBe(false);
  });
});

describe('ReviewService.approve and reject', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(new Date('2026-11-30T10:15:00.000Z'));
  });

  afterEach(() => jest.useRealTimers());

  it('approve writes exactly the approve payload with the ETag', async () => {
    const chain = mockSPResult({ Id: 7 });

    await new ReviewService(LIBRARY).approve(41, '"3"', ['IT', 'Compliance'], ' note ');

    expect(chain.select).toHaveBeenCalledWith('Id');
    expect(chain.getById).toHaveBeenCalledWith(41);
    expect(chain.update).toHaveBeenCalledWith(
      {
        ReviewStatus: 'Approved',
        FinalTeams: ['Compliance', 'IT'],
        ReviewNote: 'note',
        ReviewedById: 7,
        ReviewedAt: '2026-11-30T10:15:00.000Z'
      },
      '"3"'
    );
  });

  it('reject writes exactly the reject payload with the ETag and no FinalTeams', async () => {
    const chain = mockSPResult({ Id: 7 });

    await new ReviewService(LIBRARY).reject(41, '"3"', 'Not relevant');

    expect(chain.update).toHaveBeenCalledWith(
      { ReviewStatus: 'Rejected', ReviewNote: 'Not relevant', ReviewedById: 7, ReviewedAt: '2026-11-30T10:15:00.000Z' },
      '"3"'
    );
    expect(Object.keys(chain.update.mock.calls[0][0])).not.toContain('FinalTeams');
  });

  it('reads the current user once per service', async () => {
    const chain = mockSPResult({ Id: 7 });
    const service = new ReviewService(LIBRARY);

    await service.approve(1, '"1"', ['IT'], '');
    await service.reject(2, '"1"', 'no');

    expect(chain.select.mock.calls.filter((args: unknown[]) => args.length === 1 && args[0] === 'Id')).toHaveLength(1);
  });

  it('reads the user again after a failed user read', async () => {
    const chain = mockSPResult({ Id: 7 });
    chain.mockRejectedValueOnce(httpError(503));
    const service = new ReviewService(LIBRARY);

    await expect(service.approve(1, '"1"', ['IT'], '')).rejects.toMatchObject({ kind: 'Unknown' });
    await service.approve(1, '"1"', ['IT'], '');

    expect(chain.update).toHaveBeenCalledTimes(1);
  });

  it('blocks approve without a team before any request', async () => {
    const chain = mockSPResult({ Id: 7 });

    const error = await new ReviewService(LIBRARY).approve(41, '"3"', [], 'x').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ValidationError);
    expect(error).toMatchObject({ reason: 'NoTeam' });
    expect(chain).not.toHaveBeenCalled();
    expect(chain.update).not.toHaveBeenCalled();
  });

  it('blocks reject without a note before any request', async () => {
    const chain = mockSPResult({ Id: 7 });

    await expect(new ReviewService(LIBRARY).reject(41, '"3"', '  ')).rejects.toMatchObject({ reason: 'NoNote' });
    expect(chain.update).not.toHaveBeenCalled();
  });

  it('turns 412 into a Conflict with the saved decision and does not retry', async () => {
    const chain = mockSPResult({ Id: 7 });
    chain.update.mockRejectedValueOnce(httpError(412));
    chain.mockResolvedValueOnce({ Id: 7 }).mockResolvedValueOnce({ Id: 41, ReviewStatus: 'Approved', ReviewedBy: { Title: 'Mona Adel' } });

    const error = await new ReviewService(LIBRARY).approve(41, '"3"', ['IT'], '').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceError);
    expect(error).toMatchObject({ kind: 'Conflict', status: 412, conflict: { reviewedBy: 'Mona Adel', currentStatus: 'Approved' } });
    expect(chain.select).toHaveBeenCalledWith('Id', 'ReviewStatus', 'ReviewedBy/Title');
    expect(chain.expand).toHaveBeenCalledWith('ReviewedBy');
    expect(chain.update).toHaveBeenCalledTimes(1);
  });

  it('still reports a Conflict when the re-read fails', async () => {
    const chain = mockSPResult({ Id: 7 });
    chain.update.mockRejectedValueOnce(httpError(412));
    chain.mockResolvedValueOnce({ Id: 7 }).mockRejectedValueOnce(httpError(500));

    await expect(new ReviewService(LIBRARY).reject(41, '"3"', 'no')).rejects.toMatchObject({
      kind: 'Conflict',
      conflict: { reviewedBy: undefined, currentStatus: undefined }
    });
  });

  it('turns 403 on save into AccessDenied', async () => {
    const chain = mockSPResult({ Id: 7 });
    chain.update.mockRejectedValueOnce(httpError(403));

    await expect(new ReviewService(LIBRARY).approve(41, '"3"', ['IT'], '')).rejects.toMatchObject({ kind: 'AccessDenied' });
  });
});
