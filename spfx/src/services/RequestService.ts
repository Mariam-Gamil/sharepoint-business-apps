import { getSP } from './sp';
import { toServiceError } from './ServiceError';
import { RequestStatus } from '../logic/requestStatus';
import { IRequestItem } from '../models/IRequestItem';

/**
 * Example service: the pattern for one list. Real services take the list title from the
 * Config list or the property pane, and their columns from docs/business-cycles/<cycle>.md.
 */

/** Raw list item shape, using the internal column names. */
interface IRequestListItem {
  Id: number;
  Title: string;
  Status: RequestStatus;
  Requester?: { Title?: string };
}

export class RequestService {
  public static readonly fields: string[] = ['Id', 'Title', 'Status', 'Requester/Title'];

  private readonly _listTitle: string;

  public constructor(listTitle: string) {
    this._listTitle = listTitle;
  }

  public static mapItem(item: IRequestListItem): IRequestItem {
    return {
      id: item.Id,
      title: item.Title,
      status: item.Status,
      requesterName: item.Requester?.Title ?? ''
    };
  }

  /** Reads one page of requests with a given status. Status must be an indexed column. */
  public async getByStatus(status: RequestStatus, pageSize: number = 50): Promise<IRequestItem[]> {
    const safeStatus = status.replace(/'/g, "''");
    try {
      const items: IRequestListItem[] = await getSP()
        .web.lists.getByTitle(this._listTitle)
        .items.select(...RequestService.fields)
        .expand('Requester')
        .filter(`Status eq '${safeStatus}'`)
        .top(pageSize)();
      return items.map(RequestService.mapItem);
    } catch (error) {
      throw toServiceError(error, 'RequestService', 'getByStatus', this._listTitle);
    }
  }
}
