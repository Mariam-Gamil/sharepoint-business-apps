/** Shape of a PnPjs v4 async page iterator (items collection). */
export interface IPageIterator<T> {
  next(): Promise<{ done?: boolean; value?: T[] }>;
}

/** Largest page SharePoint returns for list items. */
export const MAX_PAGE = 5000;

const asyncIteratorKey = (): symbol =>
  (window as unknown as { Symbol: { asyncIterator: symbol } }).Symbol.asyncIterator;

/**
 * PnPjs v4 pages items with an async iterator that follows odata.nextLink.
 * The ES5 build has no for-await, so the iterator is read by hand.
 */
export const pagesOf = <T>(collection: unknown): IPageIterator<T> =>
  (collection as Record<symbol, () => IPageIterator<T>>)[asyncIteratorKey()]();

/** Reads every page until one is shorter than pageSize (or the iterator ends). */
export const readAllPages = async <T>(collection: unknown, pageSize: number): Promise<T[]> => {
  const pages = pagesOf<T>(collection);
  const all: T[] = [];
  for (;;) {
    const page = await pages.next();
    if (page.done) {
      return all;
    }
    const items = page.value ?? [];
    all.push(...items);
    if (items.length < pageSize) {
      return all;
    }
  }
};
