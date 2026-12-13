import * as React from 'react';
import { MessageBar, MessageBarType, PrimaryButton, Spinner, SpinnerSize, useTheme } from '@fluentui/react';
import * as strings from 'MiniGamesWebPartStrings';
import type { Difficulty, IGameResult } from '../../../models/IPointsLedger';
import { drop, ITowerState, newGame, score, step } from '../../../logic/towerStack/engine';
import type { ITowerScene, TowerSceneLoader } from './towerStack/types';
import { isWebGLAvailable } from './towerStack/webgl';
import { format } from './format';
import { primaryButtonStyles, ResultCard } from './ui';
import styles from './MiniGames.module.scss';

export type FrameScheduler = (callback: (timestamp: number) => void) => number;
export type FrameCanceller = (handle: number) => void;

export interface ITowerStackProps {
  difficulty: Difficulty;
  now: () => number;
  onFinished: (result: IGameResult) => void;
  onPlayAgain: () => void;
  /** Injected in tests; default requestAnimationFrame / cancelAnimationFrame. */
  scheduleFrame?: FrameScheduler;
  cancelFrame?: FrameCanceller;
  /** Injected in tests; default loads the three.js scene chunk on demand. */
  loadScene?: TowerSceneLoader;
  /** Injected in tests; default checks for a WebGL context. */
  webglAvailable?: () => boolean;
  /** Injected in tests; default reads prefers-reduced-motion. */
  reducedMotion?: boolean;
}

type Phase = 'ready' | 'playing' | 'over';
type SceneStatus = 'loading' | 'ready' | 'unsupported' | 'failed';

/** Longest frame step, so a slow frame never makes the block jump. */
const MAX_FRAME_MS = 100;

const defaultSchedule: FrameScheduler = (callback) => window.requestAnimationFrame(callback);
const defaultCancel: FrameCanceller = (handle) => window.cancelAnimationFrame(handle);
const defaultLoadScene: TowerSceneLoader = () =>
  import(/* webpackChunkName: 'tower-stack-3d' */ './towerStack/TowerScene').then((module) => module.createTowerScene);
const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const announcementFor = (state: ITowerState): string => {
  const height = score(state);
  if (state.status === 'over') {
    return format(strings.TowerGameOver, height);
  }
  return state.lastDrop === 'perfect' ? format(strings.TowerPerfect, height) : format(strings.TowerHeight, height);
};

/**
 * Tower Stack (FR-023), drawn in 3D with three.js. Drop the sliding block with a click, a tap, Space or Enter,
 * or the Drop button. Score = blocks stacked. The rules are in logic/towerStack/engine.ts.
 */
