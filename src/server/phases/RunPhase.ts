import type { PhaseView, PlayerId } from '../../shared/protocol.ts';
import { holding, type Buttons } from '../../shared/simulation/buttons.ts';
import type { GameMap } from '../../shared/simulation/GameMap.ts';
import { createWorld, isRunOver, startRun, stepRun, type Runner, type RunState, type World } from '../../shared/simulation/run.ts';
import type { Player } from '../Player.ts';
import { PlayerInputs } from '../PlayerInputs.ts';
import type { Session } from '../Session.ts';
import { everyStep } from '../StepTimer.ts';
import type { Phase, PhaseMessage } from './Phase.ts';

/** 30 broadcasts a second. */
const STEPS_PER_BROADCAST = 2;

export interface RunOptions {
  map: GameMap;
  /** Who runs. Those who are disconnected count as dead. Everyone else in the Session watches. */
  playerIds: readonly PlayerId[];
  view: Extract<PhaseView, { name: 'run' }>;
  /** Whether everyone starts from the same place, instead of spread across the start. */
  startTogether?: boolean;
  /** Whether this state ends the Run. Normally that is once nobody is running any more. */
  isOver?(state: RunState): boolean;
  /** Called once with how the Run ended. Moves the Session on. */
  ended(state: RunState): void;
}

/** Simulates a Run from the inputs of its Players, and tells everyone in the Session how it goes. */
export class RunPhase implements Phase {
  readonly #session: Session;
  readonly #options: RunOptions;
  readonly #world: World;
  readonly #inputs = new Map<PlayerId, PlayerInputs>();
  readonly #stopTimer: () => void;
  #state: RunState;

  constructor(session: Session, options: RunOptions) {
    this.#session = session;
    this.#options = options;
    this.#world = createWorld(options.map, options.view.items);
    this.#state = startRun(this.#world, options.playerIds, options.startTogether);
    for (const id of options.playerIds) this.#inputs.set(id, new PlayerInputs());
    for (const player of session.players) if (!player.isConnected) this.playerLeft(player);
    this.#stopTimer = everyStep(session.options.clock, () => this.#step());
  }

  view(): PhaseView {
    return this.#options.view;
  }

  handle(player: Player, message: PhaseMessage): void {
    if (message.type !== 'input') return;
    this.#inputs.get(player.id)?.receive(message.step, holding(message.held), this.#state.step);
  }

  playerLeft(player: Player): void {
    this.#inputs.delete(player.id);
    const { step, runners } = this.#state;
    const runner = runners[player.id];
    // Having finished or died to a Trap before still counts, for the points and for the next Offers.
    if (!runner || runner.outcome) return;
    const dead: Runner = { ...runner, outcome: { type: 'died', step } };
    this.#state = { ...this.#state, runners: { ...runners, [player.id]: dead } };
  }

  /** Another browser took over without the Player leaving, so what the one before still held no longer counts. */
  playerReturned(player: Player): void {
    if (this.#inputs.has(player.id)) this.#inputs.set(player.id, new PlayerInputs());
  }

  stop(): void {
    this.#stopTimer();
  }

  #step(): void {
    const step = this.#state.step + 1;
    const held: Record<PlayerId, Buttons> = {};
    for (const [id, inputs] of this.#inputs) held[id] = inputs.take(step);
    this.#state = stepRun(this.#world, this.#state, held);
    const isOver = (this.#options.isOver ?? isRunOver)(this.#state);
    if (isOver || step % STEPS_PER_BROADCAST === 0) this.#broadcast();
    if (isOver) this.#options.ended(this.#state);
  }

  #broadcast(): void {
    for (const player of this.#session.players) {
      const newestInput = this.#inputs.get(player.id)?.newest ?? 0;
      player.send({ type: 'run', state: this.#state, newestInput });
    }
  }
}
