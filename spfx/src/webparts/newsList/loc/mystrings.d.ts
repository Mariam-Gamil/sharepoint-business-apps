declare interface INewsListWebPartStrings {
  PropertyPaneDescription: string;
  BasicGroupName: string;
  TitleFieldLabel: string;
  DefaultTitle: string;
  NoNewsMessage: string;
}

declare module 'NewsListWebPartStrings' {
  const strings: INewsListWebPartStrings;
  export = strings;
}
