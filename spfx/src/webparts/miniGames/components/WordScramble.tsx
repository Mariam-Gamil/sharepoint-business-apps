import * as React from 'react';
import { DefaultButton, PrimaryButton, TextField, useTheme } from '@fluentui/react';
import * as strings from 'MiniGamesWebPartStrings';
import type { IGameResult } from '../../../models/IPointsLedger';
import { IRoundState, newRound, Rng, RoundAction, roundReducer } from '../../../logic/wordScramble';
import { format } from './format';
import { answerFieldStyles, primaryButtonStyles, ResultCard, secondaryButtonStyles } from './ui';
import styles from './MiniGames.module.scss';

export interface IWordScrambleProps {
  words: string[];
  roundSize: number;
  rng: Rng;
  now: () => number;
  onFinished: (result: IGameResult) => void;
  onPlayAgain: () => void;
}

type Action = RoundAction | { type: 'reset'; round: IRoundState };

const reducer = (state: IRoundState, action: Action): IRoundState =>
  action.type === 'reset' ? action.round : roundReducer(state, action);

/** Word Scramble (FR-022): type each unscrambled word or skip it; the score is the number of correct words. */
export const WordScramble: React.FC<IWordScrambleProps> = ({ words, roundSize, rng, now, onFinished, onPlayAgain }) => {
  const [state, dispatch] = React.useReducer(reducer, undefined, () => newRound(words, roundSize, rng));
  const theme = useTheme();
  const [answer, setAnswer] = React.useState('');
  const [firstStart] = React.useState(now);
  const startedAt = React.useRef(firstStart);
  const reported = React.useRef(false);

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

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    dispatch({ type: 'answer', value: answer });
    setAnswer('');
  };

  const skip = (): void => {
    dispatch({ type: 'skip' });
    setAnswer('');
  };

  const playAgain = (): void => {
    reported.current = false;
    startedAt.current = now();
    dispatch({ type: 'reset', round: newRound(words, roundSize, rng) });
    setAnswer('');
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

  if (state.status === 'finished') {
    return (
      <div className={styles.game}>
        <p className={styles.feedback} aria-live="polite">{feedback}</p>
        <ResultCard value={state.correct} caption={strings.ResultWordsCaption}>
          <p className={styles.result} role="status">
            {format(strings.WordScrambleFinished, state.correct, state.words.length)}
          </p>
          <PrimaryButton text={strings.PlayAgain} onClick={playAgain} styles={primaryButtonStyles(theme)} />
        </ResultCard>
      </div>
    );
  }

  const scrambled = state.scrambled[state.index];
  return (
    <form className={styles.game} onSubmit={submit}>
      <p className={styles.instructions}>{strings.WordScrambleInstructions}</p>
      <div className={styles.hud}>
        <p className={styles.progress}>{format(strings.WordProgress, state.index + 1, state.words.length)}</p>
        <span className={styles.chip} aria-hidden="true">
          ✓ {state.correct}
        </span>
      </div>
      <div className={styles.progressTrack} aria-hidden="true">
        <div className={styles.progressFill} style={{ width: `${(state.index / state.words.length) * 100}%` }} />
      </div>
      <p
        key={state.index}
        className={styles.scrambled}
        aria-label={`${strings.ScrambledWordLabel}: ${scrambled.split('').join(' ')}`}
      >
        {scrambled.split('').map((letter, i) => (
          <span key={i} className={styles.tile} style={{ animationDelay: `${i * 40}ms` }}>
            {letter}
          </span>
        ))}
      </p>
      <div className={styles.answerRow}>
        <TextField
          label={strings.AnswerLabel}
          value={answer}
          autoComplete="off"
          spellCheck={false}
          onChange={(_e, value) => setAnswer(value ?? '')}
          styles={answerFieldStyles(theme)}
        />
        <div className={styles.actions}>
          <PrimaryButton type="submit" text={strings.Check} styles={primaryButtonStyles(theme)} />
          <DefaultButton text={strings.Skip} onClick={skip} styles={secondaryButtonStyles(theme)} />
        </div>
      </div>
      <p className={styles.feedback} aria-live="polite">{feedback}</p>
    </form>
  );
};
