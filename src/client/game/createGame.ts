import Phaser from 'phaser';
import type { ItemType } from '../../shared/items/catalogue.ts';
import type { ServerMessage, SessionView } from '../../shared/protocol.ts';
import { FIRST_MAP } from '../../shared/simulation/firstMap.ts';
import { CELL_SIZE, PIXEL } from './cells.ts';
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
    backgroundColor: '#1b1430',
    pixelArt: true,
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
  game.scale.on(Phaser.Scale.Events.RESIZE, () => sharpen(game));
  game.events.once(Phaser.Core.Events.READY, () => sharpen(game));
  return {
    update: (session) => round.show(session),
    receive: (message) => round.receive(message.state, message.newestInput),
    hold: (type) => round.hold(type),
    mute: (isMuted) => round.mute(isMuted),
    destroy: () => game.destroy(true),
  };
}

/**
 * Pixels stay hard-edged where each has room for about a whole number of screen pixels, or for so many that
 * one more or less isn't seen. Otherwise some would be twice as wide as others, and smoothing looks better.
 */
function sharpen({ scale, canvas }: Phaser.Game): void {
  const size = (scale.displaySize.width / scale.gameSize.width) * PIXEL * window.devicePixelRatio;
  const isEven = Math.abs(size - Math.round(size)) < 0.12;
  canvas.style.imageRendering = size >= 2.8 || isEven ? 'pixelated' : 'auto';
}
