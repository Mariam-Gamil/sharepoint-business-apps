/**
 * Manual Jest mock for src/services/sp.ts.
 *
 * Usage in a test:
 *   jest.mock('./sp');               // must come before the imports
 *   import { myService } from './MyService';
 *   const { mockSPResult, mockSPError } =
 *     jest.requireMock<typeof import('./__mocks__/sp')>('./sp');
 *
 *   Do not import './__mocks__/sp' directly: that loads a second copy whose getSP
 *   is not the one the service under test calls.
 *
 *   const chain = mockSPResult([{ Id: 1, Title: 'A' }]);
 *   await myService.load();
 *   expect(chain.getByTitle).toHaveBeenCalledWith('MyList');
 *   expect(chain.select).toHaveBeenCalledWith('Id', 'Title');
 *
 * Every builder call (getByTitle, select, filter, top, ...) returns the same chainable
 * object and records its arguments. Calling the chain itself, as PnPjs v4 does with
 * `await sp.web.lists.getByTitle(x).items.select(...)()`, resolves to the test data
 * (or rejects with the given error). Use `chain.mockResolvedValueOnce(...)` when one
 * test makes several calls that need different results.
 *
 * Non-builder methods:
 *   - `update` and `currentUserHasPermissions` are jest.fn()s resolving to undefined / true.
 *   - `add` (items.add) is a jest.fn() resolving to `{ Id: 1 }`; `localTimeToUTC`
 *     (web.regionalSettings.timeZone.localTimeToUTC) resolves to its argument plus 'Z'.
 *     Override with `chain.add.mockRejectedValueOnce(...)` etc.
 *   - Paged reads: `mockPages(chain, [[...page1], [...page2]])` makes the chain async-iterable
 *     like a PnPjs items collection. A page entry that is an Error rejects that `next()`.
 *   - `getWeb(siteUrl?)` returns the same chain (as `getSP().web`) and records the URL.
 */

const BUILDER_METHODS = [
  'getByTitle',
  'getById',
  'select',
  'filter',
  'top',
  'skip',
  'expand',
  'orderBy',
  'using'
] as const;

const PROPERTIES = ['web', 'lists', 'items', 'fields', 'views', 'currentUser', 'regionalSettings', 'timeZone'] as const;

type BuilderMethod = typeof BUILDER_METHODS[number];
type ChainProperty = typeof PROPERTIES[number];

export type PnPChainMock = jest.Mock<Promise<unknown>, []> &
  { [K in BuilderMethod]: jest.Mock } &
  { [K in ChainProperty]: PnPChainMock } & {
    update: jest.Mock;
    currentUserHasPermissions: jest.Mock;
    add: jest.Mock;
    localTimeToUTC: jest.Mock;
  };

const ASYNC_ITERATOR: symbol = (Symbol as unknown as { asyncIterator: symbol }).asyncIterator;

export const createPnPChain = (result: unknown, error?: unknown): PnPChainMock => {
  const chain = jest.fn(() =>
    error !== undefined ? Promise.reject(error) : Promise.resolve(result)
  ) as unknown as PnPChainMock;

  BUILDER_METHODS.forEach((name) => {
    (chain as unknown as Record<string, jest.Mock>)[name] = jest.fn(() => chain);
  });
  PROPERTIES.forEach((name) => {
    Object.defineProperty(chain, name, { get: () => chain });
  });
  chain.update = jest.fn(() => Promise.resolve(undefined));
  chain.currentUserHasPermissions = jest.fn(() => Promise.resolve(true));
  chain.add = jest.fn(() => Promise.resolve({ Id: 1 }));
  chain.localTimeToUTC = jest.fn((localTime: string) => Promise.resolve(`${localTime}Z`));

  return chain;
};

/**
 * Makes the chain async-iterable. Each call to the iterator factory starts again at page 1.
 * Returns the factory mock so tests can count how many paged reads started.
 */
export const mockPages = (chain: PnPChainMock, pages: Array<unknown[] | Error>): jest.Mock => {
  const factory = jest.fn(() => {
    let index = 0;
    return {
      next: jest.fn(() => {
        if (index >= pages.length) {
          return Promise.resolve({ done: true, value: undefined });
        }
        const page = pages[index++];
        return page instanceof Error ? Promise.reject(page) : Promise.resolve({ done: false, value: page });
      })
    };
  });
  (chain as unknown as Record<symbol, jest.Mock>)[ASYNC_ITERATOR] = factory;
  return factory;
};

export const getSP = jest.fn();

export const getWeb = jest.fn(() => {
  return (getSP() as PnPChainMock).web;
});

export const EDIT_LIST_ITEMS = 3;

/** Makes getSP() return a chain that resolves to `result`. Returns the chain for assertions. */
export const mockSPResult = (result: unknown): PnPChainMock => {
  const chain = createPnPChain(result);
  getSP.mockReturnValue(chain);
  return chain;
};

/** Makes getSP() return a chain whose final call rejects with `error`. */
export const mockSPError = (error: unknown): PnPChainMock => {
  const chain = createPnPChain(undefined, error);
  getSP.mockReturnValue(chain);
  return chain;
};
