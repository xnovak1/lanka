import { ROUND_COUNTS, type PlayerView, type RoundCount, type SessionView } from '../../shared/protocol.ts';
import { element } from '../element.ts';
import { sessionLink } from '../sessionLink.ts';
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
export const lobbyScreen: ScreenFactory = ({ playerId, session, send }) => {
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

  const playersHeading = element('h2');
  const players = element('ul', { className: 'players' });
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

  const startButton = element('button', { type: 'button', className: 'primary' }, 'Start the Match');
  startButton.addEventListener('click', () => send({ type: 'start' }));
  const waiting = element('p', { className: 'waiting' }, 'Waiting for the Host to start the Match.');

  const root = element(
    'section',
    { className: 'card wide lobby' },
    element('h2', {}, 'Session code'),
    element(
      'div',
      { className: 'share' },
      element('span', { className: 'code' }, session.code),
      element('div', { className: 'link' }, link, copyButton),
    ),
    element(
      'div',
      { className: 'columns' },
      element('div', {}, playersHeading, players),
      element('div', {}, element('h2', {}, 'Controls'), controls),
    ),
    element('div', { className: 'rounds' }, element('label', { htmlFor: 'rounds' }, 'Rounds'), rounds),
    startButton,
    waiting,
  );

  const update = (current: SessionView) => {
    playersHeading.textContent = `Players (${current.players.length})`;
    players.replaceChildren(...current.players.map((player) => playerRow(player, current, playerId)));
    const isHost = current.hostId === playerId;
    if (current.phase.name === 'lobby') rounds.value = String(current.phase.rounds);
    rounds.disabled = !isHost;
    startButton.hidden = !isHost;
    waiting.hidden = isHost;
  };
  update(session);
  return { root, update };
};

function playerRow(player: PlayerView, session: SessionView, playerId: string): HTMLLIElement {
  const swatch = element('span', { className: 'swatch' });
  swatch.style.background = player.color;
  const row = element('li', {}, swatch, element('span', { className: 'name' }, player.name));
  if (player.id === session.hostId) row.append(element('span', { className: 'tag' }, 'Host'));
  if (player.id === playerId) row.append(element('span', { className: 'tag' }, 'You'));
  return row;
}
