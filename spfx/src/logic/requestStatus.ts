/**
 * Example pure logic module: status transitions for a generic approval cycle.
 * This is the testing pattern for business rules. Real cycles must take their
 * statuses and transitions from docs/business-cycles/<cycle>.md.
 */

export type RequestStatus =
  | 'Draft'
  | 'Submitted'
  | 'ManagerApproved'
  | 'FinanceApproved'
  | 'Rejected'
  | 'Closed';

export const ALLOWED_TRANSITIONS: Readonly<Record<RequestStatus, readonly RequestStatus[]>> = {
  Draft: ['Submitted'],
  Submitted: ['ManagerApproved', 'Rejected'],
  ManagerApproved: ['FinanceApproved', 'Rejected'],
  FinanceApproved: ['Closed'],
  Rejected: ['Draft'],
  Closed: []
};

export const canTransition = (from: RequestStatus, to: RequestStatus): boolean =>
  ALLOWED_TRANSITIONS[from].indexOf(to) !== -1;
