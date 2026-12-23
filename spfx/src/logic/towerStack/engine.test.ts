import {
  BASE_WIDTH,
  drop,
  isPerfect,
  ITowerState,
  MAX_SPEED_FACTOR,
  newGame,
  PERFECT_MARGIN,
  score,
  speedAt,
  speedFor,
  step,
  TOLERANCE
} from './engine';

const playing = (moving: { x: number; width: number; dir: 1 | -1 }, top = { x: 0.25, width: 0.5 }): ITowerState => ({
  blocks: [top],
  moving,
  baseSpeed: 0.5,
  speed: 0.5,
  status: 'playing'
});

describe('speedFor', () => {
  it('is faster for harder levels', () => {
    expect(speedFor('Easy')).toBeLessThan(speedFor('Normal'));
    expect(speedFor('Normal')).toBeLessThan(speedFor('Hard'));
  });

  it('treats an unknown level as Normal', () => {
    expect(speedFor('Impossible')).toBe(speedFor('Normal'));
    expect(speedFor(undefined)).toBe(speedFor('Normal'));
  });
});

describe('newGame', () => {
  it('starts with a centred base block and a moving block of the same width', () => {
    const state = newGame('Hard');
    expect(state.blocks).toEqual([{ x: 0.25, width: BASE_WIDTH }]);
    expect(state.moving).toEqual({ x: 0, width: BASE_WIDTH, dir: 1 });
    expect(state.speed).toBe(speedFor('Hard'));
    expect(state.baseSpeed).toBe(speedFor('Hard'));
    expect(state.status).toBe('playing');
    expect(score(state)).toBe(0);
  });
});

describe('step', () => {
  it('moves the block by speed × time', () => {
    const next = step(playing({ x: 0.1, width: 0.5, dir: 1 }), 200);
    expect(next.moving.x).toBeCloseTo(0.2);
  });

  it('bounces at the right edge', () => {
    // 0.45 + 0.1 passes the edge (0.5) by 0.05, so it bounces back to 0.45.
    const next = step(playing({ x: 0.45, width: 0.5, dir: 1 }), 200);
    expect(next.moving.x).toBeCloseTo(0.45);
    expect(next.moving.dir).toBe(-1);
  });

  it('bounces at the left edge', () => {
    const next = step(playing({ x: 0.05, width: 0.5, dir: -1 }), 200);
    expect(next.moving.x).toBeCloseTo(0.05);
    expect(next.moving.dir).toBe(1);
  });

  it('stays inside the track after a very long frame', () => {
    const next = step(playing({ x: 0.1, width: 0.5, dir: 1 }), 60000);
    expect(next.moving.x).toBeGreaterThanOrEqual(0);
    expect(next.moving.x).toBeLessThanOrEqual(0.5);
  });

  it('does not move after game over', () => {
    const over: ITowerState = { ...playing({ x: 0.1, width: 0.5, dir: 1 }), status: 'over' };
    expect(step(over, 200)).toBe(over);
  });
});

