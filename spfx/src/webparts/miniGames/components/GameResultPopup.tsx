import * as React from 'react';
import * as strings from 'MiniGamesWebPartStrings';
import { TrophyIcon } from './ui';
import styles from './MiniGames.module.scss';

export type IGameResultPopupMood = 'celebratory' | 'encouraging' | 'neutral';
export type IGameResultPopupNoticeKind = 'saving' | 'saved' | 'practice' | 'error';

export interface IGameResultPopupStat {
  label: string;
  value: React.ReactNode;
}

export interface IGameResultPopupRecapItem {
  label: string;
  detail?: string;
  status?: string;
  solved?: boolean;
}

export interface IGameResultPopupNotice {
  kind: IGameResultPopupNoticeKind;
  text: string;
}

export interface IGameResultPopupProps {
  title: string;
  message: string;
  stats: IGameResultPopupStat[];
  mood?: IGameResultPopupMood;
  recap?: IGameResultPopupRecapItem[];
  recapTitle?: string;
  hint?: string;
  notice?: string;
  noticeKind?: IGameResultPopupNoticeKind;
  requirePlayAgain?: boolean;
  onClose?: () => void;
  onPlayAgain: () => void;
}

export const GameResultPopup: React.FC<IGameResultPopupProps> = ({
  title,
  message,
  stats,
  mood = 'celebratory',
  recap,
  recapTitle,
  hint,
  notice,
  noticeKind,
  requirePlayAgain = false,
  onClose,
  onPlayAgain
}) => {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const playAgainButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    (requirePlayAgain || !onClose ? playAgainButtonRef.current : closeButtonRef.current)?.focus({ preventScroll: true });
  }, [requirePlayAgain, onClose]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    event.stopPropagation();

    if (event.key === 'Escape') {
      event.preventDefault();
      if (!requirePlayAgain) {
        onClose?.();
      }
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
        {!requirePlayAgain && onClose && (
          <button
            ref={closeButtonRef}
            type="button"
            className={styles.gameResultClose}
            aria-label={strings.ResultPopupClose}
            onClick={onClose}
          >
            ×
          </button>
        )}
        <div className={styles.gameResultTrophy} data-mood={mood} aria-hidden="true">
          {mood === 'celebratory' ? (
            <>
              <span className={`${styles.gameResultConfetti} ${styles.gameResultConfettiOne}`} />
              <span className={`${styles.gameResultConfetti} ${styles.gameResultConfettiTwo}`} />
              <span className={`${styles.gameResultConfetti} ${styles.gameResultConfettiThree}`} />
              <span className={`${styles.gameResultConfetti} ${styles.gameResultConfettiFour}`} />
              <TrophyIcon size={28} />
            </>
          ) : (
            <svg viewBox="0 0 48 48" focusable="false">
              <rect x="4" y="12" width="17" height="22" rx="4" fill="#f5c518" />
              <rect x="16" y="7" width="17" height="22" rx="4" fill="#6ea8fe" />
              <rect x="28" y="15" width="16" height="22" rx="4" fill="#dbeafe" />
              <path d="M11 23h3m8-6h3m8 8h3" stroke="#0f2a5c" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )}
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
        {hint && <p className={styles.gameResultHint}>{hint}</p>}
        {recap && recapTitle && (
          <section className={styles.gameResultRecap} aria-label={recapTitle}>
            <h3 className={styles.gameResultRecapTitle}>{recapTitle}</h3>
            <ul className={styles.gameResultRecapList} tabIndex={0}>
              {recap.map((item, index) => (
                <li className={styles.gameResultRecapItem} key={`${item.label}-${index}`}>
                  <span>
                    <strong>{item.label}</strong>
                    {item.detail && <span> — {item.detail}</span>}
                  </span>
                  {item.status && (
                    <span className={styles.gameResultRecapStatus} data-status={item.solved ? 'solved' : 'skipped'}>
                      {item.status}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {notice && (
          <div
            className={styles.gameResultNotice}
            data-state={noticeKind ?? 'default'}
            role="status"
            aria-live="polite"
          >
            <span className={styles.gameResultNoticeIcon} aria-hidden="true">
              {noticeKind === 'saved' || noticeKind === 'practice' ? '✓' : noticeKind === 'error' ? '!' : null}
            </span>
            {notice}
          </div>
        )}
        <div className={styles.gameResultActions}>
          <button
            ref={playAgainButtonRef}
            type="button"
            className={styles.gameResultPlayAgain}
            onClick={onPlayAgain}
          >
            {strings.PlayAgain}
          </button>
        </div>
      </div>
    </div>
  );
};

export default GameResultPopup;
