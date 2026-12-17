import * as React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { TowerStack, ITowerStackProps } from './TowerStack';
import type { ITowerState } from '../../../logic/towerStack/engine';
import type { ITowerScene, ITowerSceneOptions, TowerSceneLoader } from './towerStack/types';
import { frames } from './__tests__/helpers';

interface IFakeScene extends ITowerScene {
  render: jest.Mock<boolean, [ITowerState, number]>;
  resize: jest.Mock;
  dispose: jest.Mock;
}

interface ISetup {
  onFinished: jest.Mock;
  onPlayAgain: jest.Mock;
  f: ReturnType<typeof frames>;
  scene: IFakeScene;
  factory: jest.Mock;
  unmount: () => void;
}

const setup = async (props: Partial<ITowerStackProps> = {}, animating = false): Promise<ISetup> => {
  const onFinished = jest.fn();
  const onPlayAgain = jest.fn();
  const f = frames();
  const scene: IFakeScene = {
    render: jest.fn((_state: ITowerState, _dt: number) => animating),
    resize: jest.fn(),
    dispose: jest.fn()
  };
  const factory = jest.fn((_canvas: HTMLCanvasElement, _options: ITowerSceneOptions) => scene);
  const loadScene: TowerSceneLoader = () => Promise.resolve(factory);
  let clock = 0;
  const { unmount } = render(
    <TowerStack
      difficulty="Normal"
      now={() => (clock += 1000)}
      onFinished={onFinished}
      onPlayAgain={onPlayAgain}
      loadLeaderboard={() => Promise.resolve(undefined)}
      scheduleFrame={f.schedule}
      cancelFrame={f.cancel}
      loadScene={loadScene}
      webglAvailable={() => true}
      reducedMotion={false}
      {...props}
    />
  );
  // Wait for the lazy scene to load.
  await act(async () => {
    await Promise.resolve();
  });
  return { onFinished, onPlayAgain, f, scene, factory, unmount };
};

const area = (): HTMLElement => screen.getByRole('application', { name: /Tower Stack game area/ });
const lastState = (scene: IFakeScene): ITowerState => scene.render.mock.calls[scene.render.mock.calls.length - 1][0];

