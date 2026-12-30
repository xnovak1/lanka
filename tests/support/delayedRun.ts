import { PredictedRunner } from '../../src/client/netcode/PredictedRunner.ts';
import { blendRunners } from '../../src/client/netcode/blendRunners.ts';
import { ReplayedRunners } from '../../src/client/netcode/ReplayedRunners.ts';
import { rideAlong } from '../../src/client/netcode/rideAlong.ts';
import type { SendAhead } from '../../src/client/netcode/SendAhead.ts';
import { PlayerInputs } from '../../src/server/PlayerInputs.ts';
import { holding, type Button } from '../../src/shared/simulation/buttons.ts';
import type { Body } from '../../src/shared/simulation/movement.ts';
import { startRun, stepRun, type RunState, type World } from '../../src/shared/simulation/run.ts';
import { STEPS_PER_SECOND } from '../../src/shared/simulation/tuning.ts';

/** The server broadcasts every second step. */
const STEPS_PER_BROADCAST = 2;

/** Ana as her browser draws her in one frame. */
export interface Shown {
  frame: number;
  step: number;
  body: Body;
  /** The other Player, if there is one, as her browser draws them. */
  ben: Body | undefined;
  /** Where the server had her, or will have her, at this step. */
  truth: Body;
}

/** Runs Ana's browser and the server side by side, one step per frame, with a network between them. */
export function delayedRun(options: {
  world: World;
  frames: number;
  /** How many steps a message takes. Asked again for every message, in either direction. */
  delay: () => number;
  /** What Ana holds, given how she is drawn, once she is. */
  ana(frame: number, shown?: { body: Body; step: number }): Button[];
  /** Another Player, who is as close to the server as can be. */
  ben?(body: Body, step: number): Button[];
  ahead?: SendAhead;
  /** Changes a state on the server in a way that no browser can know about. */
  meddle?(state: RunState): RunState;
}): Shown[] {
  const { world, frames, delay, ana, ben, ahead, meddle = (state: RunState) => state } = options;
  const inputs = new PlayerInputs();
  const served = [startRun(world, ben ? ['ana', 'ben'] : ['ana'])];
  let frame = 0;
  const [toServer, toBrowser] = [new Line(delay), new Line(delay)];
  const own = new PredictedRunner(
    'ana',
    world,
    (step, held) => toServer.send(frame, () => inputs.receive(step, holding(held), served.length - 1)),
    ahead,
  );
  const others = new ReplayedRunners();

  const shown: Omit<Shown, 'truth'>[] = [];
  for (; frame < frames; frame++) {
    for (const line of [toServer, toBrowser]) line.deliver(frame);
    const before = served.at(-1)!;
    const held = {
      ana: inputs.take(served.length),
      ...(ben && { ben: holding(ben(before.runners.ben!.body, before.step)) }),
    };
    const state = meddle(stepRun(world, before, held));
    served.push(state);
    if (state.step % STEPS_PER_BROADCAST === 0) {
      const [sent, newest] = [JSON.stringify(state), inputs.newest];
      toBrowser.send(frame, () => {
        const received = JSON.parse(sent) as RunState;
        own.receive(received, newest);
        others.receive(received, toMs(frame));
      });
    }
    const drawn = () => own.runner && { body: own.runner.body, step: own.moment!.step };
    own.update(toMs(1), holding(ana(frame, drawn())));
    const [now, past] = [drawn(), others.at(toMs(frame))];
    if (!now || !past) continue;
    shown.push({ frame, ...now, ben: rideAlong(past.runners, world, past.moment, now.step).ben?.body });
  }
  return shown.flatMap((one) => {
    const [from, to] = [served[Math.floor(one.step)], served[Math.ceil(one.step)]];
    // The browser is ahead, so the server never gets to the last steps.
    if (!from || !to) return [];
    return [{ ...one, truth: blendRunners(from.runners.ana!, to.runners.ana!, one.step % 1).body }];
  });
}

function toMs(steps: number): number {
  return (steps * 1000) / STEPS_PER_SECOND;
}

/** The furthest that Ana was drawn from where the server had her. */
export function largestError(shown: readonly Shown[]): number {
  return Math.max(...shown.map(({ body, truth }) => Math.hypot(body.x - truth.x, body.y - truth.y)));
}

/** One direction of a connection. Messages arrive in the order they were sent, however long each one takes. */
class Line {
  readonly #delay: () => number;
  readonly #underway: { at: number; arrive: () => void }[] = [];

  constructor(delay: () => number) {
    this.#delay = delay;
  }

  send(now: number, arrive: () => void): void {
    this.#underway.push({ at: Math.max(now + this.#delay(), this.#underway.at(-1)?.at ?? 0), arrive });
  }

  deliver(now: number): void {
    while (this.#underway[0] && this.#underway[0].at <= now) this.#underway.shift()!.arrive();
  }
}
