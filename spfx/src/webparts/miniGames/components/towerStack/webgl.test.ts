import { isWebGLAvailable } from './webgl';

const fakeDocument = (getContext: (kind: string) => unknown): Document =>
  ({ createElement: () => ({ getContext }) } as unknown as Document);

describe('isWebGLAvailable', () => {
  it('is true with WebGL 2 and frees the test context', () => {
    const loseContext = jest.fn();
    const context = { getExtension: jest.fn(() => ({ loseContext })) };
    expect(isWebGLAvailable(fakeDocument((kind) => (kind === 'webgl2' ? context : undefined)))).toBe(true);
    expect(context.getExtension).toHaveBeenCalledWith('WEBGL_lose_context');
    expect(loseContext).toHaveBeenCalled();
  });

  it('falls back to WebGL 1', () => {
    const context = { getExtension: () => undefined };
    expect(isWebGLAvailable(fakeDocument((kind) => (kind === 'webgl' ? context : null)))).toBe(true);
  });

  it('is false with no context', () => {
    expect(isWebGLAvailable(fakeDocument(() => null))).toBe(false);
  });

  it('is false when the browser throws', () => {
    expect(
      isWebGLAvailable(
        fakeDocument(() => {
          throw new Error('blocked');
        })
      )
    ).toBe(false);
  });
});
