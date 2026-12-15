/**
 * Shared visual pieces for the Mini Games look (BlueCloud portal style): theme-aware design tokens,
 * 3D-style inline SVG icons, a count-up number and themed Fluent control styles. Decoration only:
 * no game rules or data here. Icons are aria-hidden; every status is also given in text.
 */
import * as React from 'react';
import { getId, IButtonStyles, IRawStyle, ITextFieldStyles, Theme } from '@fluentui/react';
import * as strings from 'MiniGamesWebPartStrings';
import type { GameId } from '../../../models/IPointsLedger';
import { format } from './format';
import styles from './MiniGames.module.scss';

/** BlueCloud yellow accent and navy text. */
export const ACCENT = '#f5c518';
export const ACCENT_DEEP = '#dba90c';
export const ACCENT_TEXT = '#0f2a5c';

/** Each game's own identity colour, used next to the site theme colours. */
const GAME_ACCENT: Record<GameId, string> = {
  WordScramble: '#6ea8fe',
  TowerStack: ACCENT,
  AcronymMatch: '#3b82f6'
};

/** CSS custom properties from the SharePoint theme, so the styles follow the site theme (and dark themes). */
export const themeVars = (theme: Theme, game: GameId): React.CSSProperties => {
  const p = theme.palette;
  const s = theme.semanticColors;
  const dark = !!theme.isInverted;
  return {
    '--mg-primary': p.themePrimary,
    '--mg-secondary': p.themeSecondary,
    '--mg-dark': p.themeDark,
    '--mg-darker': p.themeDarker,
    '--mg-light': p.themeLight,
    '--mg-lighter': p.themeLighter,
    '--mg-lighter-alt': p.themeLighterAlt,
    '--mg-surface': s.bodyBackground,
    '--mg-text': s.bodyText,
    '--mg-subtle': s.bodySubtext,
    '--mg-border': p.neutralLight,
    '--mg-glass': dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)',
    '--mg-shadow': dark ? 'rgba(0,0,0,0.45)' : 'rgba(16,42,94,0.14)',
    '--mg-accent': ACCENT,
    '--mg-accent-deep': ACCENT_DEEP,
    '--mg-accent-text': ACCENT_TEXT,
    '--mg-game': GAME_ACCENT[game],
    '--mg-success': dark ? '#6ccb5f' : '#107c10'
  } as React.CSSProperties;
};

/** Yellow BlueCloud action button with navy text. */
export const primaryButtonStyles = (_theme: Theme): IButtonStyles => {
  const base: IRawStyle = {
    height: 42,
    minWidth: 112,
    padding: '0 22px',
    border: 0,
    borderRadius: 12,
    fontWeight: 700,
    color: '#0f2a5c',
    background: '#f5c518',
    boxShadow: '0 6px 14px -6px rgba(11,31,69,0.5)',
    transition: 'transform 160ms ease, box-shadow 160ms ease, background 160ms ease'
  };
  return {
    root: base,
    rootHovered: { ...base, transform: 'translateY(-1px)', background: '#ffda45', boxShadow: '0 10px 22px -8px rgba(11,31,69,0.55)' },
    rootPressed: { ...base, transform: 'translateY(1px)', background: '#dba90c', boxShadow: '0 3px 8px -4px rgba(11,31,69,0.45)' },
    rootDisabled: { ...base, background: '#dbeafe', color: '#55739e', boxShadow: 'none' },
    label: { margin: 0 }
  };
};

/** Quiet pill button (Skip). */
export const secondaryButtonStyles = (_theme: Theme): IButtonStyles => {
  const base: IRawStyle = {
    height: 40,
    minWidth: 96,
    padding: '0 20px',
    borderRadius: 12,
    fontWeight: 600,
    border: '1px solid #6ea8fe',
    color: '#0f2a5c',
    background: '#fff',
    transition: 'transform 160ms ease, background 160ms ease'
  };
  return {
    root: base,
    rootHovered: { ...base, background: '#eaf2ff', transform: 'translateY(-1px)' },
    rootPressed: { ...base, background: '#dbeafe' }
  };
};

