import {
  ENTER_LIST_NAME,
  formatAnnouncementDate,
  getHomepageMessage,
  getTitleLink,
  HomepageState,
  NO_ITEMS_FOUND,
  resolveImageSrc,
  selectHomepageAnnouncements,
  shouldShowViewAll
} from './announcements';
import { IAnnouncement } from '../models/IAnnouncement';

const make = (id: number, created: Date, featured: boolean = true): IAnnouncement => ({
  id,
  title: `Item ${id}`,
  category: 'News',
  description: 'Text',
  featured,
  createdBy: 'Omar Nafie',
  created
});

const day = (d: number): Date => new Date(2026, 4, d, 9, 0);

describe('selectHomepageAnnouncements (H-01, H-02)', () => {
  it('returns nothing when there are no records', () => {
    expect(selectHomepageAnnouncements([], 3)).toEqual([]);
  });

  it('excludes records that are not Featured', () => {
    const result = selectHomepageAnnouncements([make(1, day(1), false), make(2, day(2))], 3);
    expect(result.map((i) => i.id)).toEqual([2]);
  });

  it('returns 1 or 2 Featured records as they are, with no empty slots', () => {
    expect(selectHomepageAnnouncements([make(1, day(1))], 3)).toHaveLength(1);
    expect(selectHomepageAnnouncements([make(1, day(1)), make(2, day(2))], 3)).toHaveLength(2);
  });

  it('sorts by Created, newest first', () => {
    const result = selectHomepageAnnouncements([make(1, day(1)), make(3, day(3)), make(2, day(2))], 3);
    expect(result.map((i) => i.id)).toEqual([3, 2, 1]);
  });

  it('keeps only the newest maxItems when more are Featured (ALT-07)', () => {
    const items = [make(1, day(1)), make(2, day(2)), make(3, day(3)), make(4, day(4)), make(5, day(5))];
    expect(selectHomepageAnnouncements(items, 3).map((i) => i.id)).toEqual([5, 4, 3]);
  });

  it('does not change the input array', () => {
    const items = [make(1, day(1)), make(2, day(2))];
    selectHomepageAnnouncements(items, 3);
    expect(items.map((i) => i.id)).toEqual([1, 2]);
  });

  it('returns nothing for a zero or negative limit', () => {
    expect(selectHomepageAnnouncements([make(1, day(1))], 0)).toEqual([]);
    expect(selectHomepageAnnouncements([make(1, day(1))], -1)).toEqual([]);
  });
});

describe('getTitleLink (H-04)', () => {
  it.each([
    [undefined, undefined],
    ['', undefined],
    ['   ', undefined],
    ['https://forms.office.com/x', 'https://forms.office.com/x'],
    ['  https://example.org/page  ', 'https://example.org/page']
  ])('maps %p to %p', (input, expected) => {
    expect(getTitleLink(input)).toBe(expected);
  });
});

describe('resolveImageSrc (H-05)', () => {
  const fallback = 'data:default';

  it('uses Image URL when it is set and has not failed', () => {
    expect(resolveImageSrc('https://img/x.png', false, fallback)).toBe('https://img/x.png');
  });

  it.each([
    ['empty', undefined, false],
    ['blank', '  ', false],
    ['broken', 'https://img/broken.png', true]
  ])('uses the default image when Image URL is %s', (_label, url, failed) => {
    expect(resolveImageSrc(url, failed, fallback)).toBe(fallback);
  });
});

describe('shouldShowViewAll (H-12)', () => {
  it.each([
    [undefined, false],
    ['', false],
    ['   ', false],
    ['https://portal/news', true]
  ])('View All URL %p -> %p', (url, expected) => {
    expect(shouldShowViewAll(url)).toBe(expected);
  });
});

describe('formatAnnouncementDate (H-09)', () => {
  it.each([
    [new Date(2026, 4, 13, 16, 47), 'May 13, 2026 | 04:47 PM'],
    [new Date(2026, 0, 5, 9, 3), 'Jan 05, 2026 | 09:03 AM'],
    [new Date(2026, 11, 31, 0, 0), 'Dec 31, 2026 | 12:00 AM'],
    [new Date(2026, 6, 1, 12, 30), 'Jul 01, 2026 | 12:30 PM'],
    [new Date(2026, 1, 28, 23, 59), 'Feb 28, 2026 | 11:59 PM']
  ])('formats %p as %p', (date, expected) => {
    expect(formatAnnouncementDate(date)).toBe(expected);
  });
});

describe('getHomepageMessage (error table, DEC-08)', () => {
  const states: HomepageState[] = ['empty', 'noListName', 'listNotFound', 'loadFailed'];

  it.each(states)('shows "No items found" to everyone in view mode for %s', (state) => {
    expect(getHomepageMessage(state, false, 'BCT News & Announcements')).toBe(NO_ITEMS_FOUND);
  });

  it('tells admins in edit mode to enter a List Name', () => {
    expect(getHomepageMessage('noListName', true, '')).toBe(ENTER_LIST_NAME);
  });

  it('tells admins in edit mode which list was not found', () => {
    expect(getHomepageMessage('listNotFound', true, 'Old News')).toBe('List Old News not found. Run the provisioning script.');
  });

  it.each(['empty', 'loadFailed'] as HomepageState[])('shows "No items found" in edit mode for %s', (state) => {
    expect(getHomepageMessage(state, true, 'BCT News & Announcements')).toBe(NO_ITEMS_FOUND);
  });
});
