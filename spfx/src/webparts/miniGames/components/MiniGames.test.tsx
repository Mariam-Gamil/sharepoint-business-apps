import * as React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import MiniGames, { IGameSettings } from './MiniGames';
import { ServiceError } from '../../../services/ServiceError';
import type { IPointsLedgerService, IPointsSummary, RecordOutcome } from '../../../models/IPointsLedger';
import { frames, seq, solveRound } from './__tests__/helpers';
import { parsePairs } from '../../../logic/acronymMatch';
import { APPEARANCE_STORAGE_KEY } from './themeCatalog';

const WORDS = ['CAT', 'DOG', 'SUN', 'MAP'];
const SETTINGS: IGameSettings = {
  words: WORDS,
  wordsPerRound: 3,
  difficulty: 'Normal',
  pairs: parsePairs('HR | Human Resources\nIT | Information Technology'),
  pairCount: 2
};
const NOW = new Date(2026, 2, 14, 10, 0, 0);
const NOT_FOUND = new ServiceError('ListNotFound', 'Points Ledger', 'List Points Ledger not found. Run the provisioning script.', 404);

type FakeService = IPointsLedgerService & { getSummary: jest.Mock; recordPlay: jest.Mock };

const fakeService = (summary: IPointsSummary = { total: 12, today: 0, awardedToday: false }): FakeService => ({
  getSummary: jest.fn().mockResolvedValue(summary),
  getTowerStackLeaderboard: jest.fn().mockResolvedValue(undefined),
  recordPlay: jest.fn().mockResolvedValue({ outcome: 'awarded', points: 10 } as RecordOutcome)
});

const renderGames = (service: IPointsLedgerService, game: 'WordScramble' | 'TowerStack' = 'WordScramble'): ReturnType<typeof frames> => {
  const f = frames();
  render(
    <MiniGames
      service={service}
      game={game}
      settings={SETTINGS}
      now={() => NOW}
      rng={seq(0.3, 0.8, 0.1, 0.6, 0.9)}
      scheduleFrame={f.schedule}
      cancelFrame={f.cancel}
      loadTowerScene={() => Promise.resolve(() => ({ render: () => false, resize: jest.fn(), dispose: jest.fn() }))}
      webglAvailable={() => true}
    />
  );
  return f;
};

const skipAll = (): void => {
  for (let i = 0; i < SETTINGS.wordsPerRound; i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  }
};

