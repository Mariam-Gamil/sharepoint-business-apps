import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { WordScramble } from './WordScramble';
import { answerFor, seq } from './__tests__/helpers';

const WORDS = ['CAT', 'DOG', 'SUN', 'MAP'];

const setup = (roundSize = 2): { onFinished: jest.Mock; onPlayAgain: jest.Mock } => {
  const onFinished = jest.fn();
  const onPlayAgain = jest.fn();
  let clock = 1000;
  render(
    <WordScramble
      words={WORDS}
      roundSize={roundSize}
      rng={seq(0.3, 0.8, 0.1, 0.6, 0.9)}
      now={() => (clock += 500)}
      onFinished={onFinished}
      onPlayAgain={onPlayAgain}
    />
  );
  return { onFinished, onPlayAgain };
};

const answer = (value: string): void => {
  fireEvent.change(screen.getByLabelText('Your answer'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Check' }));
};

describe('WordScramble', () => {
  it('shows the progress and a scrambled word', () => {
    setup();

    expect(screen.getByText('Word 1 of 2')).toBeInTheDocument();
    const shown = screen.getByLabelText(/^Scrambled word:/).textContent ?? '';
    expect(WORDS).not.toContain(shown);
  });

  it('accepts a correct answer in any case and moves on', () => {
    setup();

    answer(answerFor(WORDS).toLowerCase());

    expect(screen.getByText('Correct!')).toBeInTheDocument();
    expect(screen.getByText('Word 2 of 2')).toBeInTheDocument();
    expect(screen.getByLabelText('Your answer')).toHaveValue('');
  });

  it('keeps the word after a wrong answer', () => {
    setup();

    answer('wrong');

    expect(screen.getByText('Not quite. Try again or skip.')).toBeInTheDocument();
    expect(screen.getByText('Word 1 of 2')).toBeInTheDocument();
  });

  it('submits with Enter', () => {
    setup();

    const input = screen.getByLabelText('Your answer');
    fireEvent.change(input, { target: { value: answerFor(WORDS) } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);

    expect(screen.getByText('Word 2 of 2')).toBeInTheDocument();
  });

  it('skips and shows the skipped word', () => {
    setup();
    const word = answerFor(WORDS);

    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

    expect(screen.getByText(`Skipped. The word was ${word}.`)).toBeInTheDocument();
  });

  it('reports the result once at the end of the round', () => {
    const { onFinished } = setup();

    answer(answerFor(WORDS));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

    expect(screen.getByRole('status')).toHaveTextContent('You found 1 of 2 words.');
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith({
      game: 'WordScramble',
      rawScore: 1,
      durationMs: expect.any(Number),
      details: { wordsInRound: 2 }
    });
    expect(onFinished.mock.calls[0][0].durationMs).toBeGreaterThan(0);
  });

  it('starts a new round with Play again', () => {
    const { onFinished, onPlayAgain } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));

    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Word 1 of 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onFinished).toHaveBeenCalledTimes(2);
  });
});
