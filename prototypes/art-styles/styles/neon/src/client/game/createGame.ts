import Phaser from 'phaser';
import type { ItemType } from '../../shared/items/catalogue.ts';
import type { ServerMessage, SessionView } from '../../shared/protocol.ts';
import { FIRST_MAP } from '../../shared/simulation/firstMap.ts';
import { CELL_SIZE, RENDER_SCALE } from './cells.ts';
import { RunScene, type GameContext } from './RunScene.ts';

// Phaser draws a text once, so its letters have to be there first. Without them it uses another font.
await Promise.allSettled([document.fonts.load('20px "Tilt Neon"', 'Aa'), document.fonts.load('20px "Tilt Neon"', 'ěž')]);

export interface LankaGame {
  update(session: SessionView): void;
  /** Takes over the state of the Run. */
  receive(message: Extract<ServerMessage, { type: 'run' }>): void;
  /** Puts an Item in the Player's hand, or takes it away. */
  hold(type: ItemType | undefined): void;
  mute(isMuted: boolean): void;
  destroy(): void;
}

export function createGame(parent: HTMLElement, context: GameContext): LankaGame {
  const run = new RunScene(context);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    backgroundColor: '#050c14',
    banner: false,
    // Right-click rotates an Item.
    disableContextMenu: true,
    scale: {
      parent,
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      // The whole Map, scaled to fit the window. `drawMap` zooms the camera to match.
      width: FIRST_MAP.width * CELL_SIZE * RENDER_SCALE,
      height: FIRST_MAP.height * CELL_SIZE * RENDER_SCALE,
    },
    scene: [run],
  });
  return {
    update: (session) => run.show(session),
    receive: (message) => run.receive(message.state, message.newestInput),
    hold: (type) => run.hold(type),
    mute: (isMuted) => run.mute(isMuted),
    destroy: () => game.destroy(true),
  };
}