export const answerFieldStyles = (_theme: Theme): Partial<ITextFieldStyles> => ({
  fieldGroup: {
    height: 44,
    borderRadius: 12,
    borderColor: '#6ea8fe',
    background: '#fff',
    boxShadow: 'inset 0 1px 2px rgba(16,42,94,0.08)',
    selectors: { '::after': { borderRadius: 12 } }
  },
  field: { color: '#0f2a5c', fontSize: 16, fontWeight: 600, letterSpacing: '0.04em', padding: '0 14px' },
  subComponentStyles: { label: { root: { color: '#fff', fontWeight: 600 } } }
});

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shared elapsed-time display; it is informational and never affects scoring or game rules. */
export const GameTimer: React.FC<{ startedAt: number; running: boolean }> = ({ startedAt, running }) => {
  const [seconds, setSeconds] = React.useState(0);

  React.useEffect(() => {
    if (startedAt <= 0) {
      setSeconds(0);
      return undefined;
    }
    const update = (): void => setSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    update();
    if (!running) {
      return undefined;
    }
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, running]);

  const minuteValue = Math.floor(seconds / 60);
  const secondValue = seconds % 60;
  const minutes = minuteValue < 10 ? `0${minuteValue}` : String(minuteValue);
  const remainder = secondValue < 10 ? `0${secondValue}` : String(secondValue);
  const display = `${minutes}:${remainder}`;

  return (
    <span className={`${styles.chip} ${styles.timerChip}`} role="timer" aria-label={format(strings.ElapsedTime, display)}>
      <svg className={styles.timerIcon} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <circle cx="10" cy="10" r="7.5" />
        <path d="M10 5.5V10l3 1.8" />
      </svg>
      <span aria-hidden="true">{display}</span>
    </span>
  );
};

/** Counts up from 0 to the value (decorative; the real value is also given in text). */
export const CountUp: React.FC<{ value: number; durationMs?: number; className?: string }> = ({ value, durationMs = 700, className }) => {
  const [shown, setShown] = React.useState(() => (prefersReducedMotion() ? value : 0));
  React.useEffect(() => {
    if (prefersReducedMotion() || typeof window.requestAnimationFrame !== 'function' || value <= 0) {
      setShown(value);
      return undefined;
    }
    let frame = 0;
    let start: number | undefined;
    const tick = (t: number): void => {
      start = start ?? t;
      const k = Math.min(1, (t - start) / durationMs);
      setShown(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) {
        frame = window.requestAnimationFrame(tick);
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value, durationMs]);
  return (
    <span className={className} aria-hidden="true">
      {shown}
    </span>
  );
};

/** Unique ids for SVG gradients, so several web parts on one page don't clash. */
const useIds = (...names: string[]): Record<string, string> => {
  const [ids] = React.useState(() => {
    const out: Record<string, string> = {};
    names.forEach((n) => (out[n] = getId(`mg-${n}`)));
    return out;
  });
  return ids;
};

interface IIconProps {
  size?: number;
  className?: string;
}

/** 3D gold coin with a star. */
export const CoinIcon: React.FC<IIconProps> = ({ size = 32, className }) => {
  const id = useIds('face', 'rim');
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id.rim} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb300" />
          <stop offset="1" stopColor="#c77700" />
        </linearGradient>
        <radialGradient id={id.face} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff6c2" />
          <stop offset="0.45" stopColor="#ffd34d" />
          <stop offset="1" stopColor="#f0a400" />
        </radialGradient>
      </defs>
      <ellipse cx="24" cy="27" rx="19" ry="19" fill={`url(#${id.rim})`} />
      <circle cx="24" cy="23" r="19" fill={`url(#${id.face})`} />
      <circle cx="24" cy="23" r="14" fill="none" stroke="#e39a00" strokeWidth="2" opacity="0.7" />
      <path d="M24 13.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L24 28.3l-5.8 3 1.1-6.4-4.7-4.6 6.5-.9z" fill="#fff3c4" stroke="#e39a00" strokeWidth="1" />
      <ellipse cx="17" cy="13" rx="5" ry="2.2" fill="#fff" opacity="0.55" transform="rotate(-25 17 13)" />
    </svg>
  );
};

/** 3D flame for today's points. */
export const FlameIcon: React.FC<IIconProps> = ({ size = 32, className }) => {
  const id = useIds('outer', 'inner');
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id.outer} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb547" />
          <stop offset="1" stopColor="#ff5a36" />
        </linearGradient>
        <linearGradient id={id.inner} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff4b8" />
          <stop offset="1" stopColor="#ffc83d" />
        </linearGradient>
      </defs>
      <path d="M24 4c2 7 11 11 11 22a11 11 0 0 1-22 0c0-6 3-9 5-12 0 4 2 6 4 6-1-6 0-11 2-16z" fill={`url(#${id.outer})`} />
      <path d="M24 22c1 3 6 5 6 10a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 0-5 1-7z" fill={`url(#${id.inner})`} />
      <ellipse cx="18" cy="24" rx="2" ry="4" fill="#fff" opacity="0.35" />
    </svg>
  );
};

