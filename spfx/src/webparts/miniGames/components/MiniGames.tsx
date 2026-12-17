import * as React from 'react';
import { MessageBar, MessageBarType, PartialTheme, Spinner, SpinnerSize, ThemeProvider, useTheme } from '@fluentui/react';
import * as strings from 'MiniGamesWebPartStrings';
import type { GameId, IGameResult, IPointsLedgerService, IPointsSummary, RecordOutcome } from '../../../models/IPointsLedger';
import type { Rng } from '../../../logic/wordScramble';
import type { IGameSettings } from '../webPartSettings';
import { buildPlay, localDateKey } from '../../../logic/pointsLedger';
import { ServiceError } from '../../../services/ServiceError';
import { PointsSummary } from './PointsSummary';
import { WordScramble } from './WordScramble';
import { FrameCanceller, FrameScheduler, TowerStack } from './TowerStack';
import type { TowerSceneLoader } from './towerStack/types';
import { AcronymMatch } from './AcronymMatch';
import { format } from './format';
import type { IGameResultPopupNotice } from './GameResultPopup';
import { GameIcon, themeVars } from './ui';
import AppearancePicker from './AppearancePicker';
import { appearanceStyle, loadGameAppearance, saveGameAppearance } from './themeCatalog';
import type { IGameAppearance } from './themeCatalog';
import styles from './MiniGames.module.scss';

export type { IGameSettings };

export interface IMiniGamesProps {
  service: IPointsLedgerService;
  game: GameId;
  settings: IGameSettings;
  theme?: PartialTheme;
  /** Injected in tests. */
  now?: () => Date;
  rng?: Rng;
  scheduleFrame?: FrameScheduler;
  cancelFrame?: FrameCanceller;
  loadTowerScene?: TowerSceneLoader;
  webglAvailable?: () => boolean;
}

type SummaryState = { kind: 'loading' } | { kind: 'ready'; summary: IPointsSummary } | { kind: 'error'; message: string };
type SaveState = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; outcome: RecordOutcome } | { kind: 'error'; message: string };

/** ListNotFound and AccessDenied carry their own message ("List <title> not found. Run the provisioning script."). */
const ownMessage = (error: unknown): string | undefined =>
  error instanceof ServiceError && (error.kind === 'ListNotFound' || error.kind === 'AccessDenied') ? error.message : undefined;

const savedText = (outcome: RecordOutcome): string => {
  if (outcome.outcome === 'practice') {
    return outcome.reason === 'raceLost' ? strings.PracticeRaceLost : strings.PracticeAlreadyAwarded;
  }
  if (outcome.points === 0) {
    return strings.EarnedZeroPoints;
  }
  return outcome.points === 1 ? strings.EarnedOnePoint : format(strings.EarnedPoints, outcome.points);
};

/**
 * Container (contracts/web-part.md): loads the user's points, shows the selected game, and records one ledger
 * row when a game ends. The game is always playable, even when the points cannot be loaded or saved (FR-014).
 */
/** The section root: sets the theme-based design tokens (inside the ThemeProvider, so the site theme applies). */
const Themed: React.FC<{ game: GameId; appearance: IGameAppearance; children: React.ReactNode }> = ({
  game,
  appearance,
  children
}) => {
  const theme = useTheme();
  return (
    <section
      className={`${styles.miniGames} ${game === 'TowerStack' ? styles.towerStackPage : styles.textGamePage} ${game === 'AcronymMatch' ? styles.acronymMatchPage : game === 'WordScramble' ? styles.wordScramblePage : ''}`}
      style={{ ...themeVars(theme, game), ...appearanceStyle(appearance) }}
    >
      {children}
    </section>
  );
};

