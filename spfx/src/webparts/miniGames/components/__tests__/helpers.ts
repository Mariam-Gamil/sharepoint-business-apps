import { fireEvent, screen } from '@testing-library/react';

/** Deterministic rng that cycles through the given values. Each call returns a fresh generator. */
export const seq = (...values: number[]): (() => number) => {
  let i = 0;
  return () => values[i++ % values.length];
};

const sorted = (word: string): string => word.split('').sort().join('');

/** Finds the word whose letters match the scrambled word shown on screen. */
export const answerFor = (words: string[]): string => {
  const shown = screen.getByLabelText(/^Scrambled word:/).textContent ?? '';
  const word = words.find((w) => sorted(w) === sorted(shown));
  if (!word) {
    throw new Error(`No word matches "${shown}"`);
  }
  return word;
};

/** Builds an answer by activating one available tile for each letter, including repeated letters. */
export const selectAnswer = (value: string): void => {
  const tileGroup = screen.getByLabelText(/^Scrambled word:/);
  const tiles = Array.from(tileGroup.querySelectorAll<HTMLButtonElement>('[data-scramble-tile]'));
  value.split('').forEach((letter) => {
    const tile = tiles.find((candidate) => !candidate.disabled && candidate.textContent === letter);
    if (!tile) {
      throw new Error(`No available tile for "${letter}"`);
    }
    fireEvent.click(tile);
  });
};

/** Answers every word of the current Word Scramble round correctly. */
export const solveRound = (words: string[], count: number): void => {
  for (let i = 0; i < count; i++) {
    selectAnswer(answerFor(words));
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
  }
};

/** Manual frame scheduler for Tower Stack tests. */
export const frames = (): {
  schedule: jest.Mock<number, [(t: number) => void]>;
  cancel: jest.Mock;
  run: (timestamp: number) => void;
} => {
  let pending: ((t: number) => void) | undefined;
  let handle = 0;
  const schedule = jest.fn((callback: (t: number) => void) => {
    pending = callback;
    return ++handle;
  });
  const cancel = jest.fn(() => {
    pending = undefined;
  });
  return {
    schedule,
    cancel,
    run: (timestamp: number) => {
      const callback = pending;
      pending = undefined;
      callback?.(timestamp);
    }
  };
};
