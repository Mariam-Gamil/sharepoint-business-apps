/**
 * Tower Stack 3D layer (three.js, WebGL). It only draws the engine state; the rules live in
 * src/logic/towerStack/engine.ts. Loaded on demand, so three.js is downloaded only when a page shows Tower Stack.
 * Named imports only, so tree-shaking keeps the chunk small.
 */
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshLambertMaterial,
  OrthographicCamera,
  Scene,
  WebGLRenderer
} from 'three';
import type { IBlock, ITowerState } from '../../../../logic/towerStack/engine';
import type { ITowerScene, ITowerSceneOptions, TowerSceneFactory } from './types';

/** Game width in world units (engine positions are fractions of this). */
export const WORLD_WIDTH = 10;
export const BLOCK_HEIGHT = 1;
export const BLOCK_DEPTH = 5;
/** Vertical world units visible on screen. */
export const VIEW_HEIGHT = 14;
/** Blocks kept below the moving block before the camera starts rising. */
const ROWS_BELOW = 5;
/** Camera ease: share of the distance covered per 100 ms. */
const CAMERA_EASE_PER_100MS = 0.5;
const GRAVITY = 30; // world units / s²
export const MAX_PIXEL_RATIO = 2;

/** Fixed block palette. The lights make the top face lighter and the sides darker. */
export const PALETTE = ['#4f6bed', '#00a3a3', '#e3a21a', '#ca5010', '#8764b8', '#498205', '#c239b3', '#0078d4'];

interface IFalling {
  mesh: Mesh;
  velocity: number;
}

const centerX = (block: IBlock): number => (block.x + block.width / 2 - 0.5) * WORLD_WIDTH;

class TowerScene implements ITowerScene {
  private readonly _renderer: WebGLRenderer;
  private readonly _scene = new Scene();
  private readonly _camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private readonly _geometry = new BoxGeometry(1, 1, 1);
  private readonly _materials: MeshLambertMaterial[];
  private readonly _blocks: Mesh[] = [];
  private readonly _moving: Mesh;
  private _falling: IFalling[] = [];
  private _lastCut: IBlock | undefined;
  private _cameraY = 0;
  private _aspect = 1;
  private readonly _reducedMotion: boolean;

  public constructor(canvas: HTMLCanvasElement, options: ITowerSceneOptions) {
    this._reducedMotion = options.reducedMotion;
    // Transparent background, so the SharePoint theme shows through.
    this._renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    this._renderer.setClearColor(new Color(0x000000), 0);
    this._renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));

    this._materials = PALETTE.map((hex) => new MeshLambertMaterial({ color: new Color(hex) }));
    this._scene.add(new AmbientLight(0xffffff, 0.55));
    const sun = new DirectionalLight(0xffffff, 1.1);
    sun.position.set(4, 12, 7); // from above and to the side: bright tops, darker sides
    this._scene.add(sun);

    this._moving = new Mesh(this._geometry, this._materials[1]);
    this._scene.add(this._moving);
    this._placeCamera();
  }

  public render(state: ITowerState, dtMs: number): boolean {
    const dt = Math.max(0, dtMs) / 1000;
    this._syncBlocks(state.blocks);

    // Moving block, one row above the tower.
    const row = state.blocks.length;
    this._moving.visible = state.status === 'playing';
    this._moving.material = this._material(row);
    this._place(this._moving, state.moving, row);

    // A new cut piece (or the missed block) falls away.
    if (state.lastCut && state.lastCut !== this._lastCut && !this._reducedMotion) {
      const piece = new Mesh(this._geometry, this._material(state.status === 'over' ? row : row - 1));
      this._place(piece, state.lastCut, state.status === 'over' ? row : row - 1);
      this._scene.add(piece);
      this._falling.push({ mesh: piece, velocity: 0 });
    }
    this._lastCut = state.lastCut;

    // Camera follows the top of the tower: eased, or instant with reduced motion.
    const target = Math.max(0, row - ROWS_BELOW) * BLOCK_HEIGHT;
    if (this._reducedMotion) {
      this._cameraY = target;
    } else {
      const ease = 1 - Math.pow(1 - CAMERA_EASE_PER_100MS, dtMs / 100);
      this._cameraY += (target - this._cameraY) * Math.min(1, Math.max(0, ease));
      if (Math.abs(target - this._cameraY) < 0.01) {
        this._cameraY = target;
      }
    }
    this._placeCamera();

    this._falling = this._falling.filter((piece) => {
      piece.velocity += GRAVITY * dt;
      piece.mesh.position.y -= piece.velocity * dt;
      if (piece.mesh.position.y < this._cameraY - VIEW_HEIGHT) {
        this._scene.remove(piece.mesh);
        return false;
      }
      return true;
    });

    this._renderer.render(this._scene, this._camera);
    return this._falling.length > 0 || this._cameraY !== target;
  }

  public resize(width: number, height: number): void {
    if (!(width > 0) || !(height > 0)) {
      return;
    }
    this._renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
    this._renderer.setSize(width, height, false);
    this._aspect = width / height;
    this._placeCamera();
  }

  public dispose(): void {
    this._scene.clear();
    this._geometry.dispose();
    this._materials.forEach((material) => material.dispose());
    this._renderer.dispose();
    this._renderer.forceContextLoss();
  }

  private _material(row: number): MeshLambertMaterial {
    return this._materials[row % this._materials.length];
  }

  private _place(mesh: Mesh, block: IBlock, row: number): void {
    mesh.scale.set(Math.max(block.width * WORLD_WIDTH, 0.001), BLOCK_HEIGHT, BLOCK_DEPTH);
    mesh.position.set(centerX(block), row * BLOCK_HEIGHT, 0);
  }

  private _syncBlocks(blocks: IBlock[]): void {
    while (this._blocks.length > blocks.length) {
      this._scene.remove(this._blocks.pop() as Mesh);
    }
    blocks.forEach((block, row) => {
      let mesh = this._blocks[row];
      if (!mesh) {
        mesh = new Mesh(this._geometry, this._material(row));
        this._blocks.push(mesh);
        this._scene.add(mesh);
      }
      this._place(mesh, block, row);
    });
  }

  /** Orthographic camera at an angle: the clean isometric look. */
  private _placeCamera(): void {
    const halfH = VIEW_HEIGHT / 2;
    const halfW = halfH * this._aspect;
    this._camera.left = -halfW;
    this._camera.right = halfW;
    this._camera.top = halfH;
    this._camera.bottom = -halfH;
    const lookY = this._cameraY + 3 * BLOCK_HEIGHT;
    this._camera.position.set(12, lookY + 10, 12);
    this._camera.lookAt(0, lookY, 0);
    this._camera.updateProjectionMatrix();
  }
}

export const createTowerScene: TowerSceneFactory = (canvas, options) => new TowerScene(canvas, options);