describe('MiniGames: summary', () => {
  it('loads today’s summary with the local date and shows it', async () => {
    const service = fakeService();

    renderGames(service);

    expect(await screen.findByText('You can earn points today')).toBeInTheDocument();
    expect(service.getSummary).toHaveBeenCalledWith('2026-03-14');
    expect(screen.getByText('Total points').nextSibling).toHaveTextContent('12');
  });

  it('shows zeros for an empty history', async () => {
    renderGames(fakeService({ total: 0, today: 0, awardedToday: false }));

    expect(await screen.findByText('You can earn points today')).toBeInTheDocument();
    expect(screen.getByText('Total points').nextSibling).toHaveTextContent('0');
  });

  it('lets the user play while the points are still loading', () => {
    const service = fakeService();
    service.getSummary.mockReturnValue(new Promise(() => undefined));

    renderGames(service);

    expect(screen.getByText('Loading your points')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check' })).toBeInTheDocument();
  });

  it('shows the selected game', async () => {
    const service = fakeService();
    renderGames(service, 'TowerStack');

    expect(screen.getByRole('application', { name: /Tower Stack/ })).toBeInTheDocument();
    await screen.findByText('You can earn points today');
    expect(service.getTowerStackLeaderboard).toHaveBeenCalledTimes(1);
  });
});

describe('MiniGames: recording a game', () => {
  it('awards points for the first game of the day and refreshes the summary', async () => {
    const service = fakeService();
    service.getSummary
      .mockResolvedValueOnce({ total: 12, today: 0, awardedToday: false })
      .mockResolvedValueOnce({ total: 22, today: 10, awardedToday: true });
    renderGames(service);
    await screen.findByText('You can earn points today');

    solveRound(WORDS, 3);

    expect(await screen.findByText('Saved — You earned 10 points!')).toBeInTheDocument();
    expect(service.recordPlay).toHaveBeenCalledWith(
      {
        source: 'Mini Games',
        activity: 'Word Scramble',
        awardType: 'minigames',
        points: 10,
        localDate: '2026-03-14',
        details: { v: 1, game: 'WordScramble', rawScore: 3, durationMs: 0, wordsInRound: 3 }
      },
      false
    );
    expect(await screen.findByText('You already earned points today, so this game is practice')).toBeInTheDocument();
    expect(screen.getByText('Total points').nextSibling).toHaveTextContent('22');
    expect(service.getSummary).toHaveBeenCalledTimes(2);
  });

  it('shows the saving state while the row is written', async () => {
    const service = fakeService();
    service.recordPlay.mockReturnValue(new Promise(() => undefined));
    renderGames(service);
    await screen.findByText('You can earn points today');

    skipAll();

    expect(screen.getByText('Saving your result…')).toBeInTheDocument();
  });

  it('says 1 point in the singular', async () => {
    const service = fakeService();
    service.recordPlay.mockResolvedValue({ outcome: 'awarded', points: 1 });
    renderGames(service);
    await screen.findByText('You can earn points today');

    skipAll();

    expect(await screen.findByText('Saved — You earned 1 point!')).toBeInTheDocument();
  });

  it('explains a 0-point award', async () => {
    const service = fakeService();
    service.recordPlay.mockResolvedValue({ outcome: 'awarded', points: 0 });
    renderGames(service);
    await screen.findByText('You can earn points today');

    skipAll();

    expect(await screen.findByText(/You earned 0 points today/)).toBeInTheDocument();
  });

  it('passes knownAwarded and shows practice when today’s points are already earned', async () => {
    const service = fakeService({ total: 6, today: 6, awardedToday: true });
    service.recordPlay.mockResolvedValue({ outcome: 'practice', reason: 'alreadyAwarded' });
    renderGames(service);
    await screen.findByText('You already earned points today, so this game is practice');

    skipAll();

    expect(await screen.findByText('Practice round — points already earned today.')).toBeInTheDocument();
    expect(service.recordPlay.mock.calls[0][1]).toBe(true);
  });

  it('shows Tower Stack practice status in the sidebar and locked result popup', async () => {
    const service = fakeService({ total: 6, today: 6, awardedToday: true });
    service.recordPlay.mockResolvedValue({ outcome: 'practice', reason: 'alreadyAwarded' });
    renderGames(service, 'TowerStack');
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Drop' }));
    fireEvent.click(screen.getByRole('application', { name: /Tower Stack game area/ }));

    expect(
      await screen.findByText('You already earned points today, so this game is practice', {
        selector: 'div[class*="towerPracticeCard"]'
      })
    ).toBeInTheDocument();
    const dialog = await screen.findByRole('dialog', { name: 'Tower toppled!' });
    const pointsMessage = within(dialog).getByText('Practice round — points already earned today.');
    expect(pointsMessage).toBeInTheDocument();
    expect(pointsMessage.closest('[class*="towerPointsFooter"]')).toBeNull();
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Tower toppled!' })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Play again' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Drop' })).toBeInTheDocument();
    expect(screen.getByText('Height: 0')).toBeInTheDocument();
  });

  it('explains practice when another window earned today’s points first', async () => {
    const service = fakeService();
    service.recordPlay.mockResolvedValue({ outcome: 'practice', reason: 'raceLost' });
    renderGames(service);
    await screen.findByText('You can earn points today');

    skipAll();

    expect(await screen.findByText('Practice round — points were already earned in another window.')).toBeInTheDocument();
  });

  it('clears the result message on Play again', async () => {
    renderGames(fakeService());
    await screen.findByText('You can earn points today');
    skipAll();
    await screen.findByText('Saved — You earned 10 points!');

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));

    expect(screen.queryByText('Saved — You earned 10 points!')).toBeNull();
  });
});

