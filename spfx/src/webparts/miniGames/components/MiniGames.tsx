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
import { CoinIcon, GameIcon, themeVars } from './ui';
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
const Themed: React.FC<{ game: GameId; children: React.ReactNode }> = ({ game, children }) => {
  const theme = useTheme();
  return (
    <section className={styles.miniGames} style={themeVars(theme, game)}>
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
  const mounted = React.useRef(true);
  const nowMs = React.useCallback(() => now().getTime(), [now]);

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

  const gameProps = { now: nowMs, onFinished, onPlayAgain };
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
        />
      );
      break;
    case 'AcronymMatch':
      gameElement = <AcronymMatch {...gameProps} rng={rng} pairs={settings.pairs} pairCount={settings.pairCount} />;
      break;
    default:
      gameElement = <WordScramble {...gameProps} rng={rng} words={settings.words} roundSize={settings.wordsPerRound} />;
  }

  const gameName = game === 'TowerStack' ? strings.GameTowerStack : game === 'AcronymMatch' ? strings.GameAcronymMatch : strings.GameWordScramble;

  const content = (
    <Themed game={game}>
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
        {summary.kind !== 'error' && (
          <PointsSummary loading={summary.kind === 'loading'} summary={summary.kind === 'ready' ? summary.summary : undefined} />
        )}
      </header>
      {summary.kind === 'error' && <MessageBar messageBarType={MessageBarType.warning}>{summary.message}</MessageBar>}

      {/* Remount the game when the editor picks another one or changes its settings. */}
      <div key={`${game}|${JSON.stringify(settings)}`} className={styles.stage}>
        {gameElement}
      </div>

      <div className={styles.saveArea} aria-live="polite">
        {save.kind === 'saving' && (
          <div className={styles.saving}>
            <Spinner size={SpinnerSize.small} label={strings.Saving} labelPosition="right" />
          </div>
        )}
        {save.kind === 'saved' && (
          <div className={`${styles.toast} ${save.outcome.outcome === 'awarded' ? styles.toastAward : styles.toastPractice}`}>
            {save.outcome.outcome === 'awarded' && <CoinIcon size={34} className={styles.coin} />}
            <span>{savedText(save.outcome)}</span>
            {save.outcome.outcome === 'awarded' && save.outcome.points > 0 && (
              <span className={styles.toastPoints} aria-hidden="true">
                {format(strings.PointsGained, save.outcome.points)}
              </span>
            )}
          </div>
        )}
        {save.kind === 'error' && <MessageBar messageBarType={MessageBarType.warning}>{save.message}</MessageBar>}
      </div>
    </Themed>
  );

  return theme ? <ThemeProvider theme={theme}>{content}</ThemeProvider> : content;
};

export default MiniGames;
