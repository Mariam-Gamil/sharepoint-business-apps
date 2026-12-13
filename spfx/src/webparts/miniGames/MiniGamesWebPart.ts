import * as React from 'react';
import * as ReactDom from 'react-dom';
import { Version } from '@microsoft/sp-core-library';
import {
  type IPropertyPaneConfiguration,
  type IPropertyPaneGroup,
  PropertyPaneDropdown,
  PropertyPaneTextField
} from '@microsoft/sp-property-pane';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';
import { type IReadonlyTheme, ThemeChangedEventArgs, ThemeProvider } from '@microsoft/sp-component-base';
import type { PartialTheme } from '@fluentui/react';

import * as strings from 'MiniGamesWebPartStrings';
import MiniGames, { IMiniGamesProps } from './components/MiniGames';
import { getSP } from '../../services/sp';
import { PointsLedgerService } from '../../services/PointsLedgerService';
import type { GameId } from '../../models/IPointsLedger';
import {
  effectiveGame,
  effectiveListTitle,
  effectiveSettings,
  validatePairCount,
  validatePairs,
  validateWords,
  validateWordsPerRound,
  visibleGroups
} from './webPartSettings';

export interface IMiniGamesWebPartProps {
  game: string;
  listTitle: string;
  words: string;
  wordsPerRound: number | string;
  difficulty: string;
  pairs: string;
  pairCount: number | string;
}

export default class MiniGamesWebPart extends BaseClientSideWebPart<IMiniGamesWebPartProps> {
  private _service: PointsLedgerService | undefined;
  private _serviceListTitle: string = '';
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
    const listTitle = effectiveListTitle(this.properties.listTitle);

    // One service per list title, so a re-render does not reload the points.
    if (!this._service || listTitle !== this._serviceListTitle) {
      const user = this.context.pageContext.user;
      this._serviceListTitle = listTitle;
      this._service = new PointsLedgerService(listTitle, {
        email: user.email,
        loginName: user.loginName,
        displayName: user.displayName
      });
    }

    const element: React.ReactElement<IMiniGamesProps> = React.createElement(MiniGames, {
      service: this._service,
      game: effectiveGame(this.properties.game),
      settings: effectiveSettings(this.properties),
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

  protected onPropertyPaneFieldChanged(propertyPath: string, oldValue: unknown, newValue: unknown): void {
    super.onPropertyPaneFieldChanged(propertyPath, oldValue, newValue);
    // Show the new game's settings group.
    if (propertyPath === 'game' && oldValue !== newValue) {
      this.context.propertyPane.refresh();
    }
  }

  private _gameGroup(game: GameId): IPropertyPaneGroup {
    switch (game) {
      case 'TowerStack':
        return {
          groupName: strings.TowerStackGroupName,
          groupFields: [
            PropertyPaneDropdown('difficulty', {
              label: strings.DifficultyFieldLabel,
              options: [
                { key: 'Easy', text: strings.DifficultyEasy },
                { key: 'Normal', text: strings.DifficultyNormal },
                { key: 'Hard', text: strings.DifficultyHard }
              ]
            })
          ]
        };
      case 'AcronymMatch':
        return {
          groupName: strings.AcronymMatchGroupName,
          groupFields: [
            PropertyPaneTextField('pairs', {
              label: strings.PairsFieldLabel,
              description: strings.PairsFieldDescription,
              multiline: true,
              rows: 8,
              onGetErrorMessage: (value: string) => (validatePairs(value) ? strings.PairsInvalidMessage : '')
            }),
            PropertyPaneTextField('pairCount', {
              label: strings.PairCountFieldLabel,
              onGetErrorMessage: (value: string) => (validatePairCount(value) ? strings.PairCountInvalidMessage : '')
            })
          ]
        };
      default:
        return {
          groupName: strings.WordScrambleGroupName,
          groupFields: [
            PropertyPaneTextField('words', {
              label: strings.WordsFieldLabel,
              description: strings.WordsFieldDescription,
              multiline: true,
              rows: 8,
              onGetErrorMessage: (value: string) => (validateWords(value) ? strings.WordsInvalidMessage : '')
            }),
            PropertyPaneTextField('wordsPerRound', {
              label: strings.WordsPerRoundFieldLabel,
              onGetErrorMessage: (value: string) => (validateWordsPerRound(value) ? strings.WordsPerRoundInvalidMessage : '')
            })
          ]
        };
    }
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    const game = effectiveGame(this.properties.game);
    return {
      pages: [
        {
          header: { description: strings.PropertyPaneDescription },
          groups: [
            {
              groupName: strings.GeneralGroupName,
              groupFields: [
                PropertyPaneDropdown('game', {
                  label: strings.GameFieldLabel,
                  options: [
                    { key: 'WordScramble', text: strings.GameWordScramble },
                    { key: 'TowerStack', text: strings.GameTowerStack },
                    { key: 'AcronymMatch', text: strings.GameAcronymMatch }
                  ]
                }),
                PropertyPaneTextField('listTitle', {
                  label: strings.ListTitleFieldLabel,
                  description: strings.ListTitleFieldDescription
                })
              ]
            },
            ...visibleGroups(game).map((g) => this._gameGroup(g))
          ]
        }
      ]
    };
  }
}
