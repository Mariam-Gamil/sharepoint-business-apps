/**
 * People Share display rules (specs/001-people-share/spec.md FR-005 to FR-007a, data-model.md "Derived values").
 * Pure functions: no SharePoint, no React, no global state. Messages and defaults are passed in.
 */

/** Only absolute http(s) links with something after the scheme. Blocks javascript:, data:, mailto:, relative paths. */
const SAFE_URL = /^https?:\/\/\S+$/i;

/**
 * FR-005 to FR-007: the link the Submit button opens. Returns the trimmed URL when it is an http(s) link,
 * otherwise undefined (the button is then not shown).
 */
export const getSafeDestinationUrl = (url?: string): string | undefined => {
  const trimmed = url?.trim();
  return trimmed && SAFE_URL.test(trimmed) ? trimmed : undefined;
};

/** User Story 2, scenario 3: the Submit button is shown only when there is a safe link. */
export const shouldShowSubmit = (url?: string): boolean => getSafeDestinationUrl(url) !== undefined;

/**
 * Property pane check for the Submit link (research R-04). Empty is allowed (the button is hidden);
 * anything else must be an http(s) link. Returns '' when valid, otherwise the passed-in message.
 */
export const validateDestinationUrl = (value: string, invalidMessage: string): string => {
  const trimmed = (value ?? '').trim();
  return !trimmed || getSafeDestinationUrl(trimmed) ? '' : invalidMessage;
};

/**
 * FR-007a and Edge Cases: use the page owner's background image unless it is empty or failed to load;
 * otherwise the default image.
 */
export const resolveBackgroundSrc = (url: string | undefined, hasFailed: boolean, defaultSrc: string): string => {
  const trimmed = url?.trim();
  return trimmed && !hasFailed ? trimmed : defaultSrc;
};