describe('drop', () => {
  it('keeps the full width on a perfect drop', () => {
    const next = drop(playing({ x: 0.25, width: 0.5, dir: 1 }));
    expect(next.blocks[1]).toEqual({ x: 0.25, width: 0.5 });
    expect(next.moving.width).toBe(0.5);
    expect(next.lastDrop).toBe('perfect');
    expect(next.lastCut).toBeUndefined();
    expect(score(next)).toBe(1);
  });

  it.each([1, -1])('snaps a drop within the perfect margin (side %p) onto the block below, with no cut', (side) => {
    const next = drop(playing({ x: 0.25 + side * PERFECT_MARGIN, width: 0.5, dir: 1 }));
    expect(next.blocks[1]).toEqual({ x: 0.25, width: 0.5 });
    expect(next.lastDrop).toBe('perfect');
    expect(next.lastCut).toBeUndefined();
  });

  it('cuts a drop just outside the perfect margin', () => {
    const next = drop(playing({ x: 0.25 + PERFECT_MARGIN + 0.001, width: 0.5, dir: 1 }));
    expect(next.lastDrop).toBe('trimmed');
    expect(next.blocks[1].width).toBeCloseTo(0.5 - PERFECT_MARGIN - 0.001);
  });

  it('reports the cut piece on the right', () => {
    const next = drop(playing({ x: 0.35, width: 0.5, dir: 1 }));
    expect(next.lastDrop).toBe('trimmed');
    expect(next.lastCut?.x).toBeCloseTo(0.75);
    expect(next.lastCut?.width).toBeCloseTo(0.1);
  });

  it('reports the cut piece on the left', () => {
    const next = drop(playing({ x: 0.1, width: 0.5, dir: -1 }));
    expect(next.lastCut?.x).toBeCloseTo(0.1);
    expect(next.lastCut?.width).toBeCloseTo(0.15);
  });

  it('speeds up after each block', () => {
    const next = drop(playing({ x: 0.25, width: 0.5, dir: 1 }));
    expect(next.speed).toBeCloseTo(0.5 * 1.04);
  });

  it('cuts the overhang on a partial drop', () => {
    const next = drop(playing({ x: 0.35, width: 0.5, dir: 1 }));
    expect(next.blocks[1].x).toBeCloseTo(0.35);
    expect(next.blocks[1].width).toBeCloseTo(0.4);
    expect(next.moving.width).toBeCloseTo(0.4);
    expect(next.status).toBe('playing');
  });

  it('cuts the overhang on the left side too', () => {
    const next = drop(playing({ x: 0.1, width: 0.5, dir: -1 }));
    expect(next.blocks[1].x).toBeCloseTo(0.25);
    expect(next.blocks[1].width).toBeCloseTo(0.35);
  });

  it('starts the next block from alternating sides', () => {
    const first = drop(playing({ x: 0.25, width: 0.5, dir: 1 }));
    expect(first.moving).toMatchObject({ x: 0.5, dir: -1 });
    const second = drop({ ...first, moving: { ...first.moving, x: 0.25 } });
    expect(second.moving).toMatchObject({ x: 0, dir: 1 });
  });

  it('ends the game when the block misses completely, and the whole block falls', () => {
    const next = drop(playing({ x: 0.8, width: 0.2, dir: 1 }));
    expect(next.status).toBe('over');
    expect(next.lastDrop).toBe('missed');
    expect(next.lastCut).toEqual({ x: 0.8, width: 0.2 });
    expect(score(next)).toBe(0);
  });

  it('ends the game when the overlap is below the tolerance', () => {
    const next = drop(playing({ x: 0.75 - TOLERANCE / 2, width: 0.5, dir: 1 }));
    expect(next.status).toBe('over');
  });

  it('does nothing after game over', () => {
    const over: ITowerState = { ...playing({ x: 0.25, width: 0.5, dir: 1 }), status: 'over' };
    expect(drop(over)).toBe(over);
  });
});

describe('isPerfect', () => {
  it('is true within the margin and false outside it', () => {
    const top = { x: 0.25, width: 0.5 };
    expect(isPerfect({ x: 0.25, width: 0.5 }, top)).toBe(true);
    expect(isPerfect({ x: 0.25 - PERFECT_MARGIN, width: 0.5 }, top)).toBe(true);
    expect(isPerfect({ x: 0.25 + PERFECT_MARGIN * 1.5, width: 0.5 }, top)).toBe(false);
  });
});

describe('speedAt (speed curve)', () => {
  it('starts at the difficulty speed', () => {
    expect(speedAt(0.55, 0)).toBe(0.55);
  });

  it('adds 4% of the start speed per block stacked', () => {
    expect(speedAt(1, 5)).toBeCloseTo(1.2);
    expect(speedAt(0.5, 10)).toBeCloseTo(0.7);
  });

  it('is capped at 2x the start speed', () => {
    expect(speedAt(1, 25)).toBeCloseTo(MAX_SPEED_FACTOR);
    expect(speedAt(1, 200)).toBe(MAX_SPEED_FACTOR);
  });

  it('keeps harder levels faster at the same height', () => {
    expect(speedAt(speedFor('Hard'), 8)).toBeGreaterThan(speedAt(speedFor('Normal'), 8));
  });

  it('treats a negative count as 0', () => {
    expect(speedAt(1, -3)).toBe(1);
  });
});
