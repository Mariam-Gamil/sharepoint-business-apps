import * as React from 'react';
import * as ReactDom from 'react-dom';
import { Version } from '@microsoft/sp-core-library';
import {
  type IPropertyPaneConfiguration,
  PropertyPaneTextField
} from '@microsoft/sp-property-pane';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';
import { IReadonlyTheme } from '@microsoft/sp-component-base';

import * as strings from 'NewsListWebPartStrings';
import NewsList from './components/NewsList';
import { INewsListProps } from './components/INewsListProps';
import { newsItems } from './components/newsItems';

export interface INewsListWebPartProps {
  title: string;
}

export default class NewsListWebPart extends BaseClientSideWebPart<INewsListWebPartProps> {

  public render(): void {
    const element: React.ReactElement<INewsListProps> = React.createElement(
      NewsList,
      {
        title: this.properties.title,
        items: newsItems,
        locale: this.context.pageContext.cultureInfo.currentUICultureName
      }
    );

    ReactDom.render(element, this.domElement);
  }

  protected onThemeChanged(currentTheme: IReadonlyTheme | undefined): void {
    if (!currentTheme?.semanticColors) {
      return;
    }
    this.domElement.style.setProperty('--bodyText', currentTheme.semanticColors.bodyText || null);
  }

  protected onDispose(): void {
    ReactDom.unmountComponentAtNode(this.domElement);
  }

  protected get dataVersion(): Version {
    return Version.parse('1.0');
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    return {
      pages: [
        {
          header: {
            description: strings.PropertyPaneDescription
          },
          groups: [
            {
              groupName: strings.BasicGroupName,
              groupFields: [
                PropertyPaneTextField('title', {
                  label: strings.TitleFieldLabel
                })
              ]
            }
          ]
        }
      ]
    };
  }
}
