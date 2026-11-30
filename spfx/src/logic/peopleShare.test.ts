import { getSafeDestinationUrl, resolveBackgroundSrc, shouldShowSubmit, validateDestinationUrl } from './peopleShare';

const LINK = 'https://intranet/Employees/Pages/advanced-People-Search.aspx';
// Unsafe on purpose: these tests check that script links are blocked.
// eslint-disable-next-line no-script-url
const SCRIPT_LINK = 'javascript:alert(1)';

describe('getSafeDestinationUrl (FR-005 to FR-007)', () => {
  it.each([
    ['an https link', LINK, LINK],
    ['an http link', 'http://intranet/x', 'http://intranet/x'],
    ['an upper-case scheme', 'HTTPS://intranet/x', 'HTTPS://intranet/x'],
    ['a link with spaces around it (trimmed)', `  ${LINK}  `, LINK]
  ])('allows %s', (_label, input, expected) => {
    expect(getSafeDestinationUrl(input)).toBe(expected);
  });

  it.each([
    ['undefined', undefined],
    ['an empty string', ''],
    ['only spaces', '   '],
    ['a javascript: link', SCRIPT_LINK],
    ['a mixed-case javascript: link', SCRIPT_LINK.replace('javascript', 'JavaScript')],
    ['a data: link', 'data:text/html,<b>x</b>'],
    ['a mailto: link', 'mailto:someone@example.com'],
    ['a protocol-relative link', '//intranet/x'],
    ['a relative path', 'intranet/Employees'],
    ['a scheme with nothing after it', 'https://']
  ])('blocks %s', (_label, input) => {
    expect(getSafeDestinationUrl(input)).toBeUndefined();
  });
});

describe('shouldShowSubmit (User Story 2, scenario 3)', () => {
  it('shows the button for a safe link', () => {
    expect(shouldShowSubmit(LINK)).toBe(true);
  });

  it.each([[undefined], [''], ['   '], [SCRIPT_LINK]])('hides the button for %p', (input) => {
    expect(shouldShowSubmit(input)).toBe(false);
  });
});

describe('validateDestinationUrl (property pane, R-04)', () => {
  const MESSAGE = 'Enter a link that starts with http:// or https://.';

  it.each([
    ['an empty value (button hidden)', ''],
    ['only spaces', '   '],
    ['an https link', LINK],
    ['an http link', 'http://intranet/x']
  ])('accepts %s', (_label, input) => {
    expect(validateDestinationUrl(input, MESSAGE)).toBe('');
  });

  it('accepts a missing value from the property pane', () => {
    expect(validateDestinationUrl(undefined as unknown as string, MESSAGE)).toBe('');
  });

  it.each([
    ['a javascript: link', SCRIPT_LINK],
    ['an ftp link', 'ftp://intranet/x'],
    ['a relative path', 'intranet/x']
  ])('rejects %s with the passed-in message', (_label, input) => {
    expect(validateDestinationUrl(input, MESSAGE)).toBe(MESSAGE);
  });
});

describe('resolveBackgroundSrc (FR-007a, Edge Cases)', () => {
  const DEFAULT = 'data:image/svg+xml,default';
  const IMAGE = 'https://contoso.sharepoint.com/sites/dev/SiteAssets/people.jpg';

  it('uses the page owner image when set and loaded', () => {
    expect(resolveBackgroundSrc(IMAGE, false, DEFAULT)).toBe(IMAGE);
  });

  it('trims the page owner image', () => {
    expect(resolveBackgroundSrc(`  ${IMAGE} `, false, DEFAULT)).toBe(IMAGE);
  });

  it.each([
    ['undefined', undefined],
    ['an empty string', ''],
    ['only spaces', '  ']
  ])('falls back to the default image for %s', (_label, input) => {
    expect(resolveBackgroundSrc(input, false, DEFAULT)).toBe(DEFAULT);
  });

  it('falls back to the default image when the image failed to load', () => {
    expect(resolveBackgroundSrc(IMAGE, true, DEFAULT)).toBe(DEFAULT);
  });
});
