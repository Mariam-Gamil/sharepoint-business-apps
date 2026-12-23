/** True when the browser can create a WebGL context (checked before the 3D game starts). */
export const isWebGLAvailable = (doc: Document = document): boolean => {
  try {
    const canvas = doc.createElement('canvas');
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!context) {
      return false;
    }
    // Free the test context straight away.
    (context as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
};
