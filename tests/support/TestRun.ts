import type { ItemType } from '../../src/shared/items/catalogue.ts';
import type { Rotation } from '../../src/shared/items/Item.ts';
import type { PhaseView, RoundCount } from '../../src/shared/protocol.ts';
import type { GameMap } from '../../src/shared/simulation/GameMap.ts';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import type { Body } from '../../src/shared/simulation/movement.ts';
import { isRunOver, type Outcome, type RunState } from '../../src/shared/simulation/run.ts';
import { BUILDING_SECONDS, STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import type { FakePlayer } from './FakePlayer.ts';
import { TestServer } from './TestServer.ts';

/** The server broadcasts every second step, so tests move time in whole broadcasts. */
const STEPS_PER_BROADCAST = 2;

/** An Item for a Player to place, by its top left cell. */
export interface Build {
  item: ItemType;
  x: number;
  y: number;
  rotation?: Rotation;
}

/** What each Player places in a Building Phase, in the order they joined. Without one, their Item is lost. */
export type Builds = readonly (Build | undefined)[];

/** A server with a started Run, played step by step through the WebSocket. */
export class TestRun {
  readonly server: TestServer;
  readonly players: readonly FakePlayer[];
  readonly ids: readonly string[];
  readonly code: string;
  state!: RunState;
  /** What the next Offers will consist of. */
  readonly #offers: Map<string, ItemType[]>;
  /** The Run being played, as everyone sees it. */
  phase!: Extract<PhaseView, { name: 'run' }>;
  /** How long ago the Run ended, if that was before the time a test asked for. */
  #endedAgo = 0;

  private constructor(
    server: TestServer,
    code: string,
    players: FakePlayer[],
    ids: string[],
    offers: Map<string, ItemType[]>,
  ) {
    this.#offers = offers;
    this.code = code;
    this.server = server;
    this.players = players;
    this.ids = ids;
  }

  /** Starts a Run on this Map, or on the first Map, once these Items are placed. */
  static async start({
    map,
    players: count = 1,
    rounds = 20,
    build,
  }: { map?: GameMap; players?: number; rounds?: RoundCount; build?: Builds } = {}): Promise<TestRun> {
    const offers = new Map<string, ItemType[]>();
    const server = await TestServer.start({
      ...(map && { map }),
      offerFor: (id) => offers.get(id) ?? ['block', 'block', 'block'],
    });
    const host = await server.connect();
    const { playerId, session } = await host.create('Player 1');
    const [players, ids] = [[host], [playerId]];
    for (let number = 2; number <= count; number++) {
      const player = await server.connect();
      ids.push((await player.join(session.code, `Player ${number}`)).playerId);
      players.push(player);
    }
    host.send({ type: 'choose-rounds', rounds });
    const run = new TestRun(server, session.code, players, ids, offers);
    await run.playAgain(build);
    return run;
  }

  /** Starts a Match from the Lobby, and goes on to its first Run. */
  async playAgain(build?: Builds): Promise<void> {
    this.#prepareOffers(build);
    this.players[0]!.send({ type: 'start' });
    await this.#build(build);
  }

  /** Lets the scores and the Building Phase pass, and with that begins the next Run. */
  async next(build?: Builds): Promise<void> {
    this.#prepareOffers(build);
    this.server.clock.advance(5000 - this.#endedAgo);
    await this.#build(build);
  }

  #prepareOffers(build: Builds = []): void {
    this.#offers.clear();
    this.ids.forEach((id, index) => {
      const item = build[index]?.item;
      if (item) this.#offers.set(id, [item, item, item]);
    });
  }

  async #build(build: Builds = []): Promise<void> {
    // There is nothing to build before Sudden Death.
    if (await this.#sees(['building', 'run'])) return this.#began();
    for (const [index, player] of this.players.entries()) {
      if (!build[index]) continue;
      const { rotation = 0, ...rest } = build[index];
      player.send({ type: 'place', rotation, ...rest });
      await player.settled();
      if (player.hasUnread('error')) throw new Error(`Player ${index + 1} could not place their Item`);
    }
    // Otherwise the Run has begun already.
    if (this.players.some((_, index) => !build[index])) this.server.clock.advance(BUILDING_SECONDS * 1000);
    await this.#sees(['run']);
    await this.#began();
  }

  /** Waits until everyone is in one of these phases. Returns whether that is a Run. */
  async #sees(names: readonly PhaseView['name'][]): Promise<boolean> {
    let isRun = false;
    for (const player of this.players) {
      const { phase } = await player.session((session) => names.includes(session.phase.name));
      isRun = phase.name === 'run';
      if (phase.name === 'run') this.phase = phase;
    }
    return isRun;
  }

  async #began(): Promise<void> {
    this.state = { step: 0, runners: {}, items: {} };
    await this.wait(STEPS_PER_BROADCAST);
  }

  /** Everyone holds these buttons from the next step on, one list per Player, for this many steps. */
  async play(steps: number, ...held: Button[][]): Promise<Body> {
    this.players.forEach((player, index) => {
      player.send({ type: 'input', step: this.state.step + 1, held: held[index] ?? [] });
    });
    return this.wait(steps);
  }

  /** Lets time pass without sending inputs, or until the Run ends. Returns where the first Player is then. */
  async wait(steps: number): Promise<Body> {
    if (steps % STEPS_PER_BROADCAST !== 0) throw new Error('Use an even number of steps');
    const end = this.state.step + steps;
    for (const player of this.players) await player.settled();
    this.server.clock.advance((steps * 1000) / STEPS_PER_SECOND);
    for (const player of this.players) {
      this.state = (await player.next('run', ({ state }) => state.step === end || this.#isOver(state))).state;
    }
    this.#endedAgo = ((end - this.state.step) * 1000) / STEPS_PER_SECOND;
    return this.body();
  }

  /** Sudden Death is over as soon as somebody finishes. */
  #isOver(state: RunState): boolean {
    const hasFinisher = Object.values(state.runners).some(({ outcome }) => outcome?.type === 'finished');
    return isRunOver(state) || (this.phase.suddenDeath === true && hasFinisher);
  }

  /** How the Run has ended for a Player, or undefined if it hasn't. */
  outcome(player = 0): Outcome | undefined {
    return this.state.runners[this.ids[player]!]!.outcome;
  }

  body(player = 0): Body {
    return this.state.runners[this.ids[player]!]!.body;
  }
}
