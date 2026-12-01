/**
 * Property pane rules for the CBE Circular Review web part (spec V-06). Pure functions.
 * Each returns an error code, or undefined when the value is valid.
 */

export const DEFAULT_PAGE_SIZE = 30;
export const MIN_PAGE_SIZE = 5;
export const MAX_PAGE_SIZE = 100;

/** Empty, or an absolute https URL on the same host as the current site. */
export const validateSiteUrl = (value: string | undefined, currentSiteUrl: string): 'Invalid' | undefined => {
  const url = (value ?? '').trim();
  if (!url) {
    return undefined;
  }
  const match = /^https:\/\/([^/?#\s]+)(\/[^?#\s]*)?$/i.exec(url);
  const currentHost = /^https:\/\/([^/?#]+)/i.exec(currentSiteUrl ?? '');
  if (!match || !currentHost) {
    return 'Invalid';
  }
  return match[1].toLowerCase() === currentHost[1].toLowerCase() ? undefined : 'Invalid';
};

export const validateLibraryTitle = (value: string | undefined): 'Required' | undefined =>
  (value ?? '').trim() ? undefined : 'Required';

const parsePageSize = (value: number | string | undefined): number | undefined => {
  const text = String(value ?? '').trim();
  if (!/^\d+$/.test(text)) {
    return undefined;
  }
  const size = Number(text);
  return size >= MIN_PAGE_SIZE && size <= MAX_PAGE_SIZE ? size : undefined;
};

export const validatePageSize = (value: number | string | undefined): 'Invalid' | undefined =>
  parsePageSize(value) === undefined ? 'Invalid' : undefined;

/** The page size to use: the configured value when valid, otherwise the default. */
export const effectivePageSize = (value: number | string | undefined): number => parsePageSize(value) ?? DEFAULT_PAGE_SIZE;
