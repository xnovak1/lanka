import Phaser from 'phaser';
import type { ItemType } from '../../shared/items/catalogue.ts';
import type { ServerMessage, SessionView } from '../../shared/protocol.ts';
import { FIRST_MAP } from '../../shared/simulation/firstMap.ts';
import { CELL_SIZE } from './cells.ts';
import { RoundScene, type GameContext } from './RoundScene.ts';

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
  const round = new RoundScene(context);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    backgroundColor: '#a9defa',
    banner: false,
    // Right-click rotates an Item.
    disableContextMenu: true,
    scale: {
      parent,
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      // The whole Map, scaled to fit the window.
      width: FIRST_MAP.width * CELL_SIZE,
      height: FIRST_MAP.height * CELL_SIZE,
    },
    scene: [round],
  });
  return {
    update: (session) => round.show(session),
    receive: (message) => round.receive(message.state, message.newestInput),
    hold: (type) => round.hold(type),
    mute: (isMuted) => round.mute(isMuted),
    destroy: () => game.destroy(true),
  };
}
