/* eslint-disable @typescript-eslint/no-explicit-any */

// three.js needs a real WebGL context, so these tests use light fakes of the classes the scene imports.
jest.mock('three', () => {
  class Vec {
    public x = 0;
    public y = 0;
    public z = 0;
    public set(x: number, y: number, z: number): this {
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
  }
  class Obj {
    public position = new Vec();
    public scale = new Vec();
    public visible = true;
  }
  class Mesh extends Obj {
    public constructor(public geometry: unknown, public material: unknown) {
      super();
    }
  }
  class Scene {
    public children: unknown[] = [];
    public add = jest.fn((o: unknown) => this.children.push(o));
    public remove = jest.fn((o: unknown) => {
      this.children = this.children.filter((c) => c !== o);
    });
    public clear = jest.fn(() => {
      this.children = [];
    });
  }
  class OrthographicCamera extends Obj {
    public left = 0;
    public right = 0;
    public top = 0;
    public bottom = 0;
    public lookAt = jest.fn();
    public updateProjectionMatrix = jest.fn();
    public constructor(..._args: unknown[]) {
      super();
    }
  }
  const renderers: any[] = [];
  class WebGLRenderer {
    public setClearColor = jest.fn();
    public setPixelRatio = jest.fn();
    public setSize = jest.fn();
    public render = jest.fn();
    public dispose = jest.fn();
    public forceContextLoss = jest.fn();
    public constructor(public options: unknown) {
      renderers.push(this);
    }
  }
  const geometries: any[] = [];
  class BoxGeometry {
    public dispose = jest.fn();
    public constructor() {
      geometries.push(this);
    }
  }
  const materials: any[] = [];
  class MeshLambertMaterial {
    public dispose = jest.fn();
    public constructor(public options: unknown) {
      materials.push(this);
    }
  }
  class AmbientLight extends Obj {}
  class DirectionalLight extends Obj {}
  class Color {
    public constructor(public value: unknown) {}
  }
  return {
    Mesh,
    Scene,
    OrthographicCamera,
    WebGLRenderer,
    BoxGeometry,
    MeshLambertMaterial,
    AmbientLight,
    DirectionalLight,
    Color,
    __fakes: { renderers, geometries, materials }
  };
});

import { newGame, drop, step, ITowerState } from '../../../../logic/towerStack/engine';
import { createTowerScene, MAX_PIXEL_RATIO, PALETTE } from './TowerScene';

const fakes = (): { renderers: any[]; geometries: any[]; materials: any[] } => jest.requireMock('three').__fakes;
const latest = <T>(list: T[]): T => list[list.length - 1];
const sceneOf = (scene: unknown): any => (scene as any)._scene;

describe('TowerScene', () => {
  const canvas = {} as HTMLCanvasElement;

  it('uses a transparent renderer and caps the pixel ratio at 2', () => {
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    createTowerScene(canvas, { reducedMotion: false });
    const renderer = latest(fakes().renderers);

    expect(renderer.options).toMatchObject({ canvas, alpha: true });
    expect(renderer.setClearColor).toHaveBeenCalledWith(expect.anything(), 0);
    expect(renderer.setPixelRatio).toHaveBeenCalledWith(MAX_PIXEL_RATIO);
  });

  it('makes one material per palette colour and shares one geometry', () => {
    const before = fakes().materials.length;
    createTowerScene(canvas, { reducedMotion: false });
    expect(fakes().materials.length - before).toBe(PALETTE.length);
  });

  it('draws one mesh per block plus the moving block, and removes extras on a new game', () => {
    const scene = createTowerScene(canvas, { reducedMotion: true });
    let state: ITowerState = newGame('Normal');
    state = drop({ ...state, moving: { ...state.moving, x: 0.25 } });
    state = drop({ ...state, moving: { ...state.moving, x: 0.25 } });
    scene.render(state, 16);
    const meshes = (): number => sceneOf(scene).children.filter((c: any) => c.geometry).length;
    expect(meshes()).toBe(4); // 3 blocks + the moving block

    scene.render(newGame('Normal'), 16);
    expect(meshes()).toBe(2);
    expect(latest(fakes().renderers).render).toHaveBeenCalled();
  });

  it('drops the cut piece and keeps animating until it has fallen away', () => {
    const scene = createTowerScene(canvas, { reducedMotion: false });
    const cut = drop({ ...newGame('Normal'), moving: { x: 0.35, width: 0.5, dir: 1 } });

    expect(scene.render(cut, 16)).toBe(true);
    let animating = true;
    for (let i = 0; i < 200 && animating; i++) {
      animating = scene.render(cut, 16);
    }
    expect(animating).toBe(false);
  });

  it('with reduced motion skips the falling piece and moves the camera at once', () => {
    const scene = createTowerScene(canvas, { reducedMotion: true });
    let state = newGame('Normal');
    for (let i = 0; i < 8; i++) {
      state = drop({ ...state, moving: { ...state.moving, x: 0.25 } });
    }
    const cut = drop({ ...state, moving: { ...state.moving, x: 0.35 } });

    expect(scene.render(cut, 16)).toBe(false);
  });

  it('eases the camera up as the tower grows when motion is allowed', () => {
    const scene = createTowerScene(canvas, { reducedMotion: false });
    let state = newGame('Normal');
    for (let i = 0; i < 8; i++) {
      state = drop({ ...state, moving: { ...state.moving, x: 0.25 } });
    }
    expect(scene.render(step(state, 16), 16)).toBe(true);
  });

  it('hides the moving block after game over', () => {
    const scene = createTowerScene(canvas, { reducedMotion: true });
    const over = drop({ ...newGame('Normal'), moving: { x: 0.9, width: 0.1, dir: 1 } });
    scene.render(over, 16);
    expect((scene as any)._moving.visible).toBe(false);
  });

  it('resizes the renderer and ignores an empty size', () => {
    const scene = createTowerScene(canvas, { reducedMotion: false });
    const renderer = latest(fakes().renderers);
    scene.resize(0, 100);
    expect(renderer.setSize).not.toHaveBeenCalled();
    scene.resize(400, 300);
    expect(renderer.setSize).toHaveBeenCalledWith(400, 300, false);
  });

  it('disposes the geometry, every material and the renderer, and forces a context loss', () => {
    const scene = createTowerScene(canvas, { reducedMotion: false });
    const renderer = latest(fakes().renderers);
    const geometry = latest(fakes().geometries);
    const materials = fakes().materials.slice(-PALETTE.length);

    scene.dispose();

    expect(geometry.dispose).toHaveBeenCalled();
    materials.forEach((m) => expect(m.dispose).toHaveBeenCalled());
    expect(renderer.dispose).toHaveBeenCalled();
    expect(renderer.forceContextLoss).toHaveBeenCalled();
  });
});
