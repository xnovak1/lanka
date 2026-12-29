import type { PlayerId, ServerMessage, SessionView } from '../../shared/protocol.ts';
import { secondsLeft } from '../../shared/simulation/run.ts';
import { element } from '../element.ts';

/** The last seconds of a countdown stand out. */
const HURRY_SECONDS = 10;

const OUTCOMES = {
  finished: 'You finished! Watch the others.',
  died: 'You died. Watch the others.',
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

  return {
    root,
    update({ phase }) {
      root.hidden = phase.name !== 'run';
      if (phase.name === 'run') round.textContent = `Round ${phase.round} of ${phase.rounds}`;
      else countdown.textContent = outcome.textContent = '';
    },
    receive({ state }) {
      const seconds = secondsLeft(state);
      setText(countdown, String(seconds));
      countdown.classList.toggle('hurry', seconds <= HURRY_SECONDS);
      const ended = state.runners[playerId]?.outcome;
      setText(outcome, ended ? OUTCOMES[ended.type] : '');
    },
  };
}

/** Leaves the page alone if nothing changed, because this runs many times a second. */
function setText(target: HTMLElement, text: string): void {
  if (target.textContent !== text) target.textContent = text;
}
