declare interface IPeopleShareWebPartStrings {
  Title: string;
  Description: string;
  SubmitLabel: string;
  OpensInNewTab: string;
  InvalidUrlMessage: string;
  PropertyPaneDescription: string;
  SettingsGroupName: string;
  DestinationUrlFieldLabel: string;
  DestinationUrlFieldDescription: string;
  BackgroundImageUrlFieldLabel: string;
  BackgroundImageUrlFieldDescription: string;
}

declare module 'PeopleShareWebPartStrings' {
  const strings: IPeopleShareWebPartStrings;
  export = strings;
}
