import { ALLOWED_TRANSITIONS, canTransition, RequestStatus } from './requestStatus';

const ALL: RequestStatus[] = ['Draft', 'Submitted', 'ManagerApproved', 'FinanceApproved', 'Rejected', 'Closed'];

const allowed: Array<[RequestStatus, RequestStatus]> = [
  ['Draft', 'Submitted'],
  ['Submitted', 'ManagerApproved'],
  ['Submitted', 'Rejected'],
  ['ManagerApproved', 'FinanceApproved'],
  ['ManagerApproved', 'Rejected'],
  ['FinanceApproved', 'Closed'],
  ['Rejected', 'Draft']
];

const isAllowed = (from: RequestStatus, to: RequestStatus): boolean =>
  allowed.some(([f, t]) => f === from && t === to);

const blocked: Array<[RequestStatus, RequestStatus]> = [];
ALL.forEach((from) =>
  ALL.forEach((to) => {
    if (!isAllowed(from, to)) blocked.push([from, to]);
  })
);

describe('canTransition', () => {
  it.each(allowed)('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each(blocked)('blocks %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it('covers every status pair exactly once', () => {
    expect(allowed.length + blocked.length).toBe(ALL.length * ALL.length);
  });

  it('has no transitions out of Closed', () => {
    expect(ALLOWED_TRANSITIONS.Closed).toHaveLength(0);
  });
});
