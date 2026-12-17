import * as React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { GameResultPopup } from './GameResultPopup';
import styles from './MiniGames.module.scss';

const setup = (requirePlayAgain = false): { onClose: jest.Mock; onPlayAgain: jest.Mock } => {
  const onClose = jest.fn();
  const onPlayAgain = jest.fn();
  render(
    <div className={styles.resultPopupHost}>
      <GameResultPopup
        title="Round complete!"
        message="You found 2 of 2 words."
        stats={[{ label: 'Correct', value: '2 of 2' }]}
        notice="You earned 1 point!"
        requirePlayAgain={requirePlayAgain}
        onClose={onClose}
        onPlayAgain={onPlayAgain}
      />
    </div>
  );
  return { onClose, onPlayAgain };
};

describe('GameResultPopup', () => {
  it('focuses the close control without scrolling the page', () => {
    const focus = jest.spyOn(HTMLElement.prototype, 'focus');
    setup();

    expect(focus).toHaveBeenCalledWith({ preventScroll: true });

    focus.mockRestore();
  });

  it('moves focus into the dialog and traps Tab at both ends', () => {
    setup();
    const dialog = screen.getByRole('dialog', { name: 'Round complete!' });
    const buttons = within(dialog).getAllByRole('button');

    expect(dialog.parentElement?.parentElement).toHaveClass(styles.resultPopupHost);
    expect(buttons[0]).toHaveFocus();
    fireEvent.keyDown(buttons[1], { key: 'Tab' });
    expect(buttons[0]).toHaveFocus();
    fireEvent.keyDown(buttons[0], { key: 'Tab', shiftKey: true });
    expect(buttons[1]).toHaveFocus();
  });

  it('closes on Escape or ×, while Play again keeps its separate callback', () => {
    const { onClose, onPlayAgain } = setup();
    const dialog = screen.getByRole('dialog');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close results' }));
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Play again' }));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    expect(within(dialog).getAllByRole('button')).toHaveLength(2);
  });

  it('ignores repeated Enter and Space so held game controls cannot activate popup actions', () => {
    const { onClose, onPlayAgain } = setup();
    const dialog = screen.getByRole('dialog');
    const playAgain = within(dialog).getByRole('button', { name: 'Play again' });
    const close = within(dialog).getByRole('button', { name: 'Close results' });

    fireEvent.keyDown(playAgain, { key: 'Enter', repeat: true });
    fireEvent.keyDown(close, { key: ' ', repeat: true });

    expect(onClose).not.toHaveBeenCalled();
    expect(onPlayAgain).not.toHaveBeenCalled();
  });

  it('can require Play again and ignores close attempts through Escape or the backdrop', () => {
    const { onClose, onPlayAgain } = setup(true);
    const dialog = screen.getByRole('dialog', { name: 'Round complete!' });
    const playAgain = within(dialog).getByRole('button', { name: 'Play again' });

    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
    expect(playAgain).toHaveFocus();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(dialog.parentElement as HTMLElement);

    expect(onClose).not.toHaveBeenCalled();
    expect(onPlayAgain).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Round complete!' })).toBeInTheDocument();

    fireEvent.click(playAgain);
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
  });
});
