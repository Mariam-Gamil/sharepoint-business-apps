/** Replaces {0}, {1}, … in a localized string. */
export const format = (template: string, ...values: Array<string | number>): string =>
  template.replace(/\{(\d+)\}/g, (match: string, index: string) => {
    const value = values[Number(index)];
    return value === undefined ? match : String(value);
  });
