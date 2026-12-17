import * as React from 'react';
import * as strings from 'MiniGamesWebPartStrings';
import type { IGameResult } from '../../../models/IPointsLedger';
import { buildDeck, IMatchState, IPair, MatchAction, matchReducer, newMatch } from '../../../logic/acronymMatch';
import type { Rng } from '../../../logic/wordScramble';
import { format } from './format';
import GameResultPopup from './GameResultPopup';
import type { IGameResultPopupMood, IGameResultPopupNotice } from './GameResultPopup';
import { GameTimer } from './ui';
import styles from './MiniGames.module.scss';

export interface IAcronymMatchProps {
  pairs: IPair[];
  pairCount: number;
  rng: Rng;
  now: () => number;
  onFinished: (result: IGameResult) => void;
  onPlayAgain: () => void;
  customizerControl?: React.ReactNode;
  pointsSummary?: React.ReactNode;
  resultNotice?: string;
  completionNotice?: IGameResultPopupNotice;
  onResultPopupOpenChange?: (open: boolean) => void;
}

/** How long two cards that do not match stay face up. */
export const MISMATCH_DELAY_MS = 800;
/** Grid columns, also used for arrow-key movement. */
const COLUMNS = 4;

type Action = MatchAction | { type: 'reset'; state: IMatchState };

const reducer = (state: IMatchState, action: Action): IMatchState =>
  action.type === 'reset' ? action.state : matchReducer(state, action);

