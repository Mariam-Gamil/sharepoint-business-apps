/**
 * Tower Stack engine (spec FR-023, contracts/logic.md, data-model.md Tower Stack and Settings.difficulty).
 * Pure rules only: no three.js, no DOM. The 3D layer draws the state this returns.
 * Positions and widths are fractions of the game area's width (0 to 1). Time comes in as dtMs.
 */

export const BASE_WIDTH = 0.5;
/** An overlap at or below this is a miss. */
export const TOLERANCE = 0.002;
/** A drop this close to the block below snaps onto it with no cut: a "Perfect" drop. */
export const PERFECT_MARGIN = 0.02;
/** Speed rises by this share of the start speed for each block stacked… */
export const SPEED_STEP = 0.04;
/** …up to this multiple of the start speed. */
export const MAX_SPEED_FACTOR = 2;

/** Start speeds in game-area widths per second (research R8). */
const SPEEDS: Record<string, number> = { Easy: 0.35, Normal: 0.55, Hard: 0.8 };

export interface IBlock {
  x: number;
  width: number;
}

export interface IMovingBlock extends IBlock {
  dir: 1 | -1;
}

export type DropResult = 'perfect' | 'trimmed' | 'missed';

export interface ITowerState {
  blocks: IBlock[];
  moving: IMovingBlock;
  /** The difficulty's start speed. */
  baseSpeed: number;
  /** The current speed, from speedAt. */
  speed: number;
  status: 'playing' | 'over';
  /** What the last drop did, for the announcement and the drawing. */
  lastDrop?: DropResult;
  /** The piece cut off by the last drop (the whole block on a miss), for the falling animation. */
  lastCut?: IBlock;
}

export const speedFor = (difficulty: string | undefined): number => SPEEDS[difficulty ?? ''] ?? SPEEDS.Normal;

/** Speed curve: +4% of the start speed per block stacked, capped at 2× the start speed. */
export const speedAt = (baseSpeed: number, stacked: number): number =>
  baseSpeed * Math.min(MAX_SPEED_FACTOR, 1 + SPEED_STEP * Math.max(0, stacked));

export const newGame = (difficulty: string | undefined): ITowerState => {
  const baseSpeed = speedFor(difficulty);
  return {
    blocks: [{ x: (1 - BASE_WIDTH) / 2, width: BASE_WIDTH }],
    moving: { x: 0, width: BASE_WIDTH, dir: 1 },
    baseSpeed,
    speed: baseSpeed,
    status: 'playing'
  };
};

/** Moves the block and bounces it between 0 and 1 − width. */
export const step = (state: ITowerState, dtMs: number): ITowerState => {
  if (state.status !== 'playing' || !(dtMs > 0)) {
    return state;
  }
  const { width } = state.moving;
  const track = Math.max(0, 1 - width);
  if (track === 0) {
    return state;
  }
  // Fold the travelled distance onto a back-and-forth track of length `track`.
  const period = 2 * track;
  const start = state.moving.dir === 1 ? state.moving.x : period - state.moving.x;
  let pos = (start + (state.speed * dtMs) / 1000) % period;
  let dir: 1 | -1 = 1;
  if (pos > track) {
    pos = period - pos;
    dir = -1;
  }
  return { ...state, moving: { x: pos, width, dir } };
};

/** Whether a drop at this position counts as Perfect. */
export const isPerfect = (moving: IBlock, top: IBlock): boolean => Math.abs(moving.x - top.x) <= PERFECT_MARGIN + 1e-9; // 1e-9: floating-point slack

/**
 * Drops the block. Perfect: it snaps onto the block below and nothing is cut.
 * Otherwise the overhang is cut off, or the game ends when the block misses.
 */
export const drop = (state: ITowerState): ITowerState => {
  if (state.status !== 'playing') {
    return state;
  }
  const top = state.blocks[state.blocks.length - 1];
  const m = state.moving;
  const left = Math.max(m.x, top.x);
  const right = Math.min(m.x + m.width, top.x + top.width);
  const overlap = right - left;

  if (overlap <= TOLERANCE) {
    return { ...state, status: 'over', lastDrop: 'missed', lastCut: { x: m.x, width: m.width } };
  }

  let placed: IBlock;
  let lastDrop: DropResult;
  let lastCut: IBlock | undefined;
  if (isPerfect(m, top)) {
    placed = { x: top.x, width: top.width };
    lastDrop = 'perfect';
  } else {
    placed = { x: left, width: overlap };
    lastDrop = 'trimmed';
    lastCut = m.x < top.x ? { x: m.x, width: left - m.x } : { x: right, width: m.x + m.width - right };
  }

  const blocks = state.blocks.concat([placed]);
  // Alternate the side the next block starts from.
  const fromRight = blocks.length % 2 === 0;
  return {
    ...state,
    blocks,
    moving: { x: fromRight ? 1 - placed.width : 0, width: placed.width, dir: fromRight ? -1 : 1 },
    speed: speedAt(state.baseSpeed, blocks.length - 1),
    lastDrop,
    lastCut
  };
};

/** Blocks stacked, not counting the base. */
export const score = (state: ITowerState): number => state.blocks.length - 1;
