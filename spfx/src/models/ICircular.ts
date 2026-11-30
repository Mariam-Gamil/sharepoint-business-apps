/**
 * CBE Circular Review models. Column internal names and values come from
 * docs/business-cycles/cbe-circular-review.md. The worker depends on the exact strings.
 */

/** ReviewStatus choice values, in the order the tabs show them. */
export const REVIEW_STATUSES = [
  'Awaiting review',
  'Approved',
  'Rejected',
  'Emailed',
  'Needs manual review',
  'Failed'
] as const;
export type ReviewStatus = typeof REVIEW_STATUSES[number];

/** Tabs: the six statuses plus All. Awaiting review is the default. */
export const STATUS_TABS = [...REVIEW_STATUSES, 'All'] as const;
export type StatusTab = typeof STATUS_TABS[number];
export const DEFAULT_TAB: StatusTab = 'Awaiting review';

/** FinalTeams / SuggestedTeams choice values, in picker order. */
export const TEAMS = ['Credit', 'Finance', 'Legal', 'Compliance', 'Operations', 'IT'] as const;
export type Team = typeof TEAMS[number];

export type Confidence = 'High' | 'Medium' | 'Low' | '';

/** One circular (one PDF and its metadata) as the web part uses it. */
export interface ICircular {
  id: number;
  /** Set only by IReviewService.getCircular (fresh read). Sent as If-Match on save. */
  etag?: string;
  fileName: string;
  /** Server-relative URL of the PDF. */
  fileUrl: string;
  documentId: string;
  /** RegTitle, or the file name when RegTitle is empty. */
  title: string;
  summary: string;
  /** Raw ISO value, or undefined when empty. */
  effectiveDate?: string;
  /** Site-formatted text; empty when not stated. */
  effectiveDateText: string;
  requiredActions: string[];
  /** As stored. May contain values outside TEAMS. */
  suggestedTeams: string[];
  finalTeams: string[];
  reason: string;
  confidence: Confidence | string;
  status: ReviewStatus | string;
  reviewNote: string;
  reviewedBy?: string;
  reviewedAtText: string;
  /** https URL only; undefined otherwise. */
  sourceUrl?: string;
  processedAt?: string;
  processedAtText: string;
}

export interface IApprovePayload {
  ReviewStatus: 'Approved';
  FinalTeams: Team[];
  ReviewNote: string;
  ReviewedById: number;
  ReviewedAt: string;
}

export interface IRejectPayload {
  ReviewStatus: 'Rejected';
  ReviewNote: string;
  ReviewedById: number;
  ReviewedAt: string;
}

export interface IPageResult {
  items: ICircular[];
  hasNext: boolean;
  /** Fetches the next page. Undefined when hasNext is false. */
  next?: () => Promise<IPageResult>;
  /** True when SharePoint throttled the ProcessedAt sort and the list fell back to ID order. */
  sortedByIdFallback: boolean;
}

export type TabCounts = Record<StatusTab, number>;

/** What the components need from the data layer. Lets them be tested with a fake. */
export interface IReviewService {
  getPage(tab: StatusTab, pageSize: number): Promise<IPageResult>;
  getCounts(): Promise<TabCounts>;
  /** Fresh read of one circular with its ETag. */
  getCircular(id: number): Promise<ICircular>;
  /** True if the current user can edit items in the library. */
  canEditItems(): Promise<boolean>;
  approve(id: number, etag: string, finalTeams: Team[], note: string): Promise<void>;
  reject(id: number, etag: string, note: string): Promise<void>;
}