const MiniGames: React.FC<IMiniGamesProps> = ({
  service,
  game,
  settings,
  theme,
  now = () => new Date(),
  rng = Math.random,
  scheduleFrame,
  cancelFrame,
  loadTowerScene,
  webglAvailable
}) => {
  const [summary, setSummary] = React.useState<SummaryState>({ kind: 'loading' });
  const [save, setSave] = React.useState<SaveState>({ kind: 'idle' });
  const [resultPopupOpen, setResultPopupOpen] = React.useState(false);
  const [appearanceState, setAppearanceState] = React.useState(loadGameAppearance);
  const [customizerOpen, setCustomizerOpen] = React.useState(false);
  const appearanceToggleRef = React.useRef<HTMLButtonElement>(null);
  const mounted = React.useRef(true);
  const nowMs = React.useCallback(() => now().getTime(), [now]);

  const onAppearanceChange = (appearance: IGameAppearance): void => {
    setAppearanceState({ appearance, unavailable: !saveGameAppearance(appearance) });
  };

  const closeCustomizer = (): void => {
    setCustomizerOpen(false);
    appearanceToggleRef.current?.focus();
  };

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadSummary = React.useCallback((): Promise<void> =>
    service.getSummary(localDateKey(now())).then(
      (result) => {
        if (mounted.current) {
          setSummary({ kind: 'ready', summary: result });
        }
      },
      (error: unknown) => {
        if (mounted.current) {
          setSummary({ kind: 'error', message: ownMessage(error) ?? strings.PointsNotLoaded });
        }
      }
    ), [service]);

  const loadTowerLeaderboard = React.useCallback(() => service.getTowerStackLeaderboard(), [service]);

  React.useEffect(() => {
    setSummary({ kind: 'loading' });
    loadSummary().catch(() => undefined);
  }, [loadSummary]);

  const onFinished = (result: IGameResult): void => {
    const play = buildPlay(result, localDateKey(now()));
    const knownAwarded = summary.kind === 'ready' && summary.summary.awardedToday;
    setSave({ kind: 'saving' });
    service.recordPlay(play, knownAwarded).then(
      (outcome) => {
        if (!mounted.current) {
          return;
        }
        setSave({ kind: 'saved', outcome });
        // Totals and the banner may have changed (an award, or another tab's award).
        loadSummary().catch(() => undefined);
      },
      (error: unknown) => {
        if (mounted.current) {
          setSave({ kind: 'error', message: `${strings.NotSaved} ${ownMessage(error) ?? strings.NotSavedTryLater}` });
        }
      }
    );
  };

  const onPlayAgain = (): void => setSave({ kind: 'idle' });

  const resultNotice =
    save.kind === 'saving'
      ? strings.Saving
      : save.kind === 'saved'
        ? savedText(save.outcome)
        : save.kind === 'error'
          ? save.message
          : undefined;
  const completionNotice: IGameResultPopupNotice =
    save.kind === 'saved'
      ? save.outcome.outcome === 'practice'
          ? {
              kind: 'practice',
              text: save.outcome.reason === 'raceLost' ? strings.PracticeRoundRaceLost : strings.PracticeRoundAlreadyEarned
            }
          : { kind: 'saved', text: format(strings.SavedWithDetails, savedText(save.outcome)) }
      : save.kind === 'error'
          ? { kind: 'error', text: save.message }
          : { kind: 'saving', text: strings.Saving };
  const gameProps = {
    now: nowMs,
    onFinished,
    onPlayAgain,
    resultNotice,
    completionNotice,
    onResultPopupOpenChange: setResultPopupOpen
  };
  const pointsSummary =
    summary.kind !== 'error' ? (
      <PointsSummary loading={summary.kind === 'loading'} summary={summary.kind === 'ready' ? summary.summary : undefined} />
    ) : undefined;
  const gameName = game === 'TowerStack' ? strings.GameTowerStack : game === 'AcronymMatch' ? strings.GameAcronymMatch : strings.GameWordScramble;
  const appearanceToggle = (
    <button
      ref={appearanceToggleRef}
      type="button"
      className={styles.customizerToggle}
      aria-expanded={customizerOpen}
      aria-controls="mini-games-appearance"
      onClick={() => setCustomizerOpen(true)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <path d="M10 2.2a7.8 7.8 0 1 0 0 15.6h1.1a2.1 2.1 0 0 0 1.4-3.7 1.3 1.3 0 0 1 .8-2.3h1.1A3.4 3.4 0 0 0 17.8 8C16.9 4.6 13.7 2.2 10 2.2Z" />
        <circle cx="6.3" cy="8" r="1" />
        <circle cx="9.8" cy="5.6" r="1" />
        <circle cx="13.4" cy="7.5" r="1" />
      </svg>
      {strings.AppearanceToggle}
    </button>
  );
  const towerPracticeNotice =
    game === 'TowerStack' && save.kind === 'saved' && save.outcome.outcome === 'practice' ? (
      <div className={styles.towerPracticeCard} role="status">
        {strings.AlreadyEarnedToday}
      </div>
    ) : undefined;
  const towerPointsFooter = game === 'TowerStack' && save.kind === 'saved' ? styles.towerPointsFooter : '';
  let gameElement: React.ReactElement;
  switch (game) {
    case 'TowerStack':
      gameElement = (
        <TowerStack
          {...gameProps}
          difficulty={settings.difficulty}
          scheduleFrame={scheduleFrame}
          cancelFrame={cancelFrame}
          loadScene={loadTowerScene}
          webglAvailable={webglAvailable}
          loadLeaderboard={loadTowerLeaderboard}
          sidebarContent={towerPracticeNotice}
        />
      );
      break;
    case 'AcronymMatch':
      gameElement = (
        <AcronymMatch
          {...gameProps}
          rng={rng}
          pairs={settings.pairs}
          pairCount={settings.pairCount}
          customizerControl={appearanceToggle}
          pointsSummary={pointsSummary}
        />
      );
      break;
    default:
      gameElement = (
        <WordScramble
          {...gameProps}
          rng={rng}
          words={settings.words}
          roundSize={settings.wordsPerRound}
          customizerControl={appearanceToggle}
          pointsSummary={pointsSummary}
        />
      );
  }

  const content = (
    <Themed game={game} appearance={appearanceState.appearance}>
      {game === 'TowerStack' && (
        <header className={styles.hero}>
          <div className={styles.heroTitle}>
            <span className={styles.gameBadge}>
              <GameIcon game={game} size={44} />
            </span>
            <div>
              <p className={styles.eyebrow}>{strings.MiniGamesTitle}</p>
              <h2 className={styles.gameName}>{gameName}</h2>
            </div>
          </div>
          <div className={styles.heroTools}>
            {pointsSummary}
            {appearanceToggle}
          </div>
        </header>
      )}
      {customizerOpen && (
        <div id="mini-games-appearance" className={styles.customizerArea}>
          <AppearancePicker
            appearance={appearanceState.appearance}
            onChange={onAppearanceChange}
            onClose={closeCustomizer}
            warning={
              appearanceState.unavailable ? (
                <MessageBar messageBarType={MessageBarType.warning}>{strings.AppearanceSaveFailed}</MessageBar>
              ) : undefined
            }
          />
        </div>
      )}
      {summary.kind === 'error' && <MessageBar messageBarType={MessageBarType.warning}>{summary.message}</MessageBar>}

      {/* Remount the game when the editor picks another one or changes its settings. */}
      <div key={`${game}|${JSON.stringify(settings)}`} className={styles.stage}>
        {gameElement}
      </div>

      {!resultPopupOpen && (
        <div className={`${styles.saveArea} ${towerPointsFooter}`} aria-live="polite">
          {save.kind === 'saving' && (
            <div className={styles.saving}>
              <Spinner size={SpinnerSize.small} label={strings.Saving} labelPosition="right" />
            </div>
          )}
          {save.kind === 'error' && <MessageBar messageBarType={MessageBarType.warning}>{save.message}</MessageBar>}
        </div>
      )}
    </Themed>
  );

  return theme ? <ThemeProvider theme={theme}>{content}</ThemeProvider> : content;
};

export default MiniGames;
