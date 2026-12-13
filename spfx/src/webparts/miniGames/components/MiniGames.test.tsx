import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MiniGames, { IGameSettings } from './MiniGames';
import { ServiceError } from '../../../services/ServiceError';
import type { IPointsLedgerService, IPointsSummary, RecordOutcome } from '../../../models/IPointsLedger';
import { frames, seq, solveRound } from './__tests__/helpers';
import { parsePairs } from '../../../logic/acronymMatch';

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
    renderGames(fakeService(), 'TowerStack');

    expect(screen.getByRole('application', { name: /Tower Stack/ })).toBeInTheDocument();
    await screen.findByText('You can earn points today');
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

    expect(await screen.findByText('You earned 10 points!')).toBeInTheDocument();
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

    expect(await screen.findByText('You earned 1 point!')).toBeInTheDocument();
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

    expect(await screen.findByText("Practice game: no points. You already earned today's points.")).toBeInTheDocument();
    expect(service.recordPlay.mock.calls[0][1]).toBe(true);
  });

  it('explains practice when another window earned today’s points first', async () => {
    const service = fakeService();
    service.recordPlay.mockResolvedValue({ outcome: 'practice', reason: 'raceLost' });
    renderGames(service);
    await screen.findByText('You can earn points today');

    skipAll();

    expect(await screen.findByText(/already earned in another window/)).toBeInTheDocument();
  });

  it('clears the result message on Play again', async () => {
    renderGames(fakeService());
    await screen.findByText('You can earn points today');
    skipAll();
    await screen.findByText('You earned 10 points!');

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));

    expect(screen.queryByText('You earned 10 points!')).toBeNull();
  });
});

describe('MiniGames: failures (US3)', () => {
  it('shows the missing-list message and keeps the game playable', async () => {
    const service = fakeService();
    service.getSummary.mockRejectedValue(NOT_FOUND);

    renderGames(service);

    expect(await screen.findByText('List Points Ledger not found. Run the provisioning script.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check' })).toBeEnabled();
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
    expect(screen.getByText('You found 0 of 3 words.')).toBeInTheDocument();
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
    expect(screen.getByText('Word 1 of 3')).toBeInTheDocument();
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