export const TowerStack: React.FC<ITowerStackProps> = ({
  difficulty,
  now,
  onFinished,
  onPlayAgain,
  scheduleFrame = defaultSchedule,
  cancelFrame = defaultCancel,
  loadScene = defaultLoadScene,
  webglAvailable = isWebGLAvailable,
  reducedMotion
}) => {
  const theme = useTheme();
  const [phase, setPhase] = React.useState<Phase>('ready');
  const [sceneStatus, setSceneStatus] = React.useState<SceneStatus>('loading');
  const [announcement, setAnnouncement] = React.useState(() => format(strings.TowerHeight, 0));
  // Display only: the height chip and the Perfect flash over the canvas.
  const [height, setHeight] = React.useState(0);
  const [perfectCount, setPerfectCount] = React.useState(0);

  const gameRef = React.useRef<ITowerState>(newGame(difficulty));
  const phaseRef = React.useRef<Phase>('ready');
  const sceneRef = React.useRef<ITowerScene | undefined>(undefined);
  const frame = React.useRef<number | undefined>(undefined);
  const lastTs = React.useRef<number | undefined>(undefined);
  const startedAt = React.useRef(0);
  const areaRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  const stopLoop = (): void => {
    if (frame.current !== undefined) {
      cancelFrame(frame.current);
      frame.current = undefined;
    }
    lastTs.current = undefined;
  };

  // requestAnimationFrame with delta time. The block moves only while playing; after that the loop
  // keeps drawing until the scene settles (falling pieces, camera), then stops.
  const tick = (timestamp: number): void => {
    frame.current = undefined;
    const dt = lastTs.current === undefined ? 0 : Math.min(MAX_FRAME_MS, Math.max(0, timestamp - lastTs.current));
    lastTs.current = timestamp;
    if (phaseRef.current === 'playing') {
      gameRef.current = step(gameRef.current, dt);
    }
    const animating = sceneRef.current?.render(gameRef.current, dt) ?? false;
    if (phaseRef.current === 'playing' || animating) {
      frame.current = scheduleFrame(tick);
    } else {
      lastTs.current = undefined;
    }
  };

  const ensureLoop = (): void => {
    if (frame.current === undefined && !document.hidden) {
      frame.current = scheduleFrame(tick);
    }
  };

  // Set up the 3D scene once: WebGL check, lazy load, ResizeObserver, and full clean-up on unmount.
  React.useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;
    let onWindowResize: (() => void) | undefined;

    if (!webglAvailable()) {
      setSceneStatus('unsupported');
      return undefined;
    }

    loadScene()
      .then((factory) => {
        if (disposed || !canvasRef.current || !areaRef.current) {
          return;
        }
        const scene = factory(canvasRef.current, { reducedMotion: reducedMotion ?? prefersReducedMotion() });
        sceneRef.current = scene;
        const area = areaRef.current;
        const fit = (): void => scene.resize(area.clientWidth, area.clientHeight);
        fit();
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => {
            fit();
            sceneRef.current?.render(gameRef.current, 0);
          });
          observer.observe(area);
        } else {
          onWindowResize = fit;
          window.addEventListener('resize', onWindowResize);
        }
        scene.render(gameRef.current, 0);
        setSceneStatus('ready');
      })
      .catch(() => {
        if (!disposed) {
          setSceneStatus('failed');
        }
      });

    // Pause when the tab is hidden; resume without a catch-up jump.
    const onVisibility = (): void => {
      if (document.hidden) {
        stopLoop();
      } else if (phaseRef.current === 'playing') {
        ensureLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
      if (onWindowResize) {
        window.removeEventListener('resize', onWindowResize);
      }
      sceneRef.current?.dispose();
      sceneRef.current = undefined;
    };
    // Set up once per mount; the game is remounted when its settings change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setPhaseBoth = (next: Phase): void => {
    phaseRef.current = next;
    setPhase(next);
  };

  const start = (): void => {
    if (sceneStatus !== 'ready') {
      return;
    }
    gameRef.current = newGame(difficulty);
    startedAt.current = now();
    setAnnouncement(format(strings.TowerHeight, 0));
    setHeight(0);
    setPerfectCount(0);
    setPhaseBoth('playing');
    stopLoop();
    ensureLoop();
    areaRef.current?.focus();
  };

  const dropBlock = (): void => {
    if (phaseRef.current !== 'playing') {
      return;
    }
    const next = drop(gameRef.current);
    gameRef.current = next;
    setAnnouncement(announcementFor(next));
    setHeight(score(next));
    if (next.lastDrop === 'perfect') {
      setPerfectCount((n) => n + 1);
    }
    if (next.status === 'over') {
      setPhaseBoth('over');
      onFinished({
        game: 'TowerStack',
        rawScore: score(next),
        durationMs: now() - startedAt.current,
        details: { difficulty }
      });
    }
    // Draw the drop now; the loop carries on for the falling piece.
    sceneRef.current?.render(next, 0);
    ensureLoop();
  };

  const playAgain = (): void => {
    onPlayAgain();
    start();
  };

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key !== ' ' && event.key !== 'Spacebar' && event.key !== 'Enter') {
      return;
    }
    event.preventDefault();
    if (phaseRef.current === 'playing') {
      dropBlock();
    } else if (phaseRef.current === 'ready') {
      start();
    }
  };

  const buttonStyles = primaryButtonStyles(theme);

  if (sceneStatus === 'unsupported' || sceneStatus === 'failed') {
    return (
      <div className={styles.game}>
        <MessageBar messageBarType={MessageBarType.warning}>
          {sceneStatus === 'unsupported' ? strings.TowerNoWebGL : strings.TowerLoadFailed}
        </MessageBar>
      </div>
    );
  }

  return (
    <div className={styles.game}>
      <p className={styles.instructions}>{strings.TowerInstructions}</p>
      <div
        ref={areaRef}
        className={styles.towerArea}
        role="application"
        aria-label={strings.TowerAreaLabel}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onClick={phase === 'playing' ? dropBlock : undefined}
      >
        <canvas ref={canvasRef} className={styles.towerCanvas} aria-label={strings.TowerCanvasLabel} role="img" />
        {sceneStatus === 'ready' && (
          <div className={styles.towerHud} aria-hidden="true">
            <span className={styles.glassChip}>▲ {height}</span>
            {perfectCount > 0 && phase === 'playing' && (
              <span key={perfectCount} className={styles.perfectFlash}>
                {strings.PerfectBadge}
              </span>
            )}
          </div>
        )}
        {sceneStatus === 'loading' && (
          <div className={styles.towerLoading}>
            <Spinner size={SpinnerSize.medium} label={strings.TowerLoading} />
          </div>
        )}
      </div>
      <p className={styles.progress} aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {phase === 'over' ? (
        <ResultCard value={height} caption={strings.ResultBlocksCaption}>
          <PrimaryButton text={strings.PlayAgain} onClick={playAgain} styles={buttonStyles} />
        </ResultCard>
      ) : (
        <div className={styles.actions}>
          {phase === 'ready' && (
            <PrimaryButton text={strings.Start} onClick={start} disabled={sceneStatus !== 'ready'} styles={buttonStyles} />
          )}
          {phase === 'playing' && <PrimaryButton text={strings.Drop} onClick={dropBlock} styles={buttonStyles} />}
        </div>
      )}
    </div>
  );
};
