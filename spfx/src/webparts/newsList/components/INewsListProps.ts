import type { INewsItem } from './newsItems';

export interface INewsListProps {
  title: string;
  items: INewsItem[];
  /** UI culture used to format dates, e.g. "en-US" */
  locale: string;
}
