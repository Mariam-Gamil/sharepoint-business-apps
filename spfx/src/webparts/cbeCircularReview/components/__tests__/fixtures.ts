import { ICircular, IPageResult, IReviewService, TabCounts } from '../../../../models/ICircular';

export const circular = (overrides: Partial<ICircular> = {}): ICircular => ({
  id: 41,
  etag: '"3"',
  fileName: 'circular-41.pdf',
  fileUrl: '/sites/dev/CBE Regulations/circular-41.pdf',
  documentId: 'CBE-2026-041',
  title: 'تعميم بشأن كفاية رأس المال',
  summary: 'Banks must hold more capital.',
  effectiveDate: undefined,
  effectiveDateText: '',
  requiredActions: ['Update policy', 'Train staff'],
  suggestedTeams: ['Finance', 'Compliance'],
  finalTeams: ['Compliance'],
  reason: 'Capital rules affect Finance and Compliance.',
  confidence: 'High',
  status: 'Awaiting review',
  reviewNote: '',
  reviewedBy: undefined,
  reviewedAtText: '',
  sourceUrl: 'https://www.cbe.org.eg/en/circulars/41',
  processedAt: '2026-11-29T08:00:00Z',
  processedAtText: '11/29/2026 10:00 AM',
  ...overrides
});

export const counts = (overrides: Partial<TabCounts> = {}): TabCounts => ({
  'Awaiting review': 2,
  Approved: 1,
  Rejected: 0,
  Emailed: 0,
  'Needs manual review': 0,
  Failed: 0,
  All: 3,
  ...overrides
});

export const page = (items: ICircular[], next?: () => Promise<IPageResult>, sortedByIdFallback = false): IPageResult => ({
  items,
  hasNext: !!next,
  next,
  sortedByIdFallback
});

export type FakeService = { [K in keyof IReviewService]: jest.Mock };

/** A fake IReviewService: every method is a jest.fn() with a sensible default. */
export const fakeService = (items: ICircular[] = [circular()]): FakeService => ({
  getPage: jest.fn(() => Promise.resolve(page(items))),
  getCounts: jest.fn(() => Promise.resolve(counts())),
  getCircular: jest.fn((id: number) => Promise.resolve(items.find((c) => c.id === id) ?? circular({ id }))),
  canEditItems: jest.fn(() => Promise.resolve(true)),
  approve: jest.fn(() => Promise.resolve()),
  reject: jest.fn(() => Promise.resolve())
});
