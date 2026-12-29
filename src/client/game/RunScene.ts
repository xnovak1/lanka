import Phaser from 'phaser';
import type { PlayerId, SessionView } from '../../shared/protocol.ts';
import type { Buttons } from '../../shared/simulation/buttons.ts';
import { FIRST_MAP } from '../../shared/simulation/firstMap.ts';
import { createWorld, type Runner, type RunState } from '../../shared/simulation/run.ts';
import { PredictedRunner } from '../netcode/PredictedRunner.ts';
import { ReplayedRunners } from '../netcode/ReplayedRunners.ts';
import type { SessionContext } from '../screens/Screen.ts';
import { Character } from './Character.ts';
import { drawDeath } from './drawDeath.ts';
import { drawMap } from './drawMap.ts';
import { readButtons } from './readButtons.ts';

/** Shows a Run on the Map, and sends what the Player at this screen does. */
export class RunScene extends Phaser.Scene {
  readonly #playerId: PlayerId;
  readonly #send: SessionContext['send'];
  #own!: PredictedRunner;
  #others!: ReplayedRunners;
  /** What the server said last. */
  #latest: RunState | undefined;
  readonly #characters = new Map<PlayerId, Character>();
  #session: SessionView;
  #buttons!: () => Buttons;
  #updatedAt = 0;

  constructor({ playerId, session, send }: SessionContext) {
    super('Run');
    this.#playerId = playerId;
    this.#session = session;
    this.#send = send;
    this.#prepareRun();
  }

  /** Every Run starts again at step 0, so nothing may be left of the one before. */
  #prepareRun(): void {
    this.#own = new PredictedRunner(this.#playerId, createWorld(FIRST_MAP), (step, held) =>
      this.#send({ type: 'input', step, held }),
    );
    this.#others = new ReplayedRunners();
    this.#latest = undefined;
  }

  create(): void {
    drawMap(this, FIRST_MAP);
    this.#buttons = readButtons(this.input.keyboard!);
    this.#updatedAt = performance.now();

    // Phaser stops updating a hidden page, so the keys would seem to be held until it is back.
    const release = () => {
      if (this.#session.phase.name === 'run') this.#own.release();
    };
    this.game.events.on(Phaser.Core.Events.HIDDEN, release);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, release);
    });
  }

  show(session: SessionView): void {
    if (session.phase.name === 'run' && this.#session.phase.name !== 'run') this.#prepareRun();
    this.#session = session;
  }

  receive(state: RunState, newestInput: number): void {
    this.#latest = state;
    this.#own.receive(state, newestInput);
    this.#others.receive(state, performance.now());
  }

  override update(): void {
    // Phaser's own delta is smoothed, but the server's steps follow real time.
    const now = performance.now();
    const isRunning = this.#session.phase.name === 'run';
    if (isRunning) this.#own.update(now - this.#updatedAt, this.#buttons());
    this.#updatedAt = now;

    // Once the Run is over, there is nothing left to predict.
    const own = isRunning ? this.#own.runner : this.#latest?.runners[this.#playerId];
    this.#draw({ ...this.#others.at(now), ...(own && { [this.#playerId]: own }) });
  }

  #draw(runners: Readonly<Record<PlayerId, Runner>>): void {
    for (const player of this.#session.players) {
      const runner = runners[player.id];
      if (!runner) continue;
      let character = this.#characters.get(player.id);
      if (runner.outcome?.type === 'died') {
        if (character) drawDeath(this, player, runner.body);
        character?.destroy();
        this.#characters.delete(player.id);
        continue;
      }
      if (!character) {
        character = new Character(this, player, player.id === this.#playerId);
        this.#characters.set(player.id, character);
      }
      character.show(runner.body);
    }
    for (const [id, character] of this.#characters) {
      if (runners[id]) continue;
      character.destroy();
      this.#characters.delete(id);
    }
  }
}
