jest.mock('@pnp/sp', () => ({
  spfi: jest.fn(),
  SPFx: jest.fn((context: unknown) => ({ behaviorFor: context }))
}));
jest.mock('@pnp/sp/webs', () => ({}));
jest.mock('@pnp/sp/lists', () => ({}));
jest.mock('@pnp/sp/items', () => ({}));

import type { WebPartContext } from '@microsoft/sp-webpart-base';

type SpModule = typeof import('./sp');

const fakeContext = { pageContext: {} } as unknown as WebPartContext;

/** Loads a fresh copy of sp.ts so the cached instance starts empty in every test. */
const loadFresh = (): { getSP: SpModule['getSP']; pnp: { spfi: jest.Mock; SPFx: jest.Mock } } => {
  let getSP!: SpModule['getSP'];
  let pnp!: { spfi: jest.Mock; SPFx: jest.Mock };
  jest.isolateModules(() => {
    pnp = jest.requireMock('@pnp/sp');
    pnp.spfi.mockImplementation(() => ({ using: jest.fn(() => ({ id: 'sp-instance' })) }));
    getSP = (jest.requireActual('./sp') as SpModule).getSP;
  });
  return { getSP, pnp };
};

describe('getSP', () => {
  it('throws a clear error when called before initialization', () => {
    const { getSP } = loadFresh();

    expect(() => getSP()).toThrow('PnPjs is not initialized. Call getSP(this.context) in the web part onInit first.');
  });

  it('creates the instance with the SPFx behavior when given a context', () => {
    const { getSP, pnp } = loadFresh();

    const sp = getSP(fakeContext);

    expect(pnp.spfi).toHaveBeenCalledTimes(1);
    expect(pnp.SPFx).toHaveBeenCalledWith(fakeContext);
    expect(sp).toEqual({ id: 'sp-instance' });
  });

  it('returns the same instance on later calls without a context', () => {
    const { getSP, pnp } = loadFresh();

    const first = getSP(fakeContext);
    const second = getSP();

    expect(second).toBe(first);
    expect(pnp.spfi).toHaveBeenCalledTimes(1);
  });
});
