import * as React from 'react';
import * as ReactDom from 'react-dom';
import { DisplayMode, Version } from '@microsoft/sp-core-library';
import { type IPropertyPaneConfiguration, PropertyPaneTextField } from '@microsoft/sp-property-pane';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';

import * as strings from 'AnnouncementsWebPartStrings';
import Announcements from './components/Announcements';
import { IAnnouncementsProps } from './components/IAnnouncementsProps';
import { getSP } from '../../services/sp';
import { AnnouncementService } from '../../services/AnnouncementService';

export interface IAnnouncementsWebPartProps {
  widgetTitle: string;
  listName: string;
  viewAllUrl: string;
}

/** The homepage shows at most this many Featured announcements (spec H-02). */
const HOMEPAGE_MAX_ITEMS = 3;

export default class AnnouncementsWebPart extends BaseClientSideWebPart<IAnnouncementsWebPartProps> {
  private _service: AnnouncementService | undefined;
  private _serviceListTitle: string = '';

  protected async onInit(): Promise<void> {
    await super.onInit();
    getSP(this.context);
  }

  public render(): void {
    const listTitle = (this.properties.listName ?? '').trim();

    // Keep one service per List Name, so a re-render does not reload the data.
    if (listTitle !== this._serviceListTitle) {
      this._serviceListTitle = listTitle;
      this._service = listTitle ? new AnnouncementService(listTitle) : undefined;
    }

    const element: React.ReactElement<IAnnouncementsProps> = React.createElement(Announcements, {
      widgetTitle: this.properties.widgetTitle ?? '',
      viewAllUrl: this.properties.viewAllUrl ?? '',
      listTitle,
      service: this._service,
      isEditMode: this.displayMode === DisplayMode.Edit,
      maxItems: HOMEPAGE_MAX_ITEMS
    });

    ReactDom.render(element, this.domElement);
  }

  protected onDisplayModeChanged(): void {
    this.render();
  }

  protected onDispose(): void {
    ReactDom.unmountComponentAtNode(this.domElement);
  }

  protected get dataVersion(): Version {
    return Version.parse('1.0');
  }

  private _validateWidgetTitle(value: string): string {
    return value && value.trim().length > 0 ? '' : strings.RequiredFieldMessage;
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    return {
      pages: [
        {
          header: { description: strings.PropertyPaneDescription },
          groups: [
            {
              groupName: strings.SettingsGroupName,
              groupFields: [
                PropertyPaneTextField('widgetTitle', {
                  label: strings.WidgetTitleFieldLabel,
                  onGetErrorMessage: this._validateWidgetTitle.bind(this)
                }),
                PropertyPaneTextField('listName', {
                  label: strings.ListNameFieldLabel,
                  description: strings.ListNameFieldDescription
                }),
                PropertyPaneTextField('viewAllUrl', {
                  label: strings.ViewAllUrlFieldLabel,
                  description: strings.ViewAllUrlFieldDescription
                })
              ]
            }
          ]
        }
      ]
    };
  }
}
