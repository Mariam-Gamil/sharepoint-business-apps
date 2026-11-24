import { RequestStatus } from '../logic/requestStatus';

/** Example model: what the UI works with. Built by RequestService from a list item. */
export interface IRequestItem {
  id: number;
  title: string;
  status: RequestStatus;
  requesterName: string;
}
