/**
 * Homepage display rules for the Announcements cycle (docs/business-cycles/announcements.md, H-01 to H-12
 * and the error table). Pure functions: no SharePoint, no React, no global state.
 */
import { IAnnouncement } from '../models/IAnnouncement';

export const NO_ITEMS_FOUND = 'No items found';
export const ENTER_LIST_NAME = 'Enter a List Name in the web part properties.';

/** Why the homepage shows a message instead of cards. */
export type HomepageState = 'empty' | 'noListName' | 'listNotFound' | 'loadFailed';

/** H-01, H-02: only Featured records, newest Created first, at most `maxItems`. */
export const selectHomepageAnnouncements = (items: IAnnouncement[], maxItems: number): IAnnouncement[] =>
  items
    .filter((item) => item.featured)
    .slice()
    .sort((a, b) => b.created.getTime() - a.created.getTime())
    .slice(0, Math.max(0, maxItems));

/** H-04: the Title is a link only when Link is set. Returns the URL to open, or undefined. */
export const getTitleLink = (link?: string): string | undefined => {
  const trimmed = link?.trim();
  return trimmed ? trimmed : undefined;
};

/** H-05: use Image URL unless it is empty or failed to render; otherwise the default image. */
export const resolveImageSrc = (imageUrl: string | undefined, hasFailed: boolean, defaultSrc: string): string => {
  const trimmed = imageUrl?.trim();
  return trimmed && !hasFailed ? trimmed : defaultSrc;
};

/** H-12: the "View all" button is shown only when View All URL is set. */
export const shouldShowViewAll = (viewAllUrl?: string): boolean => !!viewAllUrl && viewAllUrl.trim().length > 0;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad2 = (value: number): string => (value < 10 ? `0${value}` : `${value}`);

/**
 * H-09: `MMM DD, YYYY | hh:mm AM/PM` in the viewer's time zone (DEC-06), for example "May 13, 2026 | 04:47 PM".
 * The calendar icon is added by the component.
 */
export const formatAnnouncementDate = (date: Date): string => {
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const period = hours24 < 12 ? 'AM' : 'PM';
  return `${MONTHS[date.getMonth()]} ${pad2(date.getDate())}, ${date.getFullYear()} | ${pad2(hours12)}:${pad2(date.getMinutes())} ${period}`;
};

/**
 * Error and empty states (spec error table, DEC-08). In view mode everyone sees "No items found".
 * In edit mode admins see what to fix.
 */
export const getHomepageMessage = (state: HomepageState, isEditMode: boolean, listTitle: string): string => {
  if (!isEditMode) {
    return NO_ITEMS_FOUND;
  }
  switch (state) {
    case 'noListName':
      return ENTER_LIST_NAME;
    case 'listNotFound':
      return `List ${listTitle} not found. Run the provisioning script.`;
    default:
      return NO_ITEMS_FOUND;
  }
};
