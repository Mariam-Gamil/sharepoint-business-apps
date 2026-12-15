import type { CSSProperties } from 'react';
import * as strings from 'MiniGamesWebPartStrings';

export type GameThemeId = 'portal' | 'space' | 'neon' | 'nature' | 'sunset' | 'arcade';

export interface IGameAppearance {
  themeId: GameThemeId;
  backgroundId: string;
}

export interface IGameBackground {
  id: string;
  name: string;
  scene: string;
  towerScene?: string;
}

export interface IGameTheme {
  id: GameThemeId;
  name: string;
  description: string;
  sample: string;
  colors?: {
    primary: string;
    secondary: string;
    dark: string;
    darker: string;
    light: string;
    lighter: string;
    lighterAlt: string;
  };
  backgrounds: IGameBackground[];
}

interface IAppearanceStyle extends CSSProperties {
  '--mg-scene': string;
  '--mg-tower-scene': string;
  '--mg-primary'?: string;
  '--mg-secondary'?: string;
  '--mg-dark'?: string;
  '--mg-darker'?: string;
  '--mg-light'?: string;
  '--mg-lighter'?: string;
  '--mg-lighter-alt'?: string;
}

export const DEFAULT_APPEARANCE: IGameAppearance = { themeId: 'portal', backgroundId: 'cloudline' };
export const APPEARANCE_STORAGE_KEY = 'employee-mini-games-appearance-v1';

