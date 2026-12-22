/**
 * Business rules for CBE Circular Review (docs/business-cycles/cbe-circular-review.md).
 * Pure functions: no SharePoint, no React, no globals. "Now" and the user id are parameters.
 */
import {
  IApprovePayload,
  IRejectPayload,
  StatusTab,
  Team,
  TEAMS
} from '../models/ICircular';

export const AWAITING_REVIEW = 'Awaiting review';

export type ValidationResult<R extends string> = { ok: true } | { ok: false; reason: R };

/** Known teams only, de-duplicated, in picker order. */
export const normalizeTeams = (values: readonly string[] | undefined): Team[] =>
  TEAMS.filter((team) => (values ?? []).indexOf(team) >= 0);

/** DEC-02: the picker starts from FinalTeams, or from SuggestedTeams when FinalTeams has no known team. */
export const initialTeams = (finalTeams: readonly string[] | undefined, suggestedTeams: readonly string[] | undefined): Team[] => {
  const fromFinal = normalizeTeams(finalTeams);
  return fromFinal.length > 0 ? fromFinal : normalizeTeams(suggestedTeams);
};

/** V-03: only an Awaiting review circular can be decided, and only by a user who can edit items. */
export const canDecide = (status: string | undefined, canEditItems: boolean): boolean =>
  canEditItems && status === AWAITING_REVIEW;

/** V-01: Approve needs at least one known team. */
export const validateApprove = (finalTeams: readonly string[]): ValidationResult<'NoTeam'> =>
  normalizeTeams(finalTeams).length > 0 ? { ok: true } : { ok: false, reason: 'NoTeam' };

/** V-02: Reject needs a non-blank note. */
export const validateReject = (note: string | undefined): ValidationResult<'NoNote'> =>
  (note ?? '').trim().length > 0 ? { ok: true } : { ok: false, reason: 'NoNote' };

/** Exactly the five columns Approve may write. */
export const buildApprovePayload = (finalTeams: readonly string[], note: string, userId: number, now: Date): IApprovePayload => ({
  ReviewStatus: 'Approved',
  FinalTeams: normalizeTeams(finalTeams),
  ReviewNote: (note ?? '').trim(),
  ReviewedById: userId,
  ReviewedAt: now.toISOString()
});

/** Exactly the four columns Reject may write. FinalTeams is never sent. */
export const buildRejectPayload = (note: string, userId: number, now: Date): IRejectPayload => ({
  ReviewStatus: 'Rejected',
  ReviewNote: (note ?? '').trim(),
  ReviewedById: userId,
  ReviewedAt: now.toISOString()
});

/** RequiredActionsEn: one action per line, blank lines ignored. */
export const parseRequiredActions = (text: string | undefined): string[] =>
  (text ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

/** V-04: only https:// URLs become links. */
export const safeSourceUrl = (value: string | undefined): string | undefined => {
  const trimmed = (value ?? '').trim();
  if (!/^https:\/\/[^\s/]+/i.test(trimmed)) {
    return undefined;
  }
  return /[\s<>"]/.test(trimmed) ? undefined : trimmed;
};

/** RegTitle, or the file name when RegTitle is empty. */
export const displayTitle = (regTitle: string | undefined, fileName: string): string => {
  const title = (regTitle ?? '').trim();
  return title.length > 0 ? title : fileName;
};

/** OData filter on the indexed ReviewStatus column. Undefined for All. */
export const statusFilterForTab = (tab: StatusTab): string | undefined =>
  tab === 'All' ? undefined : `ReviewStatus eq '${tab.replace(/'/g, "''")}'`;

/** DEC-01: case-insensitive search in title and summary of loaded circulars. Blank matches all. */
export const matchesSearch = (circular: { title: string; summary: string }, text: string | undefined): boolean => {
  const needle = (text ?? '').trim().toLocaleLowerCase();
  if (needle.length === 0) {
    return true;
  }
  return (
    (circular.title ?? '').toLocaleLowerCase().indexOf(needle) >= 0 ||
    (circular.summary ?? '').toLocaleLowerCase().indexOf(needle) >= 0
  );
};

/** Team list for the approve confirmation, for example "Compliance, IT". */
export const approveConfirmationTeams = (finalTeams: readonly string[]): string => normalizeTeams(finalTeams).join(', ');

/** After a refused save: someone decided already, or the item only changed. */
export const conflictMessageKind = (currentStatus: string | undefined): 'AlreadyReviewed' | 'Changed' =>
  currentStatus && currentStatus !== AWAITING_REVIEW ? 'AlreadyReviewed' : 'Changed';
