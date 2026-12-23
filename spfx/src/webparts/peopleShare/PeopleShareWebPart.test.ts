/**
 * People Share web part: fixed text, default settings, property pane and rendering.
 *
 * Spec: specs/001-people-share/spec.md (FR-002 to FR-009, FR-012, User Stories 1 and 2, SC-001, SC-002)
 * The expected text and link are copied from the spec on purpose, so a typo in loc/en-us.js or the manifest fails here.
 *
 * Related tests: src/logic/peopleShare.test.ts (URL and image rules), components/PeopleShare.test.tsx (card markup).
 */
jest.mock('../../services/sp');
jest.mock('@microsoft/sp-core-library', () => ({ Version: { parse: (value: string) => value } }));
jest.mock('@microsoft/sp-webpart-base', () => ({ BaseClientSideWebPart: class {} }));
jest.mock('@microsoft/sp-property-pane', () => ({
  PropertyPaneTextField: (targetProperty: string, properties: unknown) => ({ targetProperty, properties })
}));

import { readFileSync } from 'fs';
import { join } from 'path';
import { act } from 'react-dom/test-utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as strings from 'PeopleShareWebPartStrings';
import PeopleShareWebPart, { type IPeopleShareWebPartProps } from './PeopleShareWebPart';
import { DEFAULT_PEOPLE_SHARE_BACKGROUND } from './components/defaultBackground';

const SPEC_TITLE = 'People Share';
const SPEC_DESCRIPTION =
  'Speak up and share your ideas, suggestions or concerns through People Share that gives you the freedom and anonymity.';
const SPEC_SUBMIT = 'Submit';
const SPEC_LINK = 'https://intranet/Employees/Pages/advanced-People-Search.aspx';

interface IPaneField {
  targetProperty: string;
  properties: { label: string; onGetErrorMessage?: (value: string) => string };
}

/** The parts of the web part that SharePoint calls. They are protected or read-only in the SPFx types. */
interface ITestWebPart {
  properties: Partial<IPeopleShareWebPartProps>;
  domElement: HTMLElement;
  render(): void;
  onDispose(): void;
  getPropertyPaneConfiguration(): { pages: { groups: { groupFields: IPaneField[] }[] }[] };
}

/** The manifest has whole-line and trailing // comments. The // in a URL has no space before it, so it is kept. */
const manifestDefaults = (): IPeopleShareWebPartProps => {
  const text = readFileSync(join(__dirname, 'PeopleShareWebPart.manifest.json'), 'utf8');
  return JSON.parse(text.replace(/(^|\s)\/\/.*$/gm, '')).preconfiguredEntries[0].properties;
};

let webPart: ITestWebPart;

const renderWith = (properties: Partial<IPeopleShareWebPartProps>): void => {
  webPart.properties = properties;
  act(() => webPart.render());
};

const paneFields = (): IPaneField[] =>
  webPart
    .getPropertyPaneConfiguration()
    .pages.reduce<IPaneField[]>(
      (all, page) => page.groups.reduce((fields, group) => fields.concat(group.groupFields), all),
      []
    );

const linkError = (value: string): string | undefined =>
  paneFields()
    .filter((field) => field.targetProperty === 'destinationUrl')[0]
    .properties.onGetErrorMessage?.(value);

const submitLink = (): HTMLElement => screen.getByRole('link', { name: SPEC_SUBMIT });
const backgroundSrc = (): string | undefined =>
  webPart.domElement.querySelector('img')?.getAttribute('src') ?? undefined;

beforeEach(() => {
  webPart = new PeopleShareWebPart() as unknown as ITestWebPart;
  webPart.domElement = document.body.appendChild(document.createElement('div'));
  webPart.properties = manifestDefaults();
});

afterEach(() => {
  act(() => webPart.onDispose());
  webPart.domElement.remove();
});

describe('Fixed text in loc/en-us.js (FR-002, FR-003, FR-004, SC-001)', () => {
  it('TEST-001 has the exact title from the spec', () => {
    expect(strings.Title).toBe(SPEC_TITLE);
  });

  it('TEST-002 has the exact description from the spec', () => {
    expect(strings.Description).toBe(SPEC_DESCRIPTION);
  });

  it('TEST-003 has the exact button label from the spec', () => {
    expect(strings.SubmitLabel).toBe(SPEC_SUBMIT);
  });
});

describe('Default settings in the manifest (FR-006, FR-007a, User Story 2 scenario 1)', () => {
  it('TEST-004 uses the default Submit link from the spec', () => {
    expect(manifestDefaults().destinationUrl).toBe(SPEC_LINK);
  });

  it('TEST-005 sets no background image, so the default image is shown', () => {
    expect(manifestDefaults().backgroundImageUrl).toBe('');
  });
});

