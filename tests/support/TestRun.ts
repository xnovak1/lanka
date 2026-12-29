import type { PhaseView, RoundCount } from '../../src/shared/protocol.ts';
import type { GameMap } from '../../src/shared/simulation/GameMap.ts';
import type { Button } from '../../src/shared/simulation/buttons.ts';
import type { Body } from '../../src/shared/simulation/movement.ts';
import { isRunOver, type Outcome, type RunState } from '../../src/shared/simulation/run.ts';
import { STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';
import type { FakePlayer } from './FakePlayer.ts';
import { TestServer } from './TestServer.ts';

/** The server broadcasts every second step, so tests move time in whole broadcasts. */
const STEPS_PER_BROADCAST = 2;

/** A server with a started Run, played step by step through the WebSocket. */
export class TestRun {
  readonly server: TestServer;
  readonly players: readonly FakePlayer[];
  readonly ids: readonly string[];
  readonly code: string;
  state!: RunState;
  /** The Run being played, as everyone sees it. */
  phase!: Extract<PhaseView, { name: 'run' }>;
  /** How long ago the Run ended, if that was before the time a test asked for. */
  #endedAgo = 0;

  private constructor(server: TestServer, code: string, players: FakePlayer[], ids: string[]) {
    this.code = code;
    this.server = server;
    this.players = players;
    this.ids = ids;
  }

  /** Starts a Run on this Map, or on the first Map. */
  static async start({
    map,
    players: count = 1,
    rounds = 20,
  }: { map?: GameMap; players?: number; rounds?: RoundCount } = {}): Promise<TestRun> {
    const server = await TestServer.start(map && { map });
    const host = await server.connect();
    const { playerId, session } = await host.create('Player 1');
    const [players, ids] = [[host], [playerId]];
    for (let number = 2; number <= count; number++) {
      const player = await server.connect();
      ids.push((await player.join(session.code, `Player ${number}`)).playerId);
      players.push(player);
    }
    host.send({ type: 'choose-rounds', rounds });
    const run = new TestRun(server, session.code, players, ids);
    await run.playAgain();
    return run;
  }

  /** Starts a Match from the Lobby, and with it its first Run. */
  async playAgain(): Promise<void> {
    this.players[0]!.send({ type: 'start' });
    await this.#began();
  }

  /** Lets the scores pass, and with that begins the next Run. */
  async next(): Promise<void> {
    this.server.clock.advance(5000 - this.#endedAgo);
    await this.#began();
  }

  async #began(): Promise<void> {
    for (const player of this.players) {
      const { phase } = await player.session((session) => session.phase.name === 'run');
      if (phase.name === 'run') this.phase = phase;
    }
    this.state = { step: 0, runners: {} };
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
