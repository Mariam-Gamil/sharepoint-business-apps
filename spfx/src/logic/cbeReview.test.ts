import {
  approveConfirmationTeams,
  buildApprovePayload,
  buildRejectPayload,
  canDecide,
  conflictMessageKind,
  displayTitle,
  initialTeams,
  matchesSearch,
  normalizeTeams,
  parseRequiredActions,
  safeSourceUrl,
  statusFilterForTab,
  validateApprove,
  validateReject
} from './cbeReview';
import { REVIEW_STATUSES } from '../models/ICircular';

/** SharePoint returns null for empty columns; the types say undefined (no-new-null lint rule). */
const SP_NULL = null as unknown as undefined;
const NOW = new Date('2026-11-30T10:15:00.000Z');

describe('canDecide (V-03)', () => {
  it('allows an editor to decide an Awaiting review circular', () => {
    expect(canDecide('Awaiting review', true)).toBe(true);
  });

  it.each(REVIEW_STATUSES.filter((s) => s !== 'Awaiting review'))('blocks status %s even for an editor', (status) => {
    expect(canDecide(status, true)).toBe(false);
  });

  it('blocks a user without edit permission', () => {
    expect(canDecide('Awaiting review', false)).toBe(false);
  });

  it('blocks empty and unknown statuses', () => {
    expect(canDecide(undefined, true)).toBe(false);
    expect(canDecide('', true)).toBe(false);
    expect(canDecide('awaiting review', true)).toBe(false);
  });
});

describe('normalizeTeams', () => {
  it('keeps known teams in picker order without duplicates', () => {
    expect(normalizeTeams(['IT', 'Credit', 'IT', 'Unknown'])).toEqual(['Credit', 'IT']);
  });

  it('handles null', () => {
    expect(normalizeTeams(SP_NULL)).toEqual([]);
  });
});

describe('initialTeams (DEC-02)', () => {
  it('starts from FinalTeams when it has values', () => {
    expect(initialTeams(['Legal'], ['IT', 'Finance'])).toEqual(['Legal']);
  });

  it('starts from SuggestedTeams when FinalTeams is empty', () => {
    expect(initialTeams([], ['IT', 'Compliance'])).toEqual(['Compliance', 'IT']);
    expect(initialTeams(SP_NULL, ['Finance'])).toEqual(['Finance']);
  });

  it('ignores unknown suggested values', () => {
    expect(initialTeams([], ['HR', 'IT'])).toEqual(['IT']);
  });

  it('falls back to SuggestedTeams when FinalTeams has only unknown values', () => {
    expect(initialTeams(['HR'], ['Legal'])).toEqual(['Legal']);
  });

  it('starts empty when both are empty', () => {
    expect(initialTeams([], [])).toEqual([]);
    expect(initialTeams(undefined, undefined)).toEqual([]);
  });
});

describe('validateApprove (V-01)', () => {
  it('accepts one team', () => {
    expect(validateApprove(['IT'])).toEqual({ ok: true });
  });

  it('accepts several teams', () => {
    expect(validateApprove(['IT', 'Legal', 'Credit'])).toEqual({ ok: true });
  });

  it('blocks no team', () => {
    expect(validateApprove([])).toEqual({ ok: false, reason: 'NoTeam' });
  });

  it('blocks only unknown values', () => {
    expect(validateApprove(['HR'])).toEqual({ ok: false, reason: 'NoTeam' });
  });
});

describe('validateReject (V-02)', () => {
  it('accepts a note', () => {
    expect(validateReject('Not relevant to us')).toEqual({ ok: true });
  });

  it.each(['', '   ', '\n\t ', null, undefined])('blocks a blank note (%p)', (note) => {
    expect(validateReject(note as string)).toEqual({ ok: false, reason: 'NoNote' });
  });
});

describe('buildApprovePayload', () => {
  it('writes exactly the five approve columns', () => {
    const payload = buildApprovePayload(['IT', 'Compliance', 'IT'], '  ok  ', 7, NOW);

    expect(Object.keys(payload).sort()).toEqual(['FinalTeams', 'ReviewNote', 'ReviewStatus', 'ReviewedAt', 'ReviewedById']);
    expect(payload).toEqual({
      ReviewStatus: 'Approved',
      FinalTeams: ['Compliance', 'IT'],
      ReviewNote: 'ok',
      ReviewedById: 7,
      ReviewedAt: '2026-11-30T10:15:00.000Z'
    });
  });

  it('allows an empty note', () => {
    expect(buildApprovePayload(['IT'], '', 7, NOW).ReviewNote).toBe('');
  });
});

