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
 * (or rejects with the given error).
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

const PROPERTIES = ['web', 'lists', 'items', 'fields', 'views'] as const;

type BuilderMethod = typeof BUILDER_METHODS[number];
type ChainProperty = typeof PROPERTIES[number];

export type PnPChainMock = jest.Mock<Promise<unknown>, []> &
  { [K in BuilderMethod]: jest.Mock } &
  { [K in ChainProperty]: PnPChainMock };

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

  return chain;
};

export const getSP = jest.fn();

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
