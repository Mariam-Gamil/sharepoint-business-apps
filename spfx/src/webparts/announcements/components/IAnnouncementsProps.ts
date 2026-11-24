import type { IAnnouncementService } from '../../../models/IAnnouncement';

export interface IAnnouncementsProps {
  widgetTitle: string;
  viewAllUrl: string;
  /** Trimmed List Name from the web part properties. Empty when not set. */
  listTitle: string;
  /** Undefined when List Name is empty. */
  service?: IAnnouncementService;
  /** True when the page is in edit mode: admins then see detailed error messages. */
  isEditMode: boolean;
  /** Most cards to show (3 on the homepage). */
  maxItems: number;
}
