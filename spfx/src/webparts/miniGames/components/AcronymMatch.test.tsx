import * as React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AcronymMatch, MISMATCH_DELAY_MS } from './AcronymMatch';
import { buildDeck, ICard, parsePairs } from '../../../logic/acronymMatch';
import { seq } from './__tests__/helpers';

const PAIRS = parsePairs('HR | Human Resources\nIT | Information Technology\nAPI | Application Programming Interface');
const RNG_VALUES = [0.4, 0.1, 0.8, 0.3, 0.6, 0.2, 0.9];

/** The deck the component deals: same pairs, count and rng sequence. */
const expectedDeck = (): ICard[] => buildDeck(PAIRS, 2, seq(...RNG_VALUES));

const setup = (): { onFinished: jest.Mock; onPlayAgain: jest.Mock } => {
  const onFinished = jest.fn();
  const onPlayAgain = jest.fn();
  let clock = 0;
  render(
    <AcronymMatch
      pairs={PAIRS}
      pairCount={2}
      rng={seq(...RNG_VALUES)}
      now={() => (clock += 2000)}
      onFinished={onFinished}
      onPlayAgain={onPlayAgain}
    />
  );
  return { onFinished, onPlayAgain };
};

const card = (position: number): HTMLElement =>
  screen.getByRole('button', { name: (name: string) => name.indexOf(`Card ${position},`) === 0 });

/** Positions (1-based) of the two cards of each pair, from the expected deck. */
const pairPositions = (): number[][] => {
  const byPair: Record<number, number[]> = {};
  expectedDeck().forEach((c, i) => {
    byPair[c.pairId] = (byPair[c.pairId] ?? []).concat(i + 1);
  });
  return Object.keys(byPair).map((k) => byPair[Number(k)]);
};

describe('AcronymMatch', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('deals face-down cards with position labels', () => {
    setup();

    expect(screen.getAllByRole('button', { name: /face down/ })).toHaveLength(4);
    expect(card(1)).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('Moves: 0')).toBeInTheDocument();
    expect(screen.getByLabelText('Pairs found: 0 of 2')).toBeInTheDocument();
  });

  it('shows the text of a flipped card', () => {
    setup();

    fireEvent.click(card(1));

    expect(card(1)).toHaveAccessibleName(`Card 1, ${expectedDeck()[0].text}`);
    expect(card(1)).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps a match face up and marks it matched', () => {
    setup();
    const [a, b] = pairPositions()[0];

    fireEvent.click(card(a));
    fireEvent.click(card(b));

    expect(card(a)).toHaveAccessibleName(/, matched$/);
    expect(card(b)).toHaveAccessibleName(/, matched$/);
    expect(screen.getByText('Match!')).toBeInTheDocument();
    expect(screen.getByLabelText('Moves: 1')).toBeInTheDocument();
    expect(screen.getByLabelText('Pairs found: 1 of 2')).toBeInTheDocument();
  });

  it('turns a mismatch back after the delay and ignores flips meanwhile', () => {
    setup();
    const [[a], [c, d]] = pairPositions();

    fireEvent.click(card(a));
    fireEvent.click(card(c));
    expect(screen.getByText('No match.')).toBeInTheDocument();

    fireEvent.click(card(d));
    expect(card(d)).toHaveAccessibleName(`Card ${d}, face down`);

    act(() => {
      jest.advanceTimersByTime(MISMATCH_DELAY_MS);
    });
    expect(card(a)).toHaveAccessibleName(`Card ${a}, face down`);
    expect(card(c)).toHaveAccessibleName(`Card ${c}, face down`);
  });

  it('moves focus between cards with the arrow keys', () => {
    setup();
    card(1).focus();

    fireEvent.keyDown(card(1), { key: 'ArrowRight' });
    expect(card(2)).toHaveFocus();

    fireEvent.keyDown(card(2), { key: 'ArrowLeft' });
    expect(card(1)).toHaveFocus();

    fireEvent.keyDown(card(1), { key: 'ArrowUp' });
    expect(card(1)).toHaveFocus();
  });

  it('reports the moves once when every pair is matched, then plays again', () => {
    const { onFinished, onPlayAgain } = setup();

    pairPositions().forEach(([a, b]) => {
      fireEvent.click(card(a));
      fireEvent.click(card(b));
    });

    const dialog = screen.getByRole('dialog', { name: 'You won!' });
    expect(within(dialog).getByText('All pairs found in 2 moves.')).toBeInTheDocument();
    expect(within(dialog).getByRole('region', { name: 'Matched pairs' })).toBeInTheDocument();
    const acronymCard = expectedDeck().find((item) => item.face === 'acronym');
    const meaningCard = expectedDeck().find((item) => item.pairId === acronymCard?.pairId && item.face === 'meaning');
    expect(acronymCard).toBeDefined();
    expect(meaningCard).toBeDefined();
    expect(within(dialog).getByText(acronymCard!.text)).toBeInTheDocument();
    expect(within(dialog).getByText(`— ${meaningCard!.text}`)).toBeInTheDocument();
    expect(dialog.querySelector('[data-mood="celebratory"]')).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith({ game: 'AcronymMatch', rawScore: 2, durationMs: 2000, details: { pairs: 2 } });

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('button', { name: /face down/ })).toHaveLength(4);
  });

  it('keeps the result popup locked until Play again is selected', () => {
    const { onPlayAgain } = setup();
    pairPositions().forEach(([a, b]) => {
      fireEvent.click(card(a));
      fireEvent.click(card(b));
    });

    const dialog = screen.getByRole('dialog', { name: 'You won!' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(dialog.parentElement as HTMLElement);

    expect(screen.getByRole('dialog', { name: 'You won!' })).toBeInTheDocument();
    expect(onPlayAgain).not.toHaveBeenCalled();
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Play again' }));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
