import * as React from 'react';
import * as ReactDom from 'react-dom';
import { Version } from '@microsoft/sp-core-library';
import { type IPropertyPaneConfiguration, PropertyPaneTextField } from '@microsoft/sp-property-pane';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';

import * as strings from 'PeopleShareWebPartStrings';
import PeopleShare from './components/PeopleShare';
import { IPeopleShareProps } from './components/IPeopleShareProps';
import { DEFAULT_PEOPLE_SHARE_BACKGROUND } from './components/defaultBackground';
import { validateDestinationUrl } from '../../logic/peopleShare';

/** Page owner settings (specs/001-people-share/data-model.md). Defaults live in the manifest. */
export interface IPeopleShareWebPartProps {
  destinationUrl: string;
  backgroundImageUrl: string;
}

/** Static People Share section. Reads no SharePoint data, so there is no service and no getSP() call. */
export default class PeopleShareWebPart extends BaseClientSideWebPart<IPeopleShareWebPartProps> {
  public render(): void {
    const element: React.ReactElement<IPeopleShareProps> = React.createElement(PeopleShare, {
      title: strings.Title,
      description: strings.Description,
      submitLabel: strings.SubmitLabel,
      opensInNewTabText: strings.OpensInNewTab,
      destinationUrl: this.properties.destinationUrl ?? '',
      backgroundImageUrl: this.properties.backgroundImageUrl ?? '',
      defaultBackgroundSrc: DEFAULT_PEOPLE_SHARE_BACKGROUND
    });

    ReactDom.render(element, this.domElement);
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
          header: { description: strings.PropertyPaneDescription },
          groups: [
            {
              groupName: strings.SettingsGroupName,
              // Only the link and the image can change (spec FR-007, FR-007a, FR-007b).
              groupFields: [
                PropertyPaneTextField('destinationUrl', {
                  label: strings.DestinationUrlFieldLabel,
                  description: strings.DestinationUrlFieldDescription,
                  onGetErrorMessage: (value: string) => validateDestinationUrl(value, strings.InvalidUrlMessage)
                }),
                PropertyPaneTextField('backgroundImageUrl', {
                  label: strings.BackgroundImageUrlFieldLabel,
                  description: strings.BackgroundImageUrlFieldDescription
                })
              ]
            }
          ]
        }
      ]
    };
  }
}
