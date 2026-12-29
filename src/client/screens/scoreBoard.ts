import type { PhaseView, PlayerId, RoundScore, Standing } from '../../shared/protocol.ts';
import { element } from '../element.ts';

type ResultsView = Extract<PhaseView, { name: 'scores' | 'final' }>;

/** The points after a Run, or the final standings of a Match. */
export function scoreBoard(phase: ResultsView, playerId: PlayerId): HTMLElement {
  const isFinal = phase.name === 'final';
  const rows = isFinal
    ? phase.standings.map((standing) => row(standing, playerId, []))
    : phase.scores.map((score) => row(score, playerId, [resultOf(score), String(score.kills), `+${score.gained}`]));
  const headings = ['Rank', 'Player', ...(isFinal ? [] : ['Run', 'Trap Kills', 'Gained']), 'Points'];

  return element(
    'section',
    { className: 'card scores' },
    element('h1', {}, isFinal ? winnersOf(phase.standings) : `Round ${phase.round} of ${phase.rounds}`),
    element(
      'table',
      {},
      element('thead', {}, element('tr', {}, ...headings.map((text) => element('th', { scope: 'col' }, text)))),
      element('tbody', {}, ...rows),
    ),
    element('p', {}, footer(phase)),
  );
}

function row(
  { player, points, rank }: Standing,
  playerId: PlayerId,
  details: readonly string[],
): HTMLTableRowElement {
  const swatch = element('span', { className: 'swatch' });
  swatch.style.background = player.color;
  return element(
    'tr',
    { className: player.id === playerId ? 'own' : '' },
    element('td', {}, String(rank)),
    element('td', { className: 'player' }, swatch, element('span', { className: 'name' }, player.name)),
    ...details.map((text) => element('td', {}, text)),
    element('td', {}, String(points)),
  );
}

function resultOf({ place }: RoundScore): string {
  return place === undefined ? 'Not finished' : ordinal(place);
}

/** For places from 1 to 10. */
function ordinal(place: number): string {
  return `${place}${['st', 'nd', 'rd'][place - 1] ?? 'th'}`;
}

function winnersOf(standings: readonly Standing[]): string {
  const names = standings.filter(({ rank }) => rank === 1).map(({ player }) => player.name);
  if (names.length === 1) return `${names[0]} wins!`;
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)} share the win!`;
}

function footer(phase: ResultsView): string {
  if (phase.name === 'final') return 'Everyone returns to the Lobby in a moment.';
  return phase.round < phase.rounds ? 'The next Round starts in a moment.' : 'That was the last Round.';
}
