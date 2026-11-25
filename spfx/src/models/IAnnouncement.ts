/** One announcement as the homepage component uses it. Built by AnnouncementService from a list item. */
export interface IAnnouncement {
  id: number;
  title: string;
  /** Empty string when the record's Category option was removed (spec DEC-14). */
  category: string;
  description: string;
  featured: boolean;
  /** Link URL, or undefined when Link is empty. */
  link?: string;
  /** Image URL, or undefined when Image URL is empty. */
  imageUrl?: string;
  /** Display name of Created By. */
  createdBy: string;
  created: Date;
}

/** What the homepage component needs from the data layer. Lets components be tested with a fake service. */
export interface IAnnouncementService {
  /** Reads the newest Featured announcements, at most `maxItems`. */
  getFeatured(maxItems: number): Promise<IAnnouncement[]>;
}