describe('MiniGames: failures (US3)', () => {
  it('shows the missing-list message and keeps the game playable', async () => {
    const service = fakeService();
    service.getSummary.mockRejectedValue(NOT_FOUND);

    renderGames(service);

    expect(await screen.findByText('List Points Ledger not found. Run the provisioning script.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Skip' })).toBeEnabled();
    expect(Array.from(screen.getByRole('group', { name: /^Scrambled word:/ }).querySelectorAll<HTMLButtonElement>('[data-scramble-tile]'))
      .some((tile) => !tile.disabled)).toBe(true);
  });

  it('shows the access-denied message', async () => {
    const service = fakeService();
    service.getSummary.mockRejectedValue(new ServiceError('AccessDenied', 'Points Ledger', 'You do not have access to the list Points Ledger.', 403));

    renderGames(service);

    expect(await screen.findByText('You do not have access to the list Points Ledger.')).toBeInTheDocument();
  });

  it('shows a generic message for other read failures', async () => {
    const service = fakeService();
    service.getSummary.mockRejectedValue(new Error('network'));

    renderGames(service);

    expect(await screen.findByText('Your points could not be loaded. Try again later.')).toBeInTheDocument();
  });

  it('says the points were not saved, with the list message, and never shows success', async () => {
    const service = fakeService();
    service.recordPlay.mockRejectedValue(NOT_FOUND);
    renderGames(service);
    await screen.findByText('You can earn points today');

    skipAll();

    expect(
      await screen.findByText('Your points were not saved. List Points Ledger not found. Run the provisioning script.')
    ).toBeInTheDocument();
    expect(screen.queryByText(/You earned/)).toBeNull();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('You found 0 of 3 words.')).toBeInTheDocument();
    expect(screen.getAllByText('You found 0 of 3 words.')).toHaveLength(1);
  });

  it('suggests trying later for other save failures, and Play again still works', async () => {
    const service = fakeService();
    service.recordPlay.mockRejectedValue(new ServiceError('Unknown', 'Points Ledger', 'x'));
    renderGames(service);
    await screen.findByText('You can earn points today');
    skipAll();

    expect(await screen.findByText('Your points were not saved. Check your connection and try again later.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.queryByText(/Your points were not saved/)).toBeNull();
    expect(screen.getByLabelText('Word 1 of 3')).toBeInTheDocument();
  });

  it('still saves (and reports) a game when the summary failed', async () => {
    const service = fakeService();
    service.getSummary.mockRejectedValue(NOT_FOUND);
    service.recordPlay.mockRejectedValue(NOT_FOUND);
    renderGames(service);
    await screen.findByText('List Points Ledger not found. Run the provisioning script.');

    skipAll();

    await waitFor(() => expect(service.recordPlay).toHaveBeenCalledWith(expect.anything(), false));
    expect(await screen.findByText(/Your points were not saved/)).toBeInTheDocument();
  });
});

describe('MiniGames: appearance', () => {
  beforeEach(() => window.localStorage.clear());

  it('previews themes and backgrounds and saves the selected appearance without changing the game', async () => {
    renderGames(fakeService());
    const toggle = screen.getByRole('button', { name: 'Customize look' });
    fireEvent.click(toggle);

    const drawer = screen.getByRole('dialog', { name: 'Game appearance settings' });
    expect(within(drawer).getByRole('heading', { name: 'Customize look' })).toBeInTheDocument();
    expect(within(drawer).getByText('Changes show on the game right away.')).toBeInTheDocument();
    expect(screen.queryByText('Live preview')).toBeNull();
    expect(toggle).toHaveTextContent('Customize look');
    fireEvent.click(screen.getByRole('button', { name: 'Space' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nebula' }));

    const section = document.querySelector('section');
    expect(section?.style.getPropertyValue('--mg-primary')).toBe('#7668db');
    expect(screen.getByRole('button', { name: 'Space' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Nebula' })).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem(APPEARANCE_STORAGE_KEY)).toBe(
      JSON.stringify({ themeId: 'space', backgroundId: 'nebula' })
    );
    expect(screen.getByRole('button', { name: 'Check' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(toggle).toHaveFocus();
  });

  it('closes the drawer with Escape, close and Done, and contains its key events', () => {
    renderGames(fakeService());
    const toggle = screen.getByRole('button', { name: 'Customize look' });
    fireEvent.click(toggle);

    const close = screen.getByRole('button', { name: 'Close appearance settings' });
    expect(close).toHaveFocus();
    const keydown = jest.fn();
    document.addEventListener('keydown', keydown);
    fireEvent.keyDown(close, { key: ' ' });
    fireEvent.keyDown(close, { key: 'Enter' });
    document.removeEventListener('keydown', keydown);
    expect(keydown).not.toHaveBeenCalled();

    fireEvent.keyDown(close, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Game appearance settings' })).toBeNull();
    expect(toggle).toHaveFocus();

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('button', { name: 'Close appearance settings' }));
    expect(toggle).toHaveFocus();

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(toggle).toHaveFocus();
  });

  it('restores a saved appearance when the game loads', () => {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify({ themeId: 'nature', backgroundId: 'coast' }));
    renderGames(fakeService());

    expect(document.querySelector('section')?.style.getPropertyValue('--mg-primary')).toBe('#43885d');
  });
});
