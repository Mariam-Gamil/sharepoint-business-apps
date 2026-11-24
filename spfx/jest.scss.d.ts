// Jest only (listed in tsconfig.jest.json, not in tsconfig.json).
// gulp generates `*.module.scss.ts` typings during a build. In a fresh clone `npm test` can run before
// any build, so this fallback lets ts-jest type-check SCSS module imports. At runtime Jest maps them
// to identity-obj-proxy (jest.config.js).
declare module '*.module.scss' {
  const styles: { readonly [className: string]: string };
  export default styles;
}