describe('Settings panel (FR-007, FR-007a, FR-007b, User Story 2 scenario 5)', () => {
  it('TEST-006 offers only the Submit link and the background image', () => {
    expect(paneFields().map((field) => field.targetProperty)).toEqual(['destinationUrl', 'backgroundImageUrl']);
    expect(paneFields().map((field) => field.properties.label)).toEqual(['Submit link', 'Background image URL']);
  });

  it('TEST-007 shows the error message for an unsafe Submit link', () => {
    // Unsafe on purpose: checks that script links are rejected.
    // eslint-disable-next-line no-script-url
    expect(linkError('javascript:alert(1)')).toBe('Enter a link that starts with http:// or https://.');
  });

  it.each([
    ['an empty Submit link', ''],
    ['the default Submit link', SPEC_LINK]
  ])('TEST-008 accepts %s', (_label, value) => {
    expect(linkError(value)).toBe('');
  });
});

describe('Rendering with the page owner settings (User Story 2 scenarios 1 to 4)', () => {
  it('TEST-009 shows the spec defaults when nothing is changed', () => {
    renderWith(manifestDefaults());

    expect(screen.getByRole('heading', { name: SPEC_TITLE })).toBeInTheDocument();
    expect(screen.getByText(SPEC_DESCRIPTION)).toBeInTheDocument();
    expect(submitLink()).toHaveAttribute('href', SPEC_LINK);
    expect(submitLink()).toHaveAttribute('target', '_blank');
    expect(submitLink()).toHaveAccessibleDescription('(opens in a new tab)');
    expect(backgroundSrc()).toBe(DEFAULT_PEOPLE_SHARE_BACKGROUND);
  });

  it('TEST-010 uses a changed Submit link after re-rendering', () => {
    renderWith(manifestDefaults());

    renderWith({ ...manifestDefaults(), destinationUrl: 'https://intranet-test/share' });

    expect(submitLink()).toHaveAttribute('href', 'https://intranet-test/share');
    expect(submitLink()).toHaveAttribute('target', '_blank');
  });

  it('TEST-011 removes Submit when the link is cleared', () => {
    renderWith(manifestDefaults());
    expect(submitLink()).toBeInTheDocument();

    renderWith({ ...manifestDefaults(), destinationUrl: '' });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: SPEC_TITLE })).toBeInTheDocument();
    expect(screen.getByText(SPEC_DESCRIPTION)).toBeInTheDocument();
  });

  it('TEST-012 uses a changed background image after re-rendering', () => {
    const image = 'https://contoso.sharepoint.com/sites/dev/SiteAssets/people.jpg';
    renderWith(manifestDefaults());

    renderWith({ ...manifestDefaults(), backgroundImageUrl: image });

    expect(backgroundSrc()).toBe(image);
  });

  it('TEST-013 renders without errors when the settings are missing', () => {
    renderWith({});

    expect(screen.getByRole('heading', { name: SPEC_TITLE })).toBeInTheDocument();
    expect(backgroundSrc()).toBe(DEFAULT_PEOPLE_SHARE_BACKGROUND);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

describe('Opening the link (FR-005, FR-008, FR-012, User Story 1 scenarios 2 and 3, SC-002)', () => {
  let activated: (string | null)[];

  /** Records the link that was activated and stops jsdom from trying to navigate. */
  const onClick = (event: MouseEvent): void => {
    event.preventDefault();
    const link = (event.target as Element).closest('a');
    activated.push(link && `${link.target} ${link.href}`);
  };

  beforeEach(() => {
    activated = [];
    document.addEventListener('click', onClick);
    renderWith(manifestDefaults());
  });

  afterEach(() => {
    document.removeEventListener('click', onClick);
  });

  it('TEST-014 activates the new-tab link with a mouse click', async () => {
    await userEvent.click(submitLink());

    expect(activated).toEqual([`_blank ${SPEC_LINK}`]);
  });

  it('TEST-015 activates the new-tab link with the Enter key', async () => {
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');

    expect(activated).toEqual([`_blank ${SPEC_LINK}`]);
  });

  it('TEST-016 sends no requests and makes no SharePoint calls', async () => {
    const { getSP } = jest.requireMock<{ getSP: jest.Mock }>('../../services/sp');
    const browser = window as unknown as { fetch?: unknown };
    const originalFetch = browser.fetch;
    const fetchMock = jest.fn();
    const xhrOpen = jest.spyOn(XMLHttpRequest.prototype, 'open');
    browser.fetch = fetchMock;

    try {
      renderWith({ ...manifestDefaults(), destinationUrl: 'https://intranet-test/share' });
      await userEvent.click(submitLink());

      expect(activated).toHaveLength(1);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(xhrOpen).not.toHaveBeenCalled();
      expect(getSP).not.toHaveBeenCalled();
    } finally {
      browser.fetch = originalFetch;
      xhrOpen.mockRestore();
    }
  });
});