/** Acronym Match (FR-024): flip two cards at a time to match acronyms with meanings. Score = moves. */
export const AcronymMatch: React.FC<IAcronymMatchProps> = ({
  pairs,
  pairCount,
  rng,
  now,
  onFinished,
  onPlayAgain,
  customizerControl,
  pointsSummary,
  resultNotice,
  completionNotice,
  onResultPopupOpenChange
}) => {
  const deal = (): IMatchState => newMatch(buildDeck(pairs, pairCount, rng));
  const [state, dispatch] = React.useReducer(reducer, undefined, deal);
  const [firstStart] = React.useState(now);
  const [timerStart, setTimerStart] = React.useState(() => Date.now());
  const startedAt = React.useRef(firstStart);
  const reported = React.useRef(false);
  const buttons = React.useRef<Array<HTMLButtonElement | null>>([]);
  const wasFinished = React.useRef(false);

  React.useEffect(() => {
    if (state.status !== 'twoUp') {
      return undefined;
    }
    const timer = window.setTimeout(() => dispatch({ type: 'hideMismatch' }), MISMATCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [state.status, state.moves]);

  React.useEffect(() => {
    if (state.status === 'finished' && !reported.current) {
      reported.current = true;
      onFinished({
        game: 'AcronymMatch',
        rawScore: state.moves,
        durationMs: now() - startedAt.current,
        details: { pairs: state.cards.length / 2 }
      });
    }
  }, [state.status]);

  React.useEffect(() => {
    onResultPopupOpenChange?.(state.status === 'finished');
  }, [state.status, onResultPopupOpenChange]);

  React.useEffect(() => {
    if (wasFinished.current && state.status !== 'finished') {
      buttons.current[0]?.focus();
    }
    wasFinished.current = state.status === 'finished';
  }, [state.status]);

  const playAgain = (): void => {
    reported.current = false;
    const started = now();
    startedAt.current = started;
    setTimerStart(Date.now());
    dispatch({ type: 'reset', state: deal() });
    onPlayAgain();
  };

  const onKeyDown = (event: React.KeyboardEvent, index: number): void => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS };
    const delta = moves[event.key];
    if (delta === undefined) {
      return;
    }
    const target = index + delta;
    if (target >= 0 && target < state.cards.length) {
      event.preventDefault();
      buttons.current[target]?.focus();
    }
  };

  const pairsTotal = state.cards.length / 2;
  const pairsFound = state.cards.filter((card) => card.state === 'matched').length / 2;
  const allPairsMatched = pairsTotal > 0 && pairsFound === pairsTotal;
  const resultTitle = allPairsMatched ? strings.ResultPopupAcronymTitle : strings.AcronymRoundCompleteTitle;
  const resultMood: IGameResultPopupMood = allPairsMatched ? 'celebratory' : 'encouraging';
  const matchedPairs = state.cards
    .filter((card) => card.face === 'acronym' && card.state === 'matched')
    .map((card) => {
      const meaning = state.cards.filter((candidate) => candidate.pairId === card.pairId && candidate.face === 'meaning')[0];
      return {
        label: card.text,
        detail: meaning?.text,
        status: strings.AcronymMatched,
        solved: true
      };
    });
  const timeLabel = strings.ElapsedTime.replace(/\s*\{0\}/, '').replace(/[:\s]+$/, '');
  const movesLabel = strings.Moves.replace(/\s*\{0\}/, '').replace(/[:\s]+$/, '');
  const pairsLabel = strings.PairsFound.replace(/\s*\{0\}\s*of\s*\{1\}/, '').replace(/[:\s]+$/, '');
  let announcement = '';
  if (state.status === 'finished') {
    announcement = format(strings.AcronymFinished, state.moves);
  } else if (state.last === 'match') {
    announcement = strings.Match;
  } else if (state.last === 'noMatch') {
    announcement = strings.NoMatch;
  }

  return (
    <div className={`${styles.gameLayout} ${styles.resultPopupHost}`}>
      <div className={`${styles.game} ${styles.gameArea}`}>
        <header className={styles.gameHeader}>
          <div className={styles.gameIdentity}>
            <p className={styles.eyebrow}>{strings.MiniGamesTitle}</p>
            <h2 className={styles.gameName}>{strings.GameAcronymMatch}</h2>
          </div>
        </header>
        <p className={styles.instructions}>{strings.AcronymInstructions}</p>
        <div className={styles.progressTrack} aria-hidden="true">
          <div className={styles.progressFill} style={{ width: `${pairsTotal ? (pairsFound / pairsTotal) * 100 : 0}%` }} />
        </div>
        <div className={styles.cardGrid}>
          {state.cards.map((card, index) => {
            const position = index + 1;
            const label =
              card.state === 'down'
                ? format(strings.CardFaceDown, position)
                : format(card.state === 'matched' ? strings.CardMatched : strings.CardFaceUp, position, card.text);
            const faceUp = card.state !== 'down';
            return (
              <button
                key={card.id}
                ref={(el) => {
                  buttons.current[index] = el;
                }}
                type="button"
                className={styles.card}
                aria-label={label}
                aria-pressed={faceUp}
                onClick={() => dispatch({ type: 'flip', index })}
                onKeyDown={(event) => onKeyDown(event, index)}
              >
                <span className={`${styles.cardInner} ${faceUp ? styles.cardFlipped : ''}`} aria-hidden="true">
                  <span className={`${styles.cardFace} ${styles.cardBack}`}>?</span>
                  {/* The text is only in the page once the card is face up. */}
                  <span className={`${styles.cardFace} ${styles.cardFront} ${card.state === 'matched' ? styles.cardMatched : ''}`}>
                    {faceUp ? card.text : ''}
                  </span>
                </span>
                {card.state === 'matched' && (
                  <span className={styles.matchedMark} aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className={styles.feedback} aria-live="polite">
          {state.status === 'finished' ? '' : announcement}
        </p>
      </div>
      <aside className={styles.gameSidebar}>
        <div className={styles.sideStats}>
          <div className={styles.sideStat} aria-label={format(strings.ElapsedTime, '')}>
            <span className={styles.sideStatLabel}>{timeLabel}</span>
            <GameTimer startedAt={timerStart} running={state.status !== 'finished'} />
          </div>
          <div className={styles.sideStat} aria-label={format(strings.Moves, state.moves)}>
            <span className={styles.sideStatLabel}>{movesLabel}</span>
            <strong className={styles.sideStatValue}>{state.moves}</strong>
          </div>
          <div className={styles.sideStat} aria-label={format(strings.PairsFound, pairsFound, pairsTotal)}>
            <span className={styles.sideStatLabel}>{pairsLabel}</span>
            <strong className={styles.sideStatValue}>{pairsFound} of {pairsTotal}</strong>
          </div>
        </div>
        {pointsSummary}
        {customizerControl}
      </aside>
      {state.status === 'finished' && (
        <GameResultPopup
          title={resultTitle}
          message={announcement}
          mood={resultMood}
          recap={matchedPairs}
          recapTitle={strings.AcronymRecapTitle}
          notice={completionNotice?.text ?? resultNotice}
          noticeKind={completionNotice?.kind}
          requirePlayAgain
          stats={[
            { label: strings.ResultPopupMoves, value: state.moves },
            { label: strings.ResultPopupTime, value: <GameTimer startedAt={timerStart} running={false} /> },
            { label: strings.ResultPopupPairs, value: `${pairsFound} of ${pairsTotal}` }
          ]}
          onPlayAgain={playAgain}
        />
      )}
    </div>
  );
};
