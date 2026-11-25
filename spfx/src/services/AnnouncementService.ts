import { getSP } from './sp';
import { toServiceError } from './ServiceError';
import { IAnnouncement, IAnnouncementService } from '../models/IAnnouncement';

/** Hyperlink column value as returned by SharePoint REST. */
interface IUrlValue {
  Url?: string;
  Description?: string;
}

/**
 * Raw list item shape, using the internal names from docs/business-cycles/announcements.md.
 * SharePoint returns null for empty columns; the mapping handles that with ?. / ?? / === true.
 */
export interface IAnnouncementListItem {
  Id: number;
  Title: string;
  Category?: string;
  Description?: string;
  Featured?: boolean;
  Link?: IUrlValue;
  ImageURL?: IUrlValue;
  Created: string;
  Author?: { Title?: string };
}

const urlOrUndefined = (value?: IUrlValue): string | undefined => {
  const url = value?.Url?.trim();
  return url ? url : undefined;
};

/** Reads the "BCT News & Announcements" list (or whichever list the web part is configured with). */
export class AnnouncementService implements IAnnouncementService {
  public static readonly fields: string[] = [
    'Id',
    'Title',
    'Category',
    'Description',
    'Featured',
    'Link',
    'ImageURL',
    'Created',
    'Author/Title'
  ];

  private readonly _listTitle: string;

  public constructor(listTitle: string) {
    this._listTitle = listTitle;
  }

  public static mapItem(item: IAnnouncementListItem): IAnnouncement {
    return {
      id: item.Id,
      title: item.Title ?? '',
      category: item.Category ?? '',
      description: item.Description ?? '',
      featured: item.Featured === true,
      link: urlOrUndefined(item.Link),
      imageUrl: urlOrUndefined(item.ImageURL),
      createdBy: item.Author?.Title ?? '',
      created: new Date(item.Created)
    };
  }

  /**
   * Newest Featured records first. Featured and Created are indexed (see provisioning/announcements),
   * so the query stays under the list view threshold.
   */
  public async getFeatured(maxItems: number): Promise<IAnnouncement[]> {
    // Nothing to show: do not send `$top=0` (or a negative value) to SharePoint.
    if (!(maxItems > 0)) {
      return [];
    }
    try {
      const items: IAnnouncementListItem[] = await getSP()
        .web.lists.getByTitle(this._listTitle)
        .items.select(...AnnouncementService.fields)
        .expand('Author')
        .filter('Featured eq 1')
        .orderBy('Created', false)
        .top(maxItems)();
      return items.map(AnnouncementService.mapItem);
    } catch (error) {
      throw toServiceError(error, 'AnnouncementService', 'getFeatured', this._listTitle);
    }
  }
}