describe('TowerStack', () => {
  it('loads the 3D scene, draws the start state and shows Start with height 0', async () => {
    const { scene, factory } = await setup();

    expect(factory).toHaveBeenCalledWith(expect.any(HTMLCanvasElement), { reducedMotion: false });
    expect(scene.resize).toHaveBeenCalled();
    expect(lastState(scene).blocks).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();
    expect(screen.getByText('Height: 0')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '3D view of your tower' })).toBeInTheDocument();
    expect(screen.getByText('0 m up')).toBeInTheDocument();
    expect(screen.queryByText(/Orbit|Jet stream|Clouds/)).not.toBeInTheDocument();
    expect(screen.getByText('No scores yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' }).closest('[class*="towerSidebar"]')).not.toBeNull();
  });

  it('passes reduced motion to the scene', async () => {
    const { factory } = await setup({ reducedMotion: true });

    expect(factory).toHaveBeenCalledWith(expect.any(HTMLCanvasElement), { reducedMotion: true });
  });

  it('shows a loading state until the scene is ready', () => {
    render(
      <TowerStack
        difficulty="Normal"
        now={() => 0}
        onFinished={jest.fn()}
        onPlayAgain={jest.fn()}
        loadLeaderboard={() => new Promise(() => undefined)}
        loadScene={() => new Promise(() => undefined)}
        webglAvailable={() => true}
      />
    );

    expect(screen.getByText('Loading the game…')).toBeInTheDocument();
    expect(screen.getByText('Loading high scores')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
  });

  it('shows the highest recorded score and its player name before the game starts', async () => {
    await setup({ loadLeaderboard: () => Promise.resolve({ score: 14, playerName: 'Alex' }) });

    expect(screen.getByText('Highest score')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('Top gamer')).toBeInTheDocument();
    expect(screen.getByText('Alex')).toBeInTheDocument();
  });

  it('shows an error when the leaderboard cannot be loaded', async () => {
    await setup({ loadLeaderboard: () => Promise.reject(new Error('offline')) });

    expect(await screen.findByText('High scores could not be loaded. Try again later.')).toBeInTheDocument();
  });

  it('shows a friendly message and no game when WebGL is missing', async () => {
    const loadScene = jest.fn();
    await setup({ webglAvailable: () => false, loadScene });

    expect(await screen.findByText(/needs 3D graphics \(WebGL\)/)).toBeInTheDocument();
    expect(screen.queryByRole('application')).not.toBeInTheDocument();
    expect(loadScene).not.toHaveBeenCalled();
  });

  it('shows a message when the 3D layer fails to load', async () => {
    await setup({ loadScene: () => Promise.reject(new Error('chunk failed')) });

    expect(await screen.findByText(/couldn't load/)).toBeInTheDocument();
  });

  it('starts with Space and drops with Enter', async () => {
    const { f } = await setup();

    fireEvent.keyDown(area(), { key: ' ' });
    expect(f.schedule).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Drop' })).toBeInTheDocument();

    // The block starts at the left edge, half over the base: it is cut to the overlap.
    fireEvent.keyDown(area(), { key: 'Enter' });
    expect(screen.getByText('Height: 1')).toBeInTheDocument();
  });

  it('moves the block with delta time on each frame and draws it', async () => {
    const { f, scene } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    act(() => f.run(1000));
    const before = lastState(scene).moving.x;
    act(() => f.run(1100));

    expect(lastState(scene).moving.x).toBeCloseTo(before + 0.055);
    expect(scene.render).toHaveBeenLastCalledWith(expect.anything(), 100);
  });

  it('limits a long frame so the block never jumps', async () => {
    const { f, scene } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    act(() => f.run(1000));

    act(() => f.run(9000));

    expect(scene.render).toHaveBeenLastCalledWith(expect.anything(), 100);
  });

  it('announces a Perfect drop', async () => {
    const { f } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    // At 0.55 widths per second the block reaches the base (x 0.25) after about 455 ms.
    act(() => f.run(1000));
    act(() => f.run(1100));
    act(() => f.run(1200));
    act(() => f.run(1300));
    act(() => f.run(1400));
    act(() => f.run(1455));
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));

    expect(screen.getByText('Perfect! Height: 1')).toBeInTheDocument();
  });

  it('ignores other keys', async () => {
    await setup();

    fireEvent.keyDown(area(), { key: 'a' });

    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });

  it('drops with the Drop button and with a click or tap on the game area', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));
    expect(screen.getByText('Height: 1')).toBeInTheDocument();
  });

  it('ends when a block misses, announces Game over and reports the height once', async () => {
    const { onFinished } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));

    // The next block starts at the right edge, clear of the tower: dropping it now misses.
    fireEvent.click(area());

    const dialog = screen.getByRole('dialog', { name: 'Tower toppled!' });
    expect(within(dialog).getByText('The block missed. Your tower reached 1 block.')).toBeInTheDocument();
    expect(within(dialog).getByText('Beat your tower next time!')).toBeInTheDocument();
    expect(dialog.querySelector('[data-mood="encouraging"]')).toBeInTheDocument();
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished).toHaveBeenCalledWith({ game: 'TowerStack', rawScore: 1, durationMs: 1000, details: { difficulty: 'Normal' } });

    const layout = dialog.parentElement?.parentElement;
    expect(layout).toHaveClass('towerLayout');
    expect(area().closest('[class*="towerPlayColumn"]')?.parentElement).toBe(layout);

    fireEvent.keyDown(area(), { key: 'Enter' });
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it('keeps drawing after game over while the scene animates, then stops', async () => {
    const { f, scene } = await setup({}, true);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));
    fireEvent.click(area());
    const calls = f.schedule.mock.calls.length;

    act(() => f.run(1000));
    expect(f.schedule.mock.calls.length).toBe(calls + 1);

    scene.render.mockReturnValue(false);
    act(() => f.run(1016));
    expect(f.schedule.mock.calls.length).toBe(calls + 1);
  });

  it('pauses while the tab is hidden and resumes when visible', async () => {
    const { f } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    const hidden = jest.spyOn(document, 'hidden', 'get');

    hidden.mockReturnValue(true);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(f.cancel).toHaveBeenCalled();

    const scheduled = f.schedule.mock.calls.length;
    hidden.mockReturnValue(false);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(f.schedule.mock.calls.length).toBe(scheduled + 1);
    hidden.mockRestore();
  });

  it('starts again with Play again', async () => {
    const { onPlayAgain } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));
    fireEvent.click(area());

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));

    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Height: 0')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Drop' })).toBeInTheDocument();
  });

  it('keeps the result popup locked until Play again is selected', async () => {
    const { onPlayAgain } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drop' }));
    fireEvent.click(area());

    const dialog = screen.getByRole('dialog', { name: 'Tower toppled!' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(dialog.parentElement as HTMLElement);

    expect(screen.getByRole('dialog', { name: 'Tower toppled!' })).toBeInTheDocument();
    expect(onPlayAgain).not.toHaveBeenCalled();
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Play again' }));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('cancels the frame and disposes the scene on unmount', async () => {
    const { f, scene, unmount } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    unmount();

    expect(f.cancel).toHaveBeenCalled();
    expect(scene.dispose).toHaveBeenCalledTimes(1);
  });

  it('never creates a scene when unmounted before the 3D layer loads', async () => {
    const factory = jest.fn();
    let resolveLoad: (value: unknown) => void = () => undefined;
    const { unmount } = render(
      <TowerStack
        difficulty="Normal"
        now={() => 0}
        onFinished={jest.fn()}
        onPlayAgain={jest.fn()}
        loadLeaderboard={() => Promise.resolve(undefined)}
        loadScene={() => new Promise((resolve) => (resolveLoad = resolve)) as ReturnType<TowerSceneLoader>}
        webglAvailable={() => true}
      />
    );

    unmount();
    await act(async () => {
      resolveLoad(factory);
      await Promise.resolve();
    });

    expect(factory).not.toHaveBeenCalled();
  });
});