describe('buildRejectPayload', () => {
  it('writes exactly the four reject columns and never FinalTeams', () => {
    const payload = buildRejectPayload(' Not for us ', 9, NOW);

    expect(Object.keys(payload).sort()).toEqual(['ReviewNote', 'ReviewStatus', 'ReviewedAt', 'ReviewedById']);
    expect(payload).toEqual({
      ReviewStatus: 'Rejected',
      ReviewNote: 'Not for us',
      ReviewedById: 9,
      ReviewedAt: '2026-11-30T10:15:00.000Z'
    });
  });
});

describe('parseRequiredActions', () => {
  it('splits LF and CRLF lines and drops blanks', () => {
    expect(parseRequiredActions('Update policy\r\n\r\n  Train staff  \nReport to CBE\n')).toEqual([
      'Update policy',
      'Train staff',
      'Report to CBE'
    ]);
  });

  it('keeps Arabic lines', () => {
    expect(parseRequiredActions('تحديث السياسة\nتدريب الموظفين')).toEqual(['تحديث السياسة', 'تدريب الموظفين']);
  });

  it.each([null, undefined, '', '  \n '])('returns no actions for %p', (text) => {
    expect(parseRequiredActions(text as string)).toEqual([]);
  });
});

describe('safeSourceUrl (V-04)', () => {
  it('keeps an https URL', () => {
    expect(safeSourceUrl(' https://www.cbe.org.eg/en/laws-regulations/circular-1 ')).toBe(
      'https://www.cbe.org.eg/en/laws-regulations/circular-1'
    );
  });

  it.each([
    'http://www.cbe.org.eg/x',
    ['javascript', 'alert(1)'].join(':'),
    '/sites/x/doc.pdf',
    'www.cbe.org.eg',
    'https://',
    'https://evil.example/"><script>',
    '',
    null,
    undefined
  ])('rejects %p', (value) => {
    expect(safeSourceUrl(value as string)).toBeUndefined();
  });
});

describe('displayTitle', () => {
  it('uses RegTitle when set', () => {
    expect(displayTitle('تعميم بشأن', 'c1.pdf')).toBe('تعميم بشأن');
  });

  it.each([null, undefined, '', '   '])('falls back to the file name for %p', (value) => {
    expect(displayTitle(value as string, 'c1.pdf')).toBe('c1.pdf');
  });
});

describe('statusFilterForTab', () => {
  it.each(REVIEW_STATUSES)('filters on %s', (status) => {
    expect(statusFilterForTab(status)).toBe(`ReviewStatus eq '${status}'`);
  });

  it('has no filter for All', () => {
    expect(statusFilterForTab('All')).toBeUndefined();
  });
});

describe('matchesSearch (DEC-01)', () => {
  const circular = { title: 'Capital Adequacy Rules', summary: 'Banks must hold more capital. تعميم' };

  it('matches the title case-insensitively', () => {
    expect(matchesSearch(circular, 'capital adequacy')).toBe(true);
  });

  it('matches the summary', () => {
    expect(matchesSearch(circular, 'HOLD MORE')).toBe(true);
  });

  it('matches Arabic text', () => {
    expect(matchesSearch(circular, 'تعميم')).toBe(true);
  });

  it('does not match other text', () => {
    expect(matchesSearch(circular, 'liquidity')).toBe(false);
  });

  it.each(['', '  ', null, undefined])('matches everything for blank text %p', (text) => {
    expect(matchesSearch(circular, text as string)).toBe(true);
  });
});

describe('approveConfirmationTeams', () => {
  it('lists teams in picker order', () => {
    expect(approveConfirmationTeams(['IT', 'Compliance'])).toBe('Compliance, IT');
  });
});

describe('conflictMessageKind', () => {
  it.each(['Approved', 'Rejected', 'Emailed', 'Failed', 'Needs manual review'])('is AlreadyReviewed for %s', (status) => {
    expect(conflictMessageKind(status)).toBe('AlreadyReviewed');
  });

  it.each(['Awaiting review', undefined, null, ''])('is Changed for %p', (status) => {
    expect(conflictMessageKind(status as string)).toBe('Changed');
  });
});
