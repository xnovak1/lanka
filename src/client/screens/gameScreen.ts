import type { SessionView } from '../../shared/protocol.ts';
import { element } from '../element.ts';
import type { LankaGame } from '../game/createGame.ts';
import type { ScreenFactory } from './Screen.ts';

/** Everything drawn by Phaser. Phaser is big, so it is only loaded when a Match starts. */
export const gameScreen: ScreenFactory = (context) => {
  const root = element('section', { className: 'game' });
  let session: SessionView = context.session;
  let game: LankaGame | undefined;
  let destroyed = false;

  void import('../game/createGame.ts').then(({ createGame }) => {
    if (!destroyed) game = createGame(root, { ...context, session });
  });

  return {
    root,
    update(current) {
      session = current;
      game?.update(current);
    },
    message(message) {
      if (message.type === 'run') game?.receive(message);
    },
    destroy() {
      destroyed = true;
      game?.destroy();
    },
  };
};