export const GAME_THEMES: IGameTheme[] = [
  {
    id: 'portal',
    name: strings.ThemeBlueCloud,
    description: strings.ThemeBlueCloudDescription,
    sample: 'linear-gradient(135deg, #2563c4, #0f2a5c)',
    backgrounds: [
      {
        id: 'cloudline',
        name: strings.BackgroundCloudline,
        scene: 'linear-gradient(180deg, #2563c4 0%, #0f2a5c 100%)',
        towerScene: 'linear-gradient(180deg, #0f2a5c 0%, #2563c4 55%, #6ea8fe 100%)'
      },
      {
        id: 'blue-hour',
        name: strings.BackgroundBlueHour,
        scene: 'radial-gradient(ellipse at 12% 90%, #6ea8fe 0, transparent 38%), linear-gradient(135deg, #2563c4 0%, #0f2a5c 100%)',
        towerScene: 'linear-gradient(180deg, #0b1f45 0%, #2563c4 55%, #6ea8fe 100%)'
      },
      {
        id: 'soft-horizon',
        name: strings.BackgroundSoftHorizon,
        scene: 'radial-gradient(ellipse at 90% 85%, #fdf0b8 0, transparent 34%), linear-gradient(135deg, #2563c4 0%, #0f2a5c 100%)',
        towerScene: 'linear-gradient(180deg, #0f2a5c 0%, #2563c4 55%, #6ea8fe 100%)'
      }
    ]
  },
  {
    id: 'space',
    name: strings.ThemeSpace,
    description: strings.ThemeSpaceDescription,
    sample: 'linear-gradient(135deg, #171638, #6960bd)',
    colors: { primary: '#7668db', secondary: '#9386ef', dark: '#4c438f', darker: '#29234d', light: '#d7d2f3', lighter: '#ece9fa', lighterAlt: '#f8f7ff' },
    backgrounds: [
      { id: 'deep-orbit', name: strings.BackgroundDeepOrbit, scene: 'radial-gradient(ellipse at 76% 18%, rgba(119, 105, 219, .28) 0, transparent 35%), radial-gradient(ellipse at 12% 90%, rgba(58, 91, 174, .18) 0, transparent 36%), linear-gradient(135deg, #171638 0%, #25244d 52%, #171a39 100%)' },
      { id: 'nebula', name: strings.BackgroundNebula, scene: 'radial-gradient(ellipse at 78% 24%, rgba(190, 83, 190, .32) 0, transparent 38%), radial-gradient(ellipse at 14% 82%, rgba(73, 101, 209, .3) 0, transparent 36%), linear-gradient(135deg, #24183e 0%, #30214f 52%, #1c2346 100%)' },
      { id: 'lunar', name: strings.BackgroundLunar, scene: 'radial-gradient(ellipse at 74% 14%, rgba(211, 221, 255, .44) 0, transparent 25%), radial-gradient(ellipse at 16% 86%, rgba(86, 107, 164, .22) 0, transparent 38%), linear-gradient(135deg, #202839 0%, #313b4c 52%, #1d2739 100%)' }
    ]
  },
  {
    id: 'neon',
    name: strings.ThemeNeon,
    description: strings.ThemeNeonDescription,
    sample: 'linear-gradient(135deg, #082f48, #14c8c0)',
    colors: { primary: '#008e91', secondary: '#00b3ac', dark: '#006c70', darker: '#00464b', light: '#c7eeee', lighter: '#e3f6f5', lighterAlt: '#f4fcfb' },
    backgrounds: [
      { id: 'night-grid', name: strings.BackgroundNightGrid, scene: 'radial-gradient(ellipse at 78% 18%, rgba(15, 215, 205, .2) 0, transparent 32%), linear-gradient(135deg, #092b42 0%, #103c56 52%, #102d47 100%)' },
      { id: 'laser', name: strings.BackgroundLaser, scene: 'radial-gradient(ellipse at 15% 18%, rgba(255, 75, 181, .28) 0, transparent 34%), radial-gradient(ellipse at 84% 82%, rgba(15, 215, 205, .22) 0, transparent 35%), linear-gradient(135deg, #261d43 0%, #303051 52%, #142e4a 100%)' },
      { id: 'circuit', name: strings.BackgroundCircuit, scene: 'radial-gradient(ellipse at 80% 8%, rgba(90, 255, 160, .2) 0, transparent 30%), linear-gradient(135deg, #073b3e 0%, #15514e 52%, #0c3944 100%)' }
    ]
  },
  {
    id: 'nature',
    name: strings.ThemeNature,
    description: strings.ThemeNatureDescription,
    sample: 'linear-gradient(135deg, #245744, #88b99a)',
    colors: { primary: '#43885d', secondary: '#68a67a', dark: '#316b49', darker: '#214831', light: '#cee5d4', lighter: '#e5f1e8', lighterAlt: '#f5faf6' },
    backgrounds: [
      { id: 'canopy', name: strings.BackgroundCanopy, scene: 'radial-gradient(ellipse at 80% 12%, rgba(172, 210, 156, .3) 0, transparent 34%), linear-gradient(135deg, #203e36 0%, #31594a 52%, #203e39 100%)' },
      { id: 'meadow', name: strings.BackgroundMeadow, scene: 'radial-gradient(ellipse at 14% 18%, rgba(219, 224, 159, .25) 0, transparent 34%), radial-gradient(ellipse at 90% 84%, rgba(110, 169, 125, .24) 0, transparent 35%), linear-gradient(135deg, #345346 0%, #536e54 52%, #314d45 100%)' },
      { id: 'coast', name: strings.BackgroundCoast, scene: 'radial-gradient(ellipse at 82% 12%, rgba(163, 219, 220, .35) 0, transparent 34%), linear-gradient(135deg, #214753 0%, #32636a 52%, #244b56 100%)' }
    ]
  },
  {
    id: 'sunset',
    name: strings.ThemeSunset,
    description: strings.ThemeSunsetDescription,
    sample: 'linear-gradient(135deg, #693f54, #f39b66)',
    colors: { primary: '#cf654f', secondary: '#ed8062', dark: '#a94b43', darker: '#71352f', light: '#f4d0c4', lighter: '#fae8df', lighterAlt: '#fff8f4' },
    backgrounds: [
      { id: 'dusk', name: strings.BackgroundDusk, scene: 'radial-gradient(ellipse at 82% 18%, rgba(247, 171, 106, .34) 0, transparent 34%), linear-gradient(135deg, #49384f 0%, #765164 52%, #a96462 100%)' },
      { id: 'golden-hour', name: strings.BackgroundGoldenHour, scene: 'radial-gradient(ellipse at 78% 14%, rgba(255, 204, 128, .4) 0, transparent 32%), linear-gradient(135deg, #744858 0%, #a15e63 52%, #c77b63 100%)' },
      { id: 'afterglow', name: strings.BackgroundAfterglow, scene: 'radial-gradient(ellipse at 12% 82%, rgba(225, 133, 157, .3) 0, transparent 38%), linear-gradient(135deg, #382f55 0%, #6f4a71 52%, #a65c68 100%)' }
    ]
  },
  {
    id: 'arcade',
    name: strings.ThemeArcade,
    description: strings.ThemeArcadeDescription,
    sample: 'linear-gradient(135deg, #30164f, #bc57d5)',
    colors: { primary: '#a34bc4', secondary: '#c45bd8', dark: '#7c369a', darker: '#502667', light: '#e8d0f0', lighter: '#f3e7f7', lighterAlt: '#fcf7fd' },
    backgrounds: [
      { id: 'cabinet', name: strings.BackgroundCabinet, scene: 'radial-gradient(ellipse at 80% 16%, rgba(191, 83, 217, .34) 0, transparent 34%), linear-gradient(135deg, #27173f 0%, #432456 52%, #252047 100%)' },
      { id: 'pixel-grid', name: strings.BackgroundPixelGrid, scene: 'radial-gradient(ellipse at 14% 86%, rgba(43, 210, 210, .24) 0, transparent 34%), linear-gradient(135deg, #182f4b 0%, #314064 52%, #322044 100%)' },
      { id: 'synthwave', name: strings.BackgroundSynthwave, scene: 'radial-gradient(ellipse at 76% 12%, rgba(255, 108, 169, .32) 0, transparent 32%), linear-gradient(135deg, #38204d 0%, #5b2e68 52%, #42244b 100%)' }
    ]
  }
];

