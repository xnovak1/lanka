import type { PlayerId } from '../protocol.ts';
import { NOTHING_HELD, type Buttons } from './buttons.ts';
import { boxesOverlap, type Box } from './collision.ts';
import type { GameMap } from './GameMap.ts';
import { bodyAt, bodyBox, stepBody, type Body } from './movement.ts';
import { RUN_SECONDS, STEPS_PER_SECOND } from './tuning.ts';

/** What stays the same during a Run. Build it once per Run with `createWorld`. */
export interface World {
  readonly map: GameMap;
  readonly solids: readonly Box[];
}

/** Everything that changes during a Run. It is plain data, because the server sends it as JSON. */
export interface RunState {
  /** How many steps have been simulated. */
  readonly step: number;
  readonly runners: Readonly<Record<PlayerId, Runner>>;
}

/** One Player taking part in a Run. */
export interface Runner {
  readonly body: Body;
  /** How the Run ended for this Player. While it is missing, they are still running. */
  readonly outcome?: Outcome;
}

export interface Outcome {
  readonly type: 'finished' | 'died';
  /** The step in which it happened. */
  readonly step: number;
}

const RUN_STEPS = RUN_SECONDS * STEPS_PER_SECOND;

export function createWorld(map: GameMap): World {
  return { map, solids: [...map.terrain, ...edges(map)] };
}

/** Spreads the Players across the start, or puts all of them in the middle of it, equally far from the finish. */
export function startRun({ map }: World, playerIds: readonly PlayerId[], together = false): RunState {
  const { start } = map;
  const spacing = together ? 0 : start.width / playerIds.length;
  const first = start.x + (together ? start.width : spacing) / 2;
  const runners = playerIds.map((id, index): [PlayerId, Runner] => [
    id,
    { body: bodyAt(first + spacing * index, start.y + start.height) },
  ]);
  return { step: 0, runners: Object.fromEntries(runners) };
}

/** Advances a Run by one step. The same arguments always give the same result, on any computer. */
export function stepRun(world: World, state: RunState, held: Readonly<Record<PlayerId, Buttons>>): RunState {
  const step = state.step + 1;
  const runners: Record<PlayerId, Runner> = {};
  for (const [id, runner] of Object.entries(state.runners)) {
    runners[id] = stepRunner(world, runner, held[id] ?? NOTHING_HELD, step);
  }
  return { step, runners };
}

/** Whether nobody is running any more, or the time is up. */
export function isRunOver({ step, runners }: RunState): boolean {
  return step >= RUN_STEPS || Object.values(runners).every((runner) => runner.outcome);
}

/** The time left in a Run, rounded up to whole seconds. */
export function secondsLeft({ step }: RunState): number {
  return Math.max(0, Math.ceil((RUN_STEPS - step) / STEPS_PER_SECOND));
}

function stepRunner({ map, solids }: World, runner: Runner, buttons: Buttons, step: number): Runner {
  const { outcome } = runner;
  if (outcome?.type === 'died') return runner;
  // Whoever has finished only comes to rest.
  if (outcome) return { outcome, body: stepBody(runner.body, NOTHING_HELD, solids) };

  const body = stepBody(runner.body, buttons, solids);
  if (body.y > map.height) return { body, outcome: { type: 'died', step } };
  if (boxesOverlap(bodyBox(body), map.finish)) return { body, outcome: { type: 'finished', step } };
  return { body };
}

/** Walls around the Map on every side but the bottom, where the pit is open. */
function edges({ width, height }: GameMap): Box[] {
  const tall = { y: -1, width: 1, height: height + 2 };
  return [
    { x: -1, ...tall },
    { x: width, ...tall },
    { x: -1, y: -1, width: width + 2, height: 1 },
  ];
}
