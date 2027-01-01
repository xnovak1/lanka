import { ROUND_COUNTS, type RoundCount, type SessionView } from '../../shared/protocol.ts';
import { element } from '../element.ts';
import { sessionLink } from '../sessionLink.ts';
import { createMapPicker } from './mapPicker.ts';
import { createPlayerList } from './playerList.ts';
import type { ScreenFactory } from './Screen.ts';

const CONTROLS = [
  ['← → or A D', 'Move'],
  ['Space', 'Jump, higher if you hold it'],
  ['↓ or S', 'Crouch, or drop faster in mid-air'],
  ['Space on a wall', 'Jump off it'],
  ['Mouse', 'Place an Item'],
  ['R or right-click', 'Rotate an Item'],
] as const;

/** Who is here, how to invite more, and the Host's start button. */
export const lobbyScreen: ScreenFactory = ({ playerId, session, send, leave }) => {
  const link = element('input', {
    id: 'link',
    readOnly: true,
    value: sessionLink(session.code),
    ariaLabel: 'Link to this Session',
  });
  link.addEventListener('focus', () => link.select());
  const copyButton = element('button', { type: 'button' }, 'Copy link');
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link.value);
      copyButton.textContent = 'Copied';
      setTimeout(() => (copyButton.textContent = 'Copy link'), 2000);
    } catch {
      // Not allowed on plain HTTP: leave the link selected for the Player to copy.
      link.focus();
    }
  });

  const share = element(
    'div',
    { className: 'share' },
    element('span', { className: 'code' }, session.code),
    element('div', { className: 'link' }, link, copyButton),
  );
  const listed = element('p', { className: 'listed' }, 'Everyone can find this Session under “Find a public Session”.');
  const access = element(
    'select',
    { id: 'access' },
    element('option', { value: 'private' }, 'Only with the code'),
    element('option', { value: 'public' }, 'Everyone'),
  );
  access.addEventListener('change', () => send({ type: 'choose-access', isPublic: access.value === 'public' }));
  const leaveButton = element('button', { type: 'button' }, 'Leave');
  leaveButton.addEventListener('click', leave);

  const playersHeading = element('h2');
  const players = createPlayerList(playerId, send);
  const controls = element('dl', { className: 'controls' });
  for (const [keys, action] of CONTROLS) {
    controls.append(element('dt', {}, keys), element('dd', {}, action));
  }

  const rounds = element(
    'select',
    { id: 'rounds' },
    ...ROUND_COUNTS.map((count) => element('option', { value: String(count) }, String(count))),
  );
  rounds.addEventListener('change', () => {
    send({ type: 'choose-rounds', rounds: Number(rounds.value) as RoundCount });
  });

  const maps = createMapPicker((map) => send({ type: 'choose-map', map }));

  const startButton = element('button', { type: 'button', className: 'primary' }, 'Start the Match');
  startButton.addEventListener('click', () => send({ type: 'start' }));
  const waiting = element('p', { className: 'waiting' }, 'Waiting for the Host to start the Match.');

  const root = element(
    'section',
    { className: 'card wide lobby' },
    element('div', { className: 'access' }, element('label', { htmlFor: 'access' }, 'Who can join'), access, leaveButton),
    share,
    listed,
    element('div', { className: 'present' }, playersHeading, players.root),
    maps.root,
    element('div', { className: 'begin' }, element('label', { htmlFor: 'rounds' }, 'Rounds'), rounds, startButton, waiting),
    element('h2', {}, 'Controls'),
    controls,
  );

  const update = (current: SessionView) => {
    playersHeading.textContent = `Players (${current.players.length})`;
    players.update(current);
    const isHost = current.hostId === playerId;
    if (current.phase.name === 'lobby') {
      rounds.value = String(current.phase.rounds);
      maps.update(current.phase.map, isHost);
    }
    rounds.disabled = !isHost;
    access.value = current.isPublic ? 'public' : 'private';
    access.disabled = !isHost;
    share.hidden = current.isPublic;
    listed.hidden = !current.isPublic;
    startButton.hidden = !isHost;
    waiting.hidden = isHost;
  };
  update(session);
  return { root, update };
};
