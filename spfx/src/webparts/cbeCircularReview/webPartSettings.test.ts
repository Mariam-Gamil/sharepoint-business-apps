import { effectivePageSize, validateLibraryTitle, validatePageSize, validateSiteUrl } from './webPartSettings';

const CURRENT = 'https://contoso.sharepoint.com/sites/dev';

describe('validateSiteUrl', () => {
  it.each(['', '   ', null, undefined])('accepts empty (%p) as the current site', (value) => {
    expect(validateSiteUrl(value as string, CURRENT)).toBeUndefined();
  });

  it.each(['https://contoso.sharepoint.com/sites/cbe', 'https://CONTOSO.sharepoint.com/sites/cbe/', ' https://contoso.sharepoint.com '])(
    'accepts %p on the same tenant',
    (value) => {
      expect(validateSiteUrl(value, CURRENT)).toBeUndefined();
    }
  );

  it.each([
    'http://contoso.sharepoint.com/sites/cbe',
    'https://evil.example/sites/cbe',
    'https://contoso-my.sharepoint.com/personal/x',
    '/sites/cbe',
    ['javascript', 'alert(1)'].join(':'),
    'https://contoso.sharepoint.com/sites/cbe?x=1',
    'https://contoso.sharepoint.com/sites/c be'
  ])('rejects %p', (value) => {
    expect(validateSiteUrl(value, CURRENT)).toBe('Invalid');
  });

  it('rejects when the current site URL is unknown', () => {
    expect(validateSiteUrl('https://contoso.sharepoint.com/sites/cbe', '')).toBe('Invalid');
  });
});

describe('validateLibraryTitle', () => {
  it('accepts a title', () => {
    expect(validateLibraryTitle('CBE Regulations')).toBeUndefined();
  });

  it.each(['', '  ', null, undefined])('requires a title (%p)', (value) => {
    expect(validateLibraryTitle(value as string)).toBe('Required');
  });
});

describe('validatePageSize and effectivePageSize', () => {
  it.each([5, '30', 100, ' 50 '])('accepts %p', (value) => {
    expect(validatePageSize(value)).toBeUndefined();
  });

  it.each([4, 101, '0', '-5', '12.5', 'abc', '', null, undefined])('rejects %p', (value) => {
    expect(validatePageSize(value as string)).toBe('Invalid');
  });

  it('uses the configured size when valid', () => {
    expect(effectivePageSize('40')).toBe(40);
  });

  it.each([1000, 'x', undefined])('falls back to 30 for %p', (value) => {
    expect(effectivePageSize(value as string)).toBe(30);
  });
});
