/**
 * Jest only (excluded from the gulp build): loads the real loc/en-us.js, which is an AMD module,
 * so component tests check the same English text users see.
 * jest.config.js maps 'CbeCircularReviewWebPartStrings' to this file.
 */
let strings: ICbeCircularReviewWebPartStrings | undefined;
const amdWindow = window as unknown as { define?: (deps: string[], factory: () => ICbeCircularReviewWebPartStrings) => void };
const previousDefine = amdWindow.define;
amdWindow.define = (_deps, factory) => {
  strings = factory();
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
require('../en-us.js');
amdWindow.define = previousDefine;

export = strings as ICbeCircularReviewWebPartStrings;
