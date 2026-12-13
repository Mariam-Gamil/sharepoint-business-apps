/**
 * Contract between the Tower Stack component and its 3D layer. No three.js import here, so the component
 * (and its tests) never load three.js; only the lazy-loaded TowerScene module does.
 */
import type { ITowerState } from '../../../../logic/towerStack/engine';

export interface ITowerSceneOptions {
  /** prefers-reduced-motion: the camera moves instantly and nothing falls. */
  reducedMotion: boolean;
}

export interface ITowerScene {
  /** Draws the engine state. Returns true while something is still animating (falling pieces, camera). */
  render(state: ITowerState, dtMs: number): boolean;
  /** CSS pixel size of the drawing area. */
  resize(width: number, height: number): void;
  /** Frees all geometries, materials and the WebGL context. */
  dispose(): void;
}

export type TowerSceneFactory = (canvas: HTMLCanvasElement, options: ITowerSceneOptions) => ITowerScene;

/** Loads the 3D layer on demand (a separate bundle chunk with three.js). */
export type TowerSceneLoader = () => Promise<TowerSceneFactory>;
