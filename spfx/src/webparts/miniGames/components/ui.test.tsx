import * as React from 'react';
import { act, render, screen } from '@testing-library/react';
import { createTheme } from '@fluentui/react';
import { CoinIcon, CountUp, FlameIcon, GameIcon, primaryButtonStyles, ResultCard, themeVars, TrophyIcon } from './ui';

const vars = (style: React.CSSProperties): Record<string, string> => style as unknown as Record<string, string>;

describe('themeVars', () => {
  it('takes the colours from the site theme and the game accent', () => {
    const theme = createTheme({ palette: { themePrimary: '#123456' } });
    const v = vars(themeVars(theme, 'AcronymMatch'));
    expect(v['--mg-primary']).toBe('#123456');
    expect(v['--mg-game']).toBe('#7b61ff');
    expect(v['--mg-glass']).toContain('255,255,255,0.72');
  });

  it('uses a darker glass and shadow on inverted (dark) themes', () => {
    const v = vars(themeVars(createTheme({ isInverted: true }), 'TowerStack'));
    expect(v['--mg-glass']).toContain('0.08');
    expect(v['--mg-shadow']).toContain('0,0,0');
  });
});

describe('primaryButtonStyles', () => {
  it('uses the theme gradient and a pill shape', () => {
    const theme = createTheme({ palette: { themePrimary: '#123456' } });
    const root = primaryButtonStyles(theme).root as { background: string; borderRadius: number };
    expect(root.background).toContain('#123456');
    expect(root.borderRadius).toBe(999);
  });
});

describe('CountUp', () => {
  const setReducedMotion = (reduce: boolean): void => {
    window.matchMedia = jest.fn().mockReturnValue({ matches: reduce }) as unknown as typeof window.matchMedia;
  };

  afterEach(() => {
    delete (window as Partial<Window>).matchMedia;
    jest.useRealTimers();
  });

  it('shows the final value at once with reduced motion', () => {
    setReducedMotion(true);
    const { container } = render(<CountUp value={7} />);
    expect(container.textContent).toBe('7');
  });

  it('counts up to the value', () => {
    setReducedMotion(false);
    jest.useFakeTimers();
    const { container } = render(<CountUp value={9} durationMs={100} />);
    expect(container.textContent).toBe('0');
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(container.textContent).toBe('9');
  });

  it('is decorative (hidden from screen readers)', () => {
    setReducedMotion(true);
    const { container } = render(<CountUp value={3} />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('icons and result card', () => {
  it('renders decorative icons with unique gradient ids', () => {
    const { container } = render(
      <>
        <CoinIcon />
        <CoinIcon />
        <FlameIcon />
        <TrophyIcon />
        <GameIcon game="WordScramble" />
        <GameIcon game="TowerStack" />
        <GameIcon game="AcronymMatch" />
      </>
    );
    const svgs = container.querySelectorAll('svg');
    expect(svgs).toHaveLength(7);
    svgs.forEach((svg) => expect(svg).toHaveAttribute('aria-hidden', 'true'));
    const ids = Array.from(container.querySelectorAll('[id]')).map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('shows the score caption and its children', () => {
    window.matchMedia = jest.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    render(
      <ResultCard value={4} caption="moves">
        <p>All pairs found in 4 moves.</p>
      </ResultCard>
    );
    expect(screen.getByText('moves')).toBeInTheDocument();
    expect(screen.getByText('All pairs found in 4 moves.')).toBeInTheDocument();
    delete (window as Partial<Window>).matchMedia;
  });
});