export const findTheme = (themeId: GameThemeId): IGameTheme =>
  GAME_THEMES.filter((theme) => theme.id === themeId)[0] ?? GAME_THEMES[0];

export const resolveAppearance = (appearance: IGameAppearance): { theme: IGameTheme; background: IGameBackground } => {
  const theme = findTheme(appearance.themeId);
  const background = theme.backgrounds.filter((option) => option.id === appearance.backgroundId)[0] ?? theme.backgrounds[0];
  return { theme, background };
};

export const isGameAppearance = (value: unknown): value is IGameAppearance => {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as { themeId?: unknown; backgroundId?: unknown };
  if (typeof candidate.themeId !== 'string' || typeof candidate.backgroundId !== 'string') {
    return false;
  }
  const theme = GAME_THEMES.filter((option) => option.id === candidate.themeId)[0];
  return !!theme && theme.backgrounds.some((option) => option.id === candidate.backgroundId);
};

export const loadGameAppearance = (): { appearance: IGameAppearance; unavailable: boolean } => {
  let stored: string | null;
  try {
    if (typeof window === 'undefined') {
      return { appearance: DEFAULT_APPEARANCE, unavailable: false };
    }
    stored = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
  } catch {
    return { appearance: DEFAULT_APPEARANCE, unavailable: true };
  }
  if (!stored) {
    return { appearance: DEFAULT_APPEARANCE, unavailable: false };
  }
  try {
    const value: unknown = JSON.parse(stored);
    return isGameAppearance(value)
      ? { appearance: value, unavailable: false }
      : { appearance: DEFAULT_APPEARANCE, unavailable: false };
  } catch {
    return { appearance: DEFAULT_APPEARANCE, unavailable: false };
  }
};

export const saveGameAppearance = (appearance: IGameAppearance): boolean => {
  try {
    if (typeof window === 'undefined') {
      return false;
    }
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
    return true;
  } catch {
    return false;
  }
};

export const appearanceStyle = (appearance: IGameAppearance): CSSProperties => {
  const { theme, background } = resolveAppearance(appearance);
  const style: IAppearanceStyle = { '--mg-scene': background.scene, '--mg-tower-scene': background.towerScene ?? background.scene };
  if (theme.colors) {
    style['--mg-primary'] = theme.colors.primary;
    style['--mg-secondary'] = theme.colors.secondary;
    style['--mg-dark'] = theme.colors.dark;
    style['--mg-darker'] = theme.colors.darker;
    style['--mg-light'] = theme.colors.light;
    style['--mg-lighter'] = theme.colors.lighter;
    style['--mg-lighter-alt'] = theme.colors.lighterAlt;
  }
  return style;
};
