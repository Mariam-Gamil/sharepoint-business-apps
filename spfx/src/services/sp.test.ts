jest.mock('@pnp/sp', () => ({
  spfi: jest.fn(),
  SPFx: jest.fn((context: unknown) => ({ behaviorFor: context }))
}));
jest.mock('@pnp/sp/webs', () => ({
  Web: jest.fn((base: [unknown, string]) => ({ remoteWebOf: base[0], url: base[1] }))
}));
jest.mock('@pnp/sp/lists', () => ({}));
jest.mock('@pnp/sp/items', () => ({}));
jest.mock('@pnp/sp/site-users/web', () => ({}));
jest.mock('@pnp/sp/security', () => ({ PermissionKind: { EditListItems: 3 } }));
jest.mock('@pnp/sp/security/list', () => ({}));
jest.mock('@pnp/sp/regional-settings', () => ({}));

import type { WebPartContext } from '@microsoft/sp-webpart-base';

type SpModule = typeof import('./sp');

const fakeContext = { pageContext: {} } as unknown as WebPartContext;

/** Loads a fresh copy of sp.ts so the cached instance starts empty in every test. */
const loadFresh = (): { getSP: SpModule['getSP']; mod: SpModule; pnp: { spfi: jest.Mock; SPFx: jest.Mock } } => {
  let mod!: SpModule;
  let pnp!: { spfi: jest.Mock; SPFx: jest.Mock };
  jest.isolateModules(() => {
    pnp = jest.requireMock('@pnp/sp');
    pnp.spfi.mockImplementation(() => ({ using: jest.fn(() => ({ id: 'sp-instance', web: { id: 'current-web' } })) }));
    mod = jest.requireActual('./sp') as SpModule;
  });
  return { getSP: mod.getSP, mod, pnp };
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
    expect(sp).toEqual({ id: 'sp-instance', web: { id: 'current-web' } });
  });

  it('returns the same instance on later calls without a context', () => {
    const { getSP, pnp } = loadFresh();

    const first = getSP(fakeContext);
    const second = getSP();

    expect(second).toBe(first);
    expect(pnp.spfi).toHaveBeenCalledTimes(1);
  });
});

describe('getWeb', () => {
  it('returns the current web when no site URL is given', () => {
    const { getSP, mod } = loadFresh();
    getSP(fakeContext);

    expect(mod.getWeb()).toEqual({ id: 'current-web' });
    expect(mod.getWeb('   ')).toEqual({ id: 'current-web' });
  });

  it('opens another web from the shared instance when a site URL is given', () => {
    const { getSP, mod } = loadFresh();
    getSP(fakeContext);

    expect(mod.getWeb(' https://contoso.sharepoint.com/sites/cbe ')).toEqual({
      remoteWebOf: { id: 'current-web' },
      url: 'https://contoso.sharepoint.com/sites/cbe'
    });
  });

  it('throws when PnPjs is not initialized', () => {
    const { mod } = loadFresh();

    expect(() => mod.getWeb()).toThrow('PnPjs is not initialized');
  });

  it('exports the EditListItems permission', () => {
    const { mod } = loadFresh();

    expect(mod.EDIT_LIST_ITEMS).toBe(3);
  });
});