/** 3D trophy for the end of a game. */
export const TrophyIcon: React.FC<IIconProps> = ({ size = 56, className }) => {
  const id = useIds('cup', 'base');
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id.cup} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1a8" />
          <stop offset="0.5" stopColor="#ffc83d" />
          <stop offset="1" stopColor="#e08e00" />
        </linearGradient>
        <linearGradient id={id.base} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b6fd8" />
          <stop offset="1" stopColor="#173a8a" />
        </linearGradient>
      </defs>
      <path d="M14 12h-6c0 10 5 15 11 16M50 12h6c0 10-5 15-11 16" fill="none" stroke="#e7a100" strokeWidth="4" strokeLinecap="round" />
      <path d="M16 8h32v12c0 10-7 18-16 18S16 30 16 20z" fill={`url(#${id.cup})`} />
      <rect x="28" y="37" width="8" height="9" fill="#e7a100" />
      <rect x="18" y="45" width="28" height="11" rx="3" fill={`url(#${id.base})`} />
      <rect x="24" y="48" width="16" height="4" rx="2" fill="#ffc83d" opacity="0.9" />
      <path d="M22 12h5v14c-3-2-5-6-5-10z" fill="#fff" opacity="0.5" />
    </svg>
  );
};

/** The game's own 3D tile icon (letter tiles, stacked blocks, cards). */
export const GameIcon: React.FC<IIconProps & { game: GameId }> = ({ game, size = 44, className }) => {
  const id = useIds('a', 'b', 'c');
  const box = (x: number, y: number, w: number, h: number, fill: string, top: string): React.ReactNode => (
    <g>
      <rect x={x} y={y + 3} width={w} height={h} rx="4" fill="rgba(0,0,0,0.22)" />
      <rect x={x} y={y} width={w} height={h} rx="4" fill={fill} />
      <rect x={x + 2} y={y + 2} width={w - 4} height={Math.max(2, h / 3)} rx="3" fill={top} opacity="0.6" />
    </g>
  );
  let body: React.ReactNode;
  if (game === 'TowerStack') {
    body = (
      <>
        {box(10, 40, 44, 12, `url(#${id.a})`, '#fff')}
        {box(14, 27, 36, 12, `url(#${id.b})`, '#fff')}
        {box(20, 14, 24, 12, `url(#${id.c})`, '#fff')}
      </>
    );
  } else if (game === 'AcronymMatch') {
    body = (
      <>
        <g transform="rotate(-10 24 34)">{box(8, 14, 26, 36, `url(#${id.b})`, '#fff')}</g>
        <g transform="rotate(8 40 32)">{box(30, 12, 26, 36, `url(#${id.c})`, '#fff')}</g>
        <text x="43" y="36" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" transform="rotate(8 40 32)">
          ?
        </text>
      </>
    );
  } else {
    body = (
      <>
        {box(4, 22, 18, 20, `url(#${id.a})`, '#fff')}
        {box(23, 16, 18, 20, `url(#${id.b})`, '#fff')}
        {box(42, 24, 18, 20, `url(#${id.c})`, '#fff')}
        <text x="13" y="37" textAnchor="middle" fontSize="12" fontWeight="800" fill="#173a8a">W</text>
        <text x="32" y="31" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">O</text>
        <text x="51" y="39" textAnchor="middle" fontSize="12" fontWeight="800" fill="#173a8a">R</text>
      </>
    );
  }
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id.a} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe07a" />
          <stop offset="1" stopColor="#f5a300" />
        </linearGradient>
        <linearGradient id={id.b} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5aa9ff" />
          <stop offset="1" stopColor="#1f5fd6" />
        </linearGradient>
        <linearGradient id={id.c} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a993ff" />
          <stop offset="1" stopColor="#6246ea" />
        </linearGradient>
      </defs>
      {body}
    </svg>
  );
};

/** End-of-game card: trophy, animated score, the result text (kept as given) and the play-again action. */
export const ResultCard: React.FC<{ value: number; caption: string; children: React.ReactNode }> = ({ value, caption, children }) => (
  <div className={styles.resultCard}>
    <div className={styles.resultBurst} aria-hidden="true">
      <TrophyIcon size={64} />
    </div>
    <div className={styles.resultScore}>
      <CountUp value={value} className={styles.resultValue} />
      <span className={styles.resultCaption} aria-hidden="true">
        {caption}
      </span>
    </div>
    {children}
  </div>
);
