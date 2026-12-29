import Phaser from 'phaser';
import type { SessionView } from '../../shared/protocol.ts';
import type { SessionContext } from '../screens/Screen.ts';
import { RunScene } from './RunScene.ts';

/** Drawn at this size, then scaled to fit the window. */
export const GAME_WIDTH = 1536;
export const GAME_HEIGHT = 864;

export interface LankaGame {
  update(session: SessionView): void;
  destroy(): void;
}

export function createGame(parent: HTMLElement, context: SessionContext): LankaGame {
  const run = new RunScene(context.session);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    backgroundColor: '#a9defa',
    banner: false,
    scale: {
      parent,
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
    scene: [run],
  });
  return {
    update: (session) => run.show(session),
    destroy: () => game.destroy(true),
  };
}
