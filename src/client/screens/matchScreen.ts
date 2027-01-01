import type { ItemType } from '../../shared/items/catalogue.ts';
import type { SessionView } from '../../shared/protocol.ts';
import { element } from '../element.ts';
import type { LankaGame } from '../game/createGame.ts';
import { ERROR_MESSAGES } from '../messages.ts';
import { withAim } from '../netcode/withAim.ts';
import { onMuteChange } from '../sound/mutePreference.ts';
import { createHud } from './hud.ts';
import { createMatchMenu } from './matchMenu.ts';
import { createOfferPanel } from './offerPanel.ts';
import { scoreBoard } from './scoreBoard.ts';
import type { ScreenFactory } from './Screen.ts';

/**
 * A Match: the Map drawn by Phaser, with the HUD and the scores as HTML above it. Phaser is big, so it
 * is only loaded when a Match starts.
 */
export const matchScreen: ScreenFactory = (context) => {
  const { playerId } = context;
  const canvas = element('div', { className: 'canvas' });
  const hud = createHud(playerId);
  let held: ItemType | undefined;
  const building = createOfferPanel(playerId, (type) => {
    held = type;
    game?.hold(type);
  });
  const results = element('div', { className: 'results' });
  const menu = createMatchMenu(context);
  const root = element('section', { className: 'game' }, canvas, hud.root, building.root, results, menu.root);
  let session: SessionView = context.session;
  let game: LankaGame | undefined;
  let destroyed = false;
  let stopListening = () => {};

  void import('../game/createGame.ts').then(({ createGame }) => {
    if (destroyed) return;
    game = createGame(canvas, {
      ...context,
      session,
      ready: building.ready,
      putBack: building.putBack,
      addPicture: building.addPicture,
    });
    game.hold(held);
    stopListening = onMuteChange(game.mute);
  });

  const update = (current: SessionView) => {
    session = current;
    game?.update(current);
    hud.update(current);
    building.update(current);
    menu.update(current);
    const { phase } = current;
    const showsResults = phase.name === 'scores' || phase.name === 'final';
    results.replaceChildren(...(showsResults ? [scoreBoard(phase, playerId)] : []));
  };
  update(session);

  return {
    root,
    update,
    message(message) {
      if (message.type === 'offer') building.offer(message.items);
      if (message.type === 'error') building.refused(ERROR_MESSAGES[message.code]);
      if (message.type === 'aim') {
        // Only the Map shows it.
        session = withAim(session, message);
        game?.update(session);
      }
      if (message.type !== 'run') return;
      game?.receive(message);
      hud.receive(message);
    },
    destroy() {
      destroyed = true;
      stopListening();
      hud.destroy();
      game?.destroy();
    },
  };
};
