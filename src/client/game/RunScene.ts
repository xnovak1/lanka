import Phaser from 'phaser';
import type { PlayerId, SessionView } from '../../shared/protocol.ts';
import type { Buttons } from '../../shared/simulation/buttons.ts';
import { FIRST_MAP } from '../../shared/simulation/firstMap.ts';
import { createWorld, type Runner, type RunState } from '../../shared/simulation/run.ts';
import { PredictedRunner } from '../netcode/PredictedRunner.ts';
import { ReplayedRunners } from '../netcode/ReplayedRunners.ts';
import type { SessionContext } from '../screens/Screen.ts';
import { Character } from './Character.ts';
import { drawMap } from './drawMap.ts';
import { readButtons } from './readButtons.ts';

/** Shows a Run on the Map, and sends what the Player at this screen does. */
export class RunScene extends Phaser.Scene {
  readonly #playerId: PlayerId;
  readonly #own: PredictedRunner;
  readonly #others = new ReplayedRunners();
  readonly #characters = new Map<PlayerId, Character>();
  #session: SessionView;
  #buttons!: () => Buttons;
  #updatedAt = 0;

  constructor({ playerId, session, send }: SessionContext) {
    super('Run');
    this.#playerId = playerId;
    this.#session = session;
    this.#own = new PredictedRunner(playerId, createWorld(FIRST_MAP), (step, held) =>
      send({ type: 'input', step, held }),
    );
  }

  create(): void {
    drawMap(this, FIRST_MAP);
    this.#buttons = readButtons(this.input.keyboard!);
    this.#updatedAt = performance.now();

    // Phaser stops updating a hidden page, so the keys would seem to be held until it is back.
    const release = () => this.#own.release();
    this.game.events.on(Phaser.Core.Events.HIDDEN, release);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, release);
    });
  }

  show(session: SessionView): void {
    this.#session = session;
  }

  receive(state: RunState, newestInput: number): void {
    this.#own.receive(state, newestInput);
    this.#others.receive(state, performance.now());
  }

  override update(): void {
    // Phaser's own delta is smoothed, but the server's steps follow real time.
    const now = performance.now();
    this.#own.update(now - this.#updatedAt, this.#buttons());
    this.#updatedAt = now;

    const own = this.#own.runner;
    this.#draw({ ...this.#others.at(now), ...(own && { [this.#playerId]: own }) });
  }

  #draw(runners: Readonly<Record<PlayerId, Runner>>): void {
    for (const player of this.#session.players) {
      const runner = runners[player.id];
      if (!runner) continue;
      let character = this.#characters.get(player.id);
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
