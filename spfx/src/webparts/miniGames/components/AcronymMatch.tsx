import * as React from 'react';
import { PrimaryButton, useTheme } from '@fluentui/react';
import * as strings from 'MiniGamesWebPartStrings';
import type { IGameResult } from '../../../models/IPointsLedger';
import { buildDeck, IMatchState, IPair, MatchAction, matchReducer, newMatch } from '../../../logic/acronymMatch';
import type { Rng } from '../../../logic/wordScramble';
import { format } from './format';
import { primaryButtonStyles, ResultCard } from './ui';
import styles from './MiniGames.module.scss';

export interface IAcronymMatchProps {
  pairs: IPair[];
  pairCount: number;
  rng: Rng;
  now: () => number;
  onFinished: (result: IGameResult) => void;
  onPlayAgain: () => void;
}

/** How long two cards that do not match stay face up. */
export const MISMATCH_DELAY_MS = 800;
/** Grid columns, also used for arrow-key movement. */
const COLUMNS = 4;

type Action = MatchAction | { type: 'reset'; state: IMatchState };

const reducer = (state: IMatchState, action: Action): IMatchState =>
  action.type === 'reset' ? action.state : matchReducer(state, action);

/** Acronym Match (FR-024): flip two cards at a time to match acronyms with meanings. Score = moves. */
export const AcronymMatch: React.FC<IAcronymMatchProps> = ({ pairs, pairCount, rng, now, onFinished, onPlayAgain }) => {
  const theme = useTheme();
  const deal = (): IMatchState => newMatch(buildDeck(pairs, pairCount, rng));
  const [state, dispatch] = React.useReducer(reducer, undefined, deal);
  const [firstStart] = React.useState(now);
  const startedAt = React.useRef(firstStart);
  const reported = React.useRef(false);
  const buttons = React.useRef<Array<HTMLButtonElement | null>>([]);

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

  const playAgain = (): void => {
    reported.current = false;
    startedAt.current = now();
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
  let announcement = '';
  if (state.status === 'finished') {
    announcement = format(strings.AcronymFinished, state.moves);
  } else if (state.last === 'match') {
    announcement = strings.Match;
  } else if (state.last === 'noMatch') {
    announcement = strings.NoMatch;
  }

  return (
    <div className={styles.game}>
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
      <div className={styles.hud}>
        <p className={styles.chip}>
          {format(strings.Moves, state.moves)} · {format(strings.PairsFound, pairsFound, pairsTotal)}
        </p>
      </div>
      <p className={styles.feedback} aria-live="polite">{announcement}</p>
      {state.status === 'finished' && (
        <ResultCard value={state.moves} caption={strings.ResultMovesCaption}>
          <PrimaryButton text={strings.PlayAgain} onClick={playAgain} styles={primaryButtonStyles(theme)} />
        </ResultCard>
      )}
    </div>
  );
};
