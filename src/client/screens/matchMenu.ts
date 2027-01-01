import type { SessionView } from '../../shared/protocol.ts';
import { element } from '../element.ts';
import { confirm, dialog } from './dialog.ts';
import { pixelIcon } from './pixelIcon.ts';
import { createPlayerList } from './playerList.ts';
import type { SessionContext } from './Screen.ts';

const PEOPLE = ['..KK......', '..KK...KK.', '.......KK.', '.KKKK.....', 'KKKKKK.KKK', 'KKKKKK.KKK', 'KKKKKK.KKK', '..........'];

export interface MatchMenu {
  readonly root: HTMLElement;
  update(session: SessionView): void;
}

/** A button beside the Map that shows who is in the Session, and lets the Player leave. */
export function createMatchMenu({ playerId, send, leave }: SessionContext): MatchMenu {
  const list = createPlayerList(playerId, send);
  const leaveButton = element('button', { type: 'button' }, 'Leave the Session');
  const closeButton = element('button', { type: 'button', className: 'primary', autofocus: true }, 'Close');
  const menu = dialog(
    'Players',
    element('h2', {}, 'Players'),
    list.root,
    element('div', { className: 'actions' }, leaveButton, closeButton),
  );
  const button = element('button', { type: 'button', className: 'corner menu', ariaLabel: 'Players', title: 'Players, and leaving' });
  button.innerHTML = pixelIcon(PEOPLE);
  button.addEventListener('click', () => {
    menu.showModal();
    // Otherwise the space bar would open it again after it has closed.
    button.blur();
  });
  menu.addEventListener('close', () => button.blur());
  closeButton.addEventListener('click', () => menu.close());
  leaveButton.addEventListener('click', () => {
    confirm(menu, 'Leave this Match? Your points will be gone, and someone else can take your place.', 'Leave', leave);
  });
  return { root: element('div', {}, button, menu), update: list.update };
}
