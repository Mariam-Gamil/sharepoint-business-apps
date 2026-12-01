import * as React from 'react';
import * as ReactDom from 'react-dom';
import { Version } from '@microsoft/sp-core-library';
import { type IPropertyPaneConfiguration, PropertyPaneTextField } from '@microsoft/sp-property-pane';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';
import { type IReadonlyTheme, ThemeChangedEventArgs, ThemeProvider } from '@microsoft/sp-component-base';
import type { PartialTheme } from '@fluentui/react';

import * as strings from 'CbeCircularReviewWebPartStrings';
import CbeCircularReview from './components/CbeCircularReview';
import { ICbeCircularReviewProps } from './components/ICbeCircularReviewProps';
import { getSP } from '../../services/sp';
import { ReviewService } from '../../services/ReviewService';
import { validateLibraryTitle, validatePageSize, validateSiteUrl, effectivePageSize } from './webPartSettings';

export interface ICbeCircularReviewWebPartProps {
  siteUrl: string;
  libraryTitle: string;
  pageSize: number | string;
}

export default class CbeCircularReviewWebPart extends BaseClientSideWebPart<ICbeCircularReviewWebPartProps> {
  private _service: ReviewService | undefined;
  private _serviceKey: string = '';
  private _themeProvider: ThemeProvider | undefined;
  private _theme: IReadonlyTheme | undefined;

  protected async onInit(): Promise<void> {
    await super.onInit();
    getSP(this.context);
    this._themeProvider = this.context.serviceScope.consume(ThemeProvider.serviceKey);
    this._theme = this._themeProvider.tryGetTheme();
    this._themeProvider.themeChangedEvent.add(this, this._onThemeChanged);
  }

  public render(): void {
    const siteUrl = (this.properties.siteUrl ?? '').trim();
    const libraryTitle = (this.properties.libraryTitle ?? '').trim();
    const host = this.context.pageContext.web.absoluteUrl;
    const siteUrlError = validateSiteUrl(siteUrl, host);

    let configurationMessage: string | undefined;
    if (!libraryTitle) {
      configurationMessage = strings.NoLibraryTitle;
    } else if (siteUrlError) {
      configurationMessage = strings.SiteUrlInvalidMessage;
    }

    // Keep one service per site and library, so a re-render does not reload the data.
    const key = configurationMessage ? '' : `${siteUrl}|${libraryTitle}`;
    if (key !== this._serviceKey) {
      this._serviceKey = key;
      this._service = key ? new ReviewService(libraryTitle, siteUrl || undefined) : undefined;
    }

    const element: React.ReactElement<ICbeCircularReviewProps> = React.createElement(CbeCircularReview, {
      service: this._service,
      configurationMessage,
      pageSize: effectivePageSize(this.properties.pageSize),
      theme: this._theme as unknown as PartialTheme | undefined
    });

    ReactDom.render(element, this.domElement);
  }

  protected onDispose(): void {
    this._themeProvider?.themeChangedEvent.remove(this, this._onThemeChanged);
    ReactDom.unmountComponentAtNode(this.domElement);
  }

  protected get dataVersion(): Version {
    return Version.parse('1.0');
  }

  private _onThemeChanged(args: ThemeChangedEventArgs): void {
    this._theme = args.theme;
    this.render();
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    const host = this.context.pageContext.web.absoluteUrl;
    return {
      pages: [
        {
          header: { description: strings.PropertyPaneDescription },
          groups: [
            {
              groupName: strings.SettingsGroupName,
              groupFields: [
                PropertyPaneTextField('siteUrl', {
                  label: strings.SiteUrlFieldLabel,
                  description: strings.SiteUrlFieldDescription,
                  onGetErrorMessage: (value: string) => (validateSiteUrl(value, host) ? strings.SiteUrlInvalidMessage : '')
                }),
                PropertyPaneTextField('libraryTitle', {
                  label: strings.LibraryTitleFieldLabel,
                  description: strings.LibraryTitleFieldDescription,
                  onGetErrorMessage: (value: string) => (validateLibraryTitle(value) ? strings.RequiredFieldMessage : '')
                }),
                PropertyPaneTextField('pageSize', {
                  label: strings.PageSizeFieldLabel,
                  onGetErrorMessage: (value: string) => (validatePageSize(value) ? strings.PageSizeInvalidMessage : '')
                })
              ]
            }
          ]
        }
      ]
    };
  }
}
