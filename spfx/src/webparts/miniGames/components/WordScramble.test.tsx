import * as React from 'react';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { WordScramble } from './WordScramble';
import { answerFor, selectAnswer, seq } from './__tests__/helpers';

const WORDS = ['CAT', 'DOG', 'SUN', 'MAP'];

const setup = (
  roundSize = 2,
  words = WORDS,
  rng: () => number = seq(0.3, 0.8, 0.1, 0.6, 0.9)
): { onFinished: jest.Mock; onPlayAgain: jest.Mock } => {
  const onFinished = jest.fn();
  const onPlayAgain = jest.fn();
  let clock = 1000;
  render(
    <WordScramble
      words={words}
      roundSize={roundSize}
      rng={rng}
      now={() => (clock += 500)}
      onFinished={onFinished}
      onPlayAgain={onPlayAgain}
    />
  );
  return { onFinished, onPlayAgain };
};

const answer = (value: string): void => {
  selectAnswer(value);
  fireEvent.click(screen.getByRole('button', { name: 'Check' }));
};

const emptySlots = (): HTMLElement[] => screen.getAllByRole('button', { name: /^Slot \d+, empty$/ });

describe('WordScramble', () => {
  it.each([
    { words: ['CAT', 'DOG'], density: 'short' },
    { words: ['PLANET', 'GARDEN'], density: 'medium' },
    { words: ['ADVENTURE', 'LANDSCAPE'], density: 'long' }
  ])('matches tile and answer-slot sizing for $density words', ({ words, density }) => {
    setup(2, words);

    const tileGroup = screen.getByRole('group', { name: /^Scrambled word:/ });
    const answerGroup = screen.getByRole('group', { name: 'Your answer' });

    expect(tileGroup).toHaveAttribute('data-density', density);
    expect(answerGroup.parentElement).toHaveAttribute('data-density', density);
  });

  it('shows progress and letter tiles without a text input', () => {
    setup();

    expect(screen.getByLabelText('Word 1 of 2')).toBeInTheDocument();
    const tileGroup = screen.getByRole('group', { name: /^Scrambled word:/ });
    expect(WORDS).not.toContain(tileGroup.textContent);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(screen.getAllByRole('button', { name: /^Slot \d+, empty$/ }).length).toBeGreaterThan(0);
  });

  it('accepts a correct tile-built answer and resets the slots for the next word', () => {
    setup();

    answer(answerFor(WORDS));

    expect(screen.getByText('Correct!')).toBeInTheDocument();
    expect(screen.getByLabelText('Word 2 of 2')).toBeInTheDocument();
    expect(emptySlots()).toHaveLength(answerFor(WORDS).length);
  });

  it('shakes then clears all slots after a wrong answer', async () => {
    setup();
    const tileGroup = screen.getByRole('group', { name: /^Scrambled word:/ });
    const scrambled = tileGroup.textContent ?? '';

    selectAnswer(scrambled);
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));

    expect(screen.getByText('Not quite. Try again or skip.')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Your answer' })).toHaveClass(/shakeSlots/);
    await waitFor(() => expect(emptySlots()).toHaveLength(scrambled.length));
    expect(screen.getByLabelText('Word 1 of 2')).toBeInTheDocument();
  });

  it('checks a complete answer with Enter', () => {
    setup();

    selectAnswer(answerFor(WORDS));
    fireEvent.keyDown(screen.getByRole('button', { name: 'Check' }), { key: 'Enter', code: 'Enter' });

    expect(screen.getByLabelText('Word 2 of 2')).toBeInTheDocument();
    expect(screen.getByText('Correct!')).toBeInTheDocument();
  });

  it('returns a slot letter with a click, removes the last with Backspace, and clears all', () => {
    setup();
    const word = answerFor(WORDS);
    selectAnswer(word.slice(0, 2));
    const answerGroup = screen.getByRole('group', { name: 'Your answer' });

    fireEvent.click(within(answerGroup).getByRole('button', { name: /^Slot 1, letter/ }));
    expect(within(answerGroup).getByRole('button', { name: 'Slot 1, empty' })).toBeInTheDocument();
    expect(Array.from(screen.getByRole('group', { name: /^Scrambled word:/ })
      .querySelectorAll<HTMLButtonElement>('[data-scramble-tile]'))
      .some((tile) => !tile.disabled && tile.textContent === word.charAt(0))).toBe(true);

    fireEvent.keyDown(within(answerGroup).getByRole('button', { name: /^Slot 2, letter/ }), {
      key: 'Backspace',
      code: 'Backspace'
    });
    expect(within(answerGroup).getByRole('button', { name: 'Slot 2, empty' })).toBeInTheDocument();

    selectAnswer(word.slice(0, 2));
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(emptySlots()).toHaveLength(word.length);
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
  });

  it('uses separate tile indices for repeated letters', () => {
    const repeatedWords = ['FEEDBACK', 'CAT', 'DOG'];
    setup(2, repeatedWords, () => 0.9);
    const tileGroup = screen.getByRole('group', { name: /^Scrambled word:/ });
    const eTiles = Array.from(tileGroup.querySelectorAll<HTMLButtonElement>('[data-scramble-tile]'))
      .filter((tile) => tile.textContent === 'E');

    expect(eTiles).toHaveLength(2);
    answer('FEEDBACK');

    expect(screen.getByText('Correct!')).toBeInTheDocument();
  });

  it('ignores letter-key input and resets the current selection when skipped', () => {
    setup();
    const tileGroup = screen.getByRole('group', { name: /^Scrambled word:/ });
    const word = answerFor(WORDS);

    fireEvent.keyDown(tileGroup, { key: 'x', code: 'KeyX' });
    expect(emptySlots()).toHaveLength(word.length);

    selectAnswer(word.slice(0, 1));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

    expect(screen.getByText(/Skipped\. The word was/)).toBeInTheDocument();
    expect(screen.getByLabelText('Word 2 of 2')).toBeInTheDocument();
    expect(Array.from(screen.getByRole('group', { name: /^Scrambled word:/ })
      .querySelectorAll<HTMLButtonElement>('[data-scramble-tile]'))
      .every((tile) => !tile.disabled)).toBe(true);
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
    expect(screen.getByLabelText('Word 1 of 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(onFinished).toHaveBeenCalledTimes(2);
  });

  it('keeps the completion popup open until Play again starts a fresh round', () => {
    const { onPlayAgain } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

    const dialog = screen.getByRole('dialog', { name: 'Good try!' });
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(dialog.parentElement as HTMLElement);

    expect(screen.getByRole('dialog', { name: 'Good try!' })).toBeInTheDocument();
    expect(onPlayAgain).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Play again' }));

    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Word 1 of 2')).toBeInTheDocument();
  });

  it('shows a solved/skipped recap before the player restarts', () => {
    setup();

    answer(answerFor(WORDS));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

    const dialog = screen.getByRole('dialog', { name: 'Round complete!' });
    const recap = within(dialog).getByRole('region', { name: 'Word recap' });

    expect(within(recap).getAllByText('Solved')).toHaveLength(1);
    expect(within(recap).getAllByText('Skipped')).toHaveLength(1);
    const recapItems = within(recap).getAllByRole('listitem');
    const recapWords = recapItems.map((item) => item.firstElementChild?.textContent);
    expect(recapItems).toHaveLength(2);
    expect(recapWords.every((word) => typeof word === 'string' && WORDS.includes(word))).toBe(true);
    expect(new Set(recapWords).size).toBe(2);
  });

  it('uses a celebratory completion title for a perfect round', () => {
    setup();

    answer(answerFor(WORDS));
    answer(answerFor(WORDS));

    expect(screen.getByRole('dialog', { name: 'Brilliant round!' })).toBeInTheDocument();
  });
});
