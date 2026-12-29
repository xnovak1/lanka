import type { PlayerId, ServerMessage, SessionView } from '../../shared/protocol.ts';
import { secondsLeft } from '../../shared/simulation/run.ts';
import { element } from '../element.ts';

/** The last seconds of a countdown stand out. */
const HURRY_SECONDS = 10;

const OUTCOMES = {
  finished: 'You finished! Watch the others.',
  died: 'You died. Watch the others.',
} as const;

const SUDDEN_DEATH = {
  running: 'The first to finish wins!',
  watching: 'First place is tied. Watch the tied Players.',
} as const;

export interface Hud {
  readonly root: HTMLElement;
  update(session: SessionView): void;
  /** Takes the time and the own Player's outcome from the Run. */
  receive(message: Extract<ServerMessage, { type: 'run' }>): void;
}

/** What a Player needs to know during a Round, above the Map. */
export function createHud(playerId: PlayerId): Hud {
  const round = element('span', { className: 'round' });
  const countdown = element('span', { className: 'countdown', role: 'timer' });
  const outcome = element('p', { className: 'outcome', role: 'status' });
  const root = element('div', { className: 'hud' }, element('div', { className: 'bar' }, round, countdown), outcome);

  let isSuddenDeath = false;

  return {
    root,
    update({ phase }) {
      root.hidden = phase.name !== 'run';
      isSuddenDeath = phase.name === 'run' && phase.suddenDeath === true;
      if (phase.name === 'run') {
        round.textContent = isSuddenDeath ? 'Sudden Death' : `Round ${phase.round} of ${phase.rounds}`;
      } else countdown.textContent = outcome.textContent = '';
    },
    receive({ state }) {
      const seconds = secondsLeft(state);
      setText(countdown, String(seconds));
      countdown.classList.toggle('hurry', seconds <= HURRY_SECONDS);
      const own = state.runners[playerId];
      const hint = isSuddenDeath ? SUDDEN_DEATH[own ? 'running' : 'watching'] : '';
      setText(outcome, own?.outcome ? OUTCOMES[own.outcome.type] : hint);
    },
  };
}

/** Leaves the page alone if nothing changed, because this runs many times a second. */
function setText(target: HTMLElement, text: string): void {
  if (target.textContent !== text) target.textContent = text;
}
