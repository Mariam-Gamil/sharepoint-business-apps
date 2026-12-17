import * as React from 'react';
import { DefaultButton, PrimaryButton, useTheme } from '@fluentui/react';
import type { IButton } from '@fluentui/react';
import * as strings from 'MiniGamesWebPartStrings';
import type { IGameResult } from '../../../models/IPointsLedger';
import { IRoundState, isCorrect, newRound, Rng, RoundAction, roundReducer } from '../../../logic/wordScramble';
import { format } from './format';
import GameResultPopup from './GameResultPopup';
import type { IGameResultPopupMood, IGameResultPopupNotice } from './GameResultPopup';
import { GameTimer, prefersReducedMotion, primaryButtonStyles, secondaryButtonStyles } from './ui';
import styles from './MiniGames.module.scss';

export interface IWordScrambleProps {
  words: string[];
  roundSize: number;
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

type Action = RoundAction | { type: 'reset'; round: IRoundState };

const reducer = (state: IRoundState, action: Action): IRoundState =>
  action.type === 'reset' ? action.round : roundReducer(state, action);

const emptySlots = (length: number): Array<number | undefined> => {
  const slots: Array<number | undefined> = [];
  for (let index = 0; index < length; index++) {
    slots.push(undefined);
  }
  return slots;
};

/** Word Scramble (FR-022): build each answer from letter tiles or skip it; the score is correct words. */
export const WordScramble: React.FC<IWordScrambleProps> = ({
  words,
  roundSize,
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
  const [state, dispatch] = React.useReducer(reducer, undefined, () => newRound(words, roundSize, rng));
  const theme = useTheme();
  const [slots, setSlots] = React.useState<Array<number | undefined>>([]);
  const [isShaking, setIsShaking] = React.useState(false);
  const [firstStart] = React.useState(now);
  const [timerStart, setTimerStart] = React.useState(() => Date.now());
  const startedAt = React.useRef(firstStart);
  const reported = React.useRef(false);
  const gameAreaRef = React.useRef<HTMLDivElement>(null);
  const tileButtonsRef = React.useRef<Array<HTMLButtonElement | null>>([]);
  const checkButtonRef = React.useRef<IButton | null>(null);
  const wasFinished = React.useRef(false);
  const recapOutcomes = React.useRef<Array<'solved' | 'skipped' | undefined>>([]);
  const currentWord = state.words[state.index] ?? '';
  const scrambled = state.scrambled[state.index] ?? '';
  const tileDensity = currentWord.length <= 5 ? 'short' : currentWord.length <= 8 ? 'medium' : 'long';
  const isComplete = slots.length === currentWord.length && slots.every((tileIndex) => tileIndex !== undefined);
  const selectedTileIndices = new Set(slots.filter((tileIndex): tileIndex is number => tileIndex !== undefined));

  React.useEffect(() => {
    if (state.status === 'finished' && !reported.current) {
      reported.current = true;
      onFinished({
        game: 'WordScramble',
        rawScore: state.correct,
        durationMs: now() - startedAt.current,
        details: { wordsInRound: state.words.length }
      });
    }
  }, [state.status]);

  React.useEffect(() => {
    onResultPopupOpenChange?.(state.status === 'finished');
  }, [state.status, onResultPopupOpenChange]);

  React.useEffect(() => {
    setSlots(emptySlots(currentWord.length));
    setIsShaking(false);
  }, [currentWord]);

  React.useEffect(() => {
    if (!isShaking) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setSlots(emptySlots(currentWord.length));
      setIsShaking(false);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [isShaking, currentWord]);

  React.useEffect(() => {
    if (wasFinished.current && state.status !== 'finished') {
      const firstTile = gameAreaRef.current?.querySelector<HTMLButtonElement>('button[data-scramble-tile]:not(:disabled)');
      (firstTile ?? gameAreaRef.current)?.focus();
    }
    wasFinished.current = state.status === 'finished';
  }, [state.status]);

  const submit = (): void => {
    if (!isComplete || isShaking) {
      return;
    }
    const value = slots.map((tileIndex) => tileIndex === undefined ? '' : scrambled.charAt(tileIndex)).join('');
    if (isCorrect(value, currentWord)) {
      recapOutcomes.current[state.index] = 'solved';
    }
    dispatch({ type: 'answer', value });
    if (isCorrect(value, currentWord) || prefersReducedMotion()) {
      setSlots(emptySlots(currentWord.length));
      setIsShaking(false);
    } else {
      setIsShaking(true);
    }
  };

  const focusTile = (tileIndex: number): void => {
    window.setTimeout(() => tileButtonsRef.current[tileIndex]?.focus(), 0);
  };

  const addTile = (tileIndex: number): void => {
    if (isShaking || selectedTileIndices.has(tileIndex)) {
      return;
    }
    const nextSlots = slots.slice();
    const emptySlotIndex = nextSlots.indexOf(undefined);
    if (emptySlotIndex < 0) {
      return;
    }
    nextSlots[emptySlotIndex] = tileIndex;
    setSlots(nextSlots);

    let nextTileIndex = -1;
    for (let index = 0; index < scrambled.length; index++) {
      if (nextSlots.indexOf(index) < 0) {
        nextTileIndex = index;
        break;
      }
    }
    if (nextTileIndex >= 0) {
      focusTile(nextTileIndex);
    } else {
      window.setTimeout(() => checkButtonRef.current?.focus(), 0);
    }
  };

  const removeSlot = (slotIndex: number): void => {
    const tileIndex = slots[slotIndex];
    if (isShaking || tileIndex === undefined) {
      return;
    }
    const nextSlots = slots.slice();
    nextSlots[slotIndex] = undefined;
    setSlots(nextSlots);
    focusTile(tileIndex);
  };

  const clearAnswer = (): void => {
    if (!isShaking) {
      setSlots(emptySlots(currentWord.length));
    }
  };

  const removeLastLetter = (): void => {
    if (isShaking) {
      return;
    }
    let lastFilledSlot = -1;
    slots.forEach((tileIndex, index) => {
      if (tileIndex !== undefined) {
        lastFilledSlot = index;
      }
    });
    if (lastFilledSlot < 0) {
      return;
    }
    const tileIndex = slots[lastFilledSlot];
    const nextSlots = slots.slice();
    nextSlots[lastFilledSlot] = undefined;
    setSlots(nextSlots);
    if (tileIndex !== undefined) {
      focusTile(tileIndex);
    }
  };

  const handleGameKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      removeLastLetter();
      return;
    }
    const action = (event.target as HTMLElement).closest('[data-scramble-action]')?.getAttribute('data-scramble-action');
    if (event.key === 'Enter' && isComplete && !isShaking && action !== 'skip' && action !== 'clear') {
      event.preventDefault();
      submit();
    }
  };

  const skip = (): void => {
    recapOutcomes.current[state.index] = 'skipped';
    dispatch({ type: 'skip' });
    setSlots(emptySlots(currentWord.length));
    setIsShaking(false);
  };

  const playAgain = (): void => {
    reported.current = false;
    recapOutcomes.current = [];
    const started = now();
    startedAt.current = started;
    setTimerStart(Date.now());
    dispatch({ type: 'reset', round: newRound(words, roundSize, rng) });
    setSlots([]);
    setIsShaking(false);
    onPlayAgain();
  };

  let feedback = '';
  if (state.last === 'correct') {
    feedback = strings.Correct;
  } else if (state.last === 'incorrect') {
    feedback = strings.Incorrect;
  } else if (state.last === 'skipped' && state.lastWord) {
    feedback = format(strings.Skipped, state.lastWord);
  }

  const timeLabel = strings.ElapsedTime.replace(/\s*\{0\}/, '').replace(/[:\s]+$/, '');
  const wordLabel = strings.WordProgress.replace(/\s*\{0\}\s*of\s*\{1\}/, '').replace(/[:\s]+$/, '');
  const correctLabel = strings.CorrectWordsScore.replace(/\s*\{0\}/, '').replace(/[:\s]+$/, '');
  const currentWordNumber = Math.min(state.index + 1, state.words.length);
  const resultMessage = format(strings.WordScrambleFinished, state.correct, state.words.length);
  const isPerfectRound = state.words.length > 0 && state.correct === state.words.length;
  const popupTitle = isPerfectRound
    ? strings.WordScramblePerfectTitle
    : state.correct === 0
      ? strings.WordScrambleEncouragingTitle
      : strings.ResultPopupWordTitle;
  const popupMood: IGameResultPopupMood = isPerfectRound
    ? 'celebratory'
    : state.correct === 0
      ? 'encouraging'
      : 'neutral';
  const recap = state.words.map((word, index) => {
    const solved = recapOutcomes.current[index] === 'solved';
    return {
      label: word,
      solved,
      status: solved ? strings.WordScrambleSolved : strings.WordScrambleSkipped
    };
  });
  const sidebar = (
    <aside className={styles.gameSidebar}>
      <div className={styles.sideStats}>
        <div className={styles.sideStat} aria-label={format(strings.ElapsedTime, '')}>
          <span className={styles.sideStatLabel}>{timeLabel}</span>
          <GameTimer startedAt={timerStart} running={state.status === 'playing'} />
        </div>
        <div className={styles.sideStat} aria-label={format(strings.WordProgress, currentWordNumber, state.words.length)}>
          <span className={styles.sideStatLabel}>{wordLabel}</span>
          <strong className={styles.sideStatValue}>{currentWordNumber} of {state.words.length}</strong>
        </div>
        <div className={styles.sideStat} aria-label={format(strings.CorrectWordsScore, state.correct)}>
          <span className={styles.sideStatLabel}>{correctLabel}</span>
          <strong className={styles.sideStatValue}>{state.correct}</strong>
        </div>
      </div>
      {pointsSummary}
      {customizerControl}
    </aside>
  );

  if (state.status === 'finished') {
    return (
      <div className={`${styles.gameLayout} ${styles.resultPopupHost}`}>
        <div ref={gameAreaRef} tabIndex={-1} className={`${styles.game} ${styles.gameArea}`}>
          <header className={styles.gameHeader}>
            <div className={styles.gameIdentity}>
              <p className={styles.eyebrow}>{strings.MiniGamesTitle}</p>
              <h2 className={styles.gameName}>{strings.GameWordScramble}</h2>
            </div>
          </header>
        </div>
        {sidebar}
        <GameResultPopup
          title={popupTitle}
          message={resultMessage}
          mood={popupMood}
          recap={recap}
          recapTitle={strings.WordScrambleRecap}
          notice={completionNotice?.text ?? resultNotice}
          noticeKind={completionNotice?.kind}
          requirePlayAgain
          stats={[
            { label: strings.ResultPopupCorrect, value: `${state.correct} of ${state.words.length}` },
            { label: strings.ResultPopupTime, value: <GameTimer startedAt={timerStart} running={false} /> },
            { label: strings.ResultPopupWords, value: state.words.length }
          ]}
          onPlayAgain={playAgain}
        />
      </div>
    );
  }

  return (
    <div className={`${styles.gameLayout} ${styles.resultPopupHost}`}>
      <div
        ref={gameAreaRef}
        tabIndex={-1}
        className={`${styles.game} ${styles.gameArea}`}
        onKeyDown={handleGameKeyDown}
      >
        <div className={styles.gameIntro}>
          <header className={styles.gameHeader}>
            <div className={styles.gameIdentity}>
              <p className={styles.eyebrow}>{strings.MiniGamesTitle}</p>
              <h2 className={styles.gameName}>{strings.GameWordScramble}</h2>
            </div>
          </header>
          <p className={styles.instructions}>{strings.WordScrambleInstructions}</p>
          <div className={styles.progressTrack} aria-hidden="true">
            <div className={styles.progressFill} style={{ width: `${(state.index / state.words.length) * 100}%` }} />
          </div>
        </div>
        <div className={styles.gamePlayArea}>
          <div
            key={state.index}
            className={`${styles.scrambled} ${scrambled.length > 8 ? styles.scrambledLong : ''}`}
            data-density={tileDensity}
            aria-label={`${strings.ScrambledWordLabel}: ${scrambled.split('').join(' ')}`}
            role="group"
          >
            {scrambled.split('').map((letter, i) => (
              <button
                key={i}
                ref={(element) => { tileButtonsRef.current[i] = element; }}
                type="button"
                data-scramble-tile="true"
                className={styles.tile}
                style={{ animationDelay: `${i * 40}ms` }}
                aria-label={format(strings.WordScrambleAddLetter, letter)}
                aria-pressed={selectedTileIndices.has(i)}
                disabled={selectedTileIndices.has(i) || isShaking}
                onClick={() => addTile(i)}
              >
                {letter}
              </button>
            ))}
          </div>
          <div className={styles.answerRow} data-density={tileDensity}>
            <div className={styles.answerLabel}>{strings.AnswerLabel}</div>
            <div className={`${styles.answerSlots} ${isShaking ? styles.shakeSlots : ''}`} role="group" aria-label={strings.AnswerLabel}>
              {slots.map((tileIndex, index) => (
                <button
                  key={index}
                  type="button"
                  className={`${styles.answerSlot} ${tileIndex === undefined ? styles.answerSlotEmpty : ''}`}
                  aria-label={tileIndex === undefined
                    ? format(strings.WordScrambleEmptySlot, index + 1)
                    : format(strings.WordScrambleFilledSlot, index + 1, scrambled.charAt(tileIndex))}
                  aria-pressed={tileIndex !== undefined}
                  disabled={isShaking}
                  onClick={() => removeSlot(index)}
                >
                  {tileIndex === undefined ? '' : scrambled.charAt(tileIndex)}
                </button>
              ))}
            </div>
            <div className={styles.actions}>
              <PrimaryButton
                type="button"
                data-scramble-action="check"
                componentRef={checkButtonRef}
                text={strings.Check}
                disabled={!isComplete || isShaking}
                onClick={submit}
                styles={primaryButtonStyles(theme)}
              />
              <DefaultButton
                type="button"
                data-scramble-action="skip"
                text={strings.Skip}
                onClick={skip}
                styles={secondaryButtonStyles(theme)}
              />
            </div>
            <DefaultButton
              type="button"
              data-scramble-action="clear"
              className={styles.clearAnswer}
              text={strings.WordScrambleClear}
              disabled={!slots.some((tileIndex) => tileIndex !== undefined) || isShaking}
              onClick={clearAnswer}
              styles={secondaryButtonStyles(theme)}
            />
          </div>
          <p className={styles.feedback} aria-live="polite">{feedback}</p>
        </div>
      </div>
      {sidebar}
    </div>
  );
};
