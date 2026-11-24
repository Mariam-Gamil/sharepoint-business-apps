import { getSP } from './sp';
import { RequestStatus } from '../logic/requestStatus';

/**
 * Example service: the pattern for list reads. Real services take their list title
 * from the config list and their columns from docs/business-cycles/<cycle>.md.
 */

export interface IRequestItem {
  id: number;
  title: string;
  status: RequestStatus;
  requesterName: string;
}

interface IRequestListItem {
  Id: number;
  Title: string;
  Status: RequestStatus;
  Requester?: { Title?: string };
}

export const REQUEST_FIELDS = ['Id', 'Title', 'Status', 'Requester/Title'];

export const mapRequest = (item: IRequestListItem): IRequestItem => ({
  id: item.Id,
  title: item.Title,
  status: item.Status,
  requesterName: item.Requester?.Title ?? ''
});

/** Reads one page of requests with a given status. Status must be an indexed column. */
export const getRequestsByStatus = async (
  listTitle: string,
  status: RequestStatus,
  pageSize: number = 50
): Promise<IRequestItem[]> => {
  const safeStatus = status.replace(/'/g, "''");
  try {
    const items: IRequestListItem[] = await getSP()
      .web.lists.getByTitle(listTitle)
      .items.select(...REQUEST_FIELDS)
      .expand('Requester')
      .filter(`Status eq '${safeStatus}'`)
      .top(pageSize)();
    return items.map(mapRequest);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not load requests from "${listTitle}": ${message}`);
  }
};
