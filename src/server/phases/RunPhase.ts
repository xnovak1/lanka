import type { PhaseView, PlayerId } from '../../shared/protocol.ts';
import { holding, type Buttons } from '../../shared/simulation/buttons.ts';
import { createWorld, startRun, stepRun, type RunState, type World } from '../../shared/simulation/run.ts';
import type { Player } from '../Player.ts';
import { PlayerInputs } from '../PlayerInputs.ts';
import type { Session } from '../Session.ts';
import { everyStep } from '../StepTimer.ts';
import type { Phase, PhaseMessage } from './Phase.ts';

/** 30 broadcasts a second. */
const STEPS_PER_BROADCAST = 2;

/** Simulates a Run from the inputs of its Players, and tells everyone in the Session how it goes. */
export class RunPhase implements Phase {
  readonly #session: Session;
  readonly #world: World;
  readonly #inputs = new Map<PlayerId, PlayerInputs>();
  readonly #stopTimer: () => void;
  #state: RunState;

  constructor(session: Session) {
    this.#session = session;
    this.#world = createWorld(session.options.map);
    const playerIds = session.players.map((player) => player.id);
    this.#state = startRun(this.#world, playerIds);
    for (const id of playerIds) this.#inputs.set(id, new PlayerInputs());
    this.#stopTimer = everyStep(session.options.clock, () => this.#step());
  }

  view(): PhaseView {
    return { name: 'run' };
  }

  handle(player: Player, message: PhaseMessage): void {
    if (message.type !== 'input') return;
    this.#inputs.get(player.id)?.receive(message.step, holding(message.held), this.#state.step);
  }

  playerLeft(player: Player): void {
    this.#inputs.delete(player.id);
    const { [player.id]: _left, ...runners } = this.#state.runners;
    this.#state = { ...this.#state, runners };
  }

  stop(): void {
    this.#stopTimer();
  }

  #step(): void {
    const step = this.#state.step + 1;
    const held: Record<PlayerId, Buttons> = {};
    for (const [id, inputs] of this.#inputs) held[id] = inputs.take(step);
    this.#state = stepRun(this.#world, this.#state, held);
    if (step % STEPS_PER_BROADCAST === 0) this.#broadcast();
  }

  #broadcast(): void {
    for (const player of this.#session.players) {
      const newestInput = this.#inputs.get(player.id)?.newest ?? 0;
      player.send({ type: 'run', state: this.#state, newestInput });
    }
  }
}
