import type { ClientMessage, PlayerId, PlayerView, SessionView } from '../../shared/protocol.ts';
import { element } from '../element.ts';
import { confirm } from './dialog.ts';
import { playerLabel } from './playerLabel.ts';

export interface PlayerList {
  readonly root: HTMLElement;
  update(session: SessionView): void;
}

/** Everyone in the Session. The Host can remove the others. */
export function createPlayerList(playerId: PlayerId, send: (message: ClientMessage) => void): PlayerList {
  const root = element('ul', { className: 'players' });
  let shown = '';

  const removeButton = ({ id, name }: PlayerView) => {
    const button = element('button', { type: 'button', className: 'remove', ariaLabel: `Remove ${name}` }, 'Remove');
    button.addEventListener('click', () => {
      // Beside the list, which changes whenever somebody comes or goes.
      const remove = () => send({ type: 'remove', playerId: id });
      confirm(root.parentElement!, `Remove ${name} from the Session?`, 'Remove', remove);
    });
    return button;
  };

  return {
    root,
    update({ players, hostId }) {
      // Much else in a Session changes, which shouldn't replace a button that is about to be clicked.
      const current = JSON.stringify([players, hostId]);
      if (current === shown) return;
      shown = current;
      const rows = players.map((player) => {
        const tags = [
          ...(player.id === hostId ? ['Host'] : []),
          ...(player.id === playerId ? ['You'] : []),
          ...(player.away ? ['Away'] : []),
        ];
        const canRemove = hostId === playerId && player.id !== playerId;
        return element('li', {}, ...playerLabel(player, ...tags), ...(canRemove ? [removeButton(player)] : []));
      });
      root.replaceChildren(...rows);
    },
  };
}
