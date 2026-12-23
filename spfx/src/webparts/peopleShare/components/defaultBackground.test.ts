/**
 * People Share default background image.
 * Spec: specs/001-people-share/spec.md FR-001 (default image) and FR-007a; research.md R-07 (inlined SVG).
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { DEFAULT_PEOPLE_SHARE_BACKGROUND } from './defaultBackground';

const DESIGN_FILE = join(__dirname, '../../../../specs/001-people-share/design/default-background.svg');

const decodedSvg = (): string =>
  decodeURIComponent(DEFAULT_PEOPLE_SHARE_BACKGROUND.slice(DEFAULT_PEOPLE_SHARE_BACKGROUND.indexOf(',') + 1));

/** Ignores comments and the whitespace between tags. */
const normalize = (svg: string): string =>
  svg
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .trim();

describe('Default background image (FR-001, FR-007a, plan R-07)', () => {
  it('TEST-017 is a valid inlined SVG', () => {
    expect(DEFAULT_PEOPLE_SHARE_BACKGROUND).toMatch(/^data:image\/svg\+xml[;,]/);

    const parsed = new DOMParser().parseFromString(decodedSvg(), 'image/svg+xml');
    expect(parsed.querySelector('parsererror')).toBeNull();
    expect(parsed.documentElement.tagName).toBe('svg');
  });

  it('TEST-018 matches the design file', () => {
    expect(normalize(decodedSvg())).toBe(normalize(readFileSync(DESIGN_FILE, 'utf8')));
  });
});
