import { MAPS } from '../../shared/maps/catalogue.ts';
import type { PlayerId, ServerMessage, SessionView } from '../../shared/protocol.ts';
import { element } from '../element.ts';

/** The last seconds of the countdown stand out. */
const HURRY_SECONDS = 10;

const OUTCOMES = {
  finished: 'You finished! Watch the others.',
  died: 'You died. Watch the others.',
} as const;

const SUDDEN_DEATH = {
  running: 'The first to finish wins!',
  watching: 'First place is tied. Watch the tied Players.',
} as const;

/** For whoever joined during this Round, or was disconnected when its Run began. */
const NOT_IN_ROUND = 'Watch the others. You play from the next Round.';
const NOT_IN_LAST_ROUND = 'Watch the others. This is the last Round.';

export interface Hud {
  readonly root: HTMLElement;
  update(session: SessionView): void;
  /** Takes the own Player's outcome from the Run. */
  receive(message: Extract<ServerMessage, { type: 'run' }>): void;
  destroy(): void;
}

/** What a Player needs to know during a Round, above the Map. */
export function createHud(playerId: PlayerId): Hud {
  const round = element('span', { className: 'round' });
  const map = element('span', { className: 'map' });
  const countdown = element('span', { className: 'countdown', role: 'timer' });
  const outcome = element('p', { className: 'outcome pill', role: 'status' });
  const root = element('div', { className: 'hud' }, element('div', { className: 'bar pill' }, map, round, countdown), outcome);

  const showSeconds = (seconds: number) => {
    setText(countdown, String(seconds));
    countdown.classList.toggle('hurry', seconds <= HURRY_SECONDS);
  };

  let ticking: ReturnType<typeof setInterval> | undefined;
  /** Only a Building Phase has a time limit. Between two of its messages the time passes here. */
  const countDown = (msLeft: number) => {
    const endsAt = performance.now() + msLeft;
    const tick = () => showSeconds(Math.max(0, Math.ceil((endsAt - performance.now()) / 1000)));
    ticking = setInterval(tick, 100);
    tick();
  };
  let isSuddenDeath = false;
  let isLastRound = false;

  return {
    root,
    update({ phase }) {
      clearInterval(ticking);
      root.hidden = phase.name !== 'run' && phase.name !== 'building';
      isSuddenDeath = phase.name === 'run' && phase.suddenDeath === true;
      countdown.hidden = phase.name !== 'building';
      if (phase.name === 'building') countDown(phase.msLeft);
      if (phase.name === 'run' || phase.name === 'building') {
        map.textContent = MAPS[phase.map].name;
        isLastRound = phase.round === phase.rounds;
        round.textContent = isSuddenDeath ? 'Sudden Death' : `Round ${phase.round} of ${phase.rounds}`;
      } else outcome.textContent = '';
    },
    receive({ state, idleSecondsLeft }) {
      const own = state.runners[playerId];
      const absent = isLastRound ? NOT_IN_LAST_ROUND : NOT_IN_ROUND;
      if (idleSecondsLeft !== undefined) return setText(outcome, `Move or you die in ${idleSecondsLeft}`);
      const hint = isSuddenDeath ? SUDDEN_DEATH[own ? 'running' : 'watching'] : own ? '' : absent;
      setText(outcome, own?.outcome ? OUTCOMES[own.outcome.type] : hint);
    },
    destroy: () => clearInterval(ticking),
  };
}

/** Leaves the page alone if nothing changed, because this runs many times a second. */
function setText(target: HTMLElement, text: string): void {
  if (target.textContent !== text) target.textContent = text;
}
