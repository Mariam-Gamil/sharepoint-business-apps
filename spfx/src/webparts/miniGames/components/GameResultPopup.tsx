import * as React from 'react';
import * as strings from 'MiniGamesWebPartStrings';
import { TrophyIcon } from './ui';
import styles from './MiniGames.module.scss';

export interface IGameResultPopupStat {
  label: string;
  value: React.ReactNode;
}

export interface IGameResultPopupProps {
  title: string;
  message: string;
  stats: IGameResultPopupStat[];
  notice?: string;
  onClose: () => void;
  onPlayAgain: () => void;
}

export const GameResultPopup: React.FC<IGameResultPopupProps> = ({
  title,
  message,
  stats,
  notice,
  onClose,
  onPlayAgain
}) => {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    event.stopPropagation();

    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }

    if ((event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') && event.repeat) {
      event.preventDefault();
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (!focusable?.length) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className={styles.gameResultOverlay}>
      <div
        ref={dialogRef}
        className={styles.gameResultDialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <button
          ref={closeButtonRef}
          type="button"
          className={styles.gameResultClose}
          aria-label={strings.ResultPopupClose}
          onClick={onClose}
        >
          ×
        </button>
        <div className={styles.gameResultTrophy} aria-hidden="true">
          <span className={`${styles.gameResultConfetti} ${styles.gameResultConfettiOne}`} />
          <span className={`${styles.gameResultConfetti} ${styles.gameResultConfettiTwo}`} />
          <span className={`${styles.gameResultConfetti} ${styles.gameResultConfettiThree}`} />
          <span className={`${styles.gameResultConfetti} ${styles.gameResultConfettiFour}`} />
          <TrophyIcon size={28} />
        </div>
        <h2 className={styles.gameResultTitle}>{title}</h2>
        <p className={styles.gameResultMessage} role="status">{message}</p>
        <div className={styles.gameResultStats}>
          {stats.map((stat) => (
            <div className={styles.gameResultStat} key={stat.label}>
              <span className={styles.gameResultStatLabel}>{stat.label}</span>
              <strong className={styles.gameResultStatValue}>{stat.value}</strong>
            </div>
          ))}
        </div>
        {notice && (
          <div className={styles.gameResultNotice} aria-live="polite">
            {notice}
          </div>
        )}
        <div className={styles.gameResultActions}>
          <button type="button" className={styles.gameResultPlayAgain} onClick={onPlayAgain}>
            {strings.PlayAgain}
          </button>
        </div>
      </div>
    </div>
  );
};

export default GameResultPopup;
